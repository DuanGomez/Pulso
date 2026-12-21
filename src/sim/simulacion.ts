import type { Linea, Llegada, Vehiculo } from '../tipos';
import { acumulado, puntoEn } from './geo';
import { enBogota, frecuencia, medianocheBogota, tipoDia, ventanaServicio } from './horario';

const VELOCIDAD = { metro: 13, tranvia: 5.5, cable: 5 } as const; // m/s en marcha
const PARADA = { metro: 25, tranvia: 25, cable: 0 } as const; // s detenido en cada estación
const SEPARACION_CABINAS = 240; // m entre cabinas dibujadas (las reales van más juntas)
const ULTIMA_SALIDA_ANTES_DEL_CIERRE = 20; // min: el último tren sale 20 min antes del cierre

interface Perfil {
  /** Distancias de las estaciones en este sentido. */
  s: number[];
  llega: number[];
  sale: number[];
  duracion: number;
}

function perfil(linea: Linea, sentido: 0 | 1): Perfil {
  const v = VELOCIDAD[linea.tipo];
  const parada = PARADA[linea.tipo];
  const s = linea.estaciones.map((e) => (sentido === 0 ? e.s : linea.largo - e.s));
  if (sentido === 1) s.reverse();
  const llega = [0];
  const sale = [0];
  for (let i = 1; i < s.length; i++) {
    llega.push(sale[i - 1]! + (s[i]! - s[i - 1]!) / v);
    sale.push(llega[i]! + (i === s.length - 1 ? 0 : parada));
  }
  return { s, llega, sale, duracion: llega[llega.length - 1]! };
}

/** Distancia recorrida (en el sentido del perfil) tras `e` segundos de viaje. */
function avance(p: Perfil, e: number): number {
  for (let i = 0; i < p.s.length - 1; i++) {
    if (e <= p.sale[i]!) return p.s[i]!;
    if (e < p.llega[i + 1]!) {
      const f = (e - p.sale[i]!) / (p.llega[i + 1]! - p.sale[i]!);
      const suave = f * f * (3 - 2 * f); // arranca y frena
      return p.s[i]! + (p.s[i + 1]! - p.s[i]!) * suave;
    }
  }
  return p.s[p.s.length - 1]!;
}

export class Simulacion {
  private readonly acum = new Map<string, number[]>();
  private readonly perfiles = new Map<string, [Perfil, Perfil]>();
  private readonly salidas = new Map<string, number[]>();

  readonly lineas: Linea[];

  constructor(lineas: Linea[]) {
    this.lineas = lineas;
    for (const l of lineas) {
      this.acum.set(l.id, acumulado(l.trazado));
      this.perfiles.set(l.id, [perfil(l, 0), perfil(l, 1)]);
    }
  }

  /** Horas de salida (ms) desde cada terminal en el día de servicio que contiene `ms`. */
  salidasDelDia(linea: Linea, ms: number): number[] {
    const clave = `${linea.id}|${enBogota(ms).clave}`;
    const cache = this.salidas.get(clave);
    if (cache) return cache;
    const dia = tipoDia(ms);
    const [abre, cierra] = ventanaServicio(linea.id, dia);
    const base = medianocheBogota(ms);
    const out: number[] = [];
    for (let m = abre; m <= cierra - ULTIMA_SALIDA_ANTES_DEL_CIERRE; m += frecuencia(linea.id, dia, m)) {
      out.push(base + m * 60000);
    }
    this.salidas.set(clave, out);
    return out;
  }

  enServicio(linea: Linea, ms: number): boolean {
    const [abre, cierra] = ventanaServicio(linea.id, tipoDia(ms));
    const { minutos } = enBogota(ms);
    if (linea.tipo === 'cable') return minutos >= abre && minutos < cierra;
    const p = this.perfiles.get(linea.id)![0];
    return minutos >= abre && minutos < cierra - ULTIMA_SALIDA_ANTES_DEL_CIERRE + p.duracion / 60;
  }

  vehiculos(ms: number, visibles?: (l: Linea) => boolean): Vehiculo[] {
    const out: Vehiculo[] = [];
    for (const l of this.lineas) {
      if (visibles && !visibles(l)) continue;
      if (l.tipo === 'cable') this.cabinas(l, ms, out);
      else this.trenes(l, ms, out);
    }
    return out;
  }

  private trenes(l: Linea, ms: number, out: Vehiculo[]) {
    const perfiles = this.perfiles.get(l.id)!;
    const acum = this.acum.get(l.id)!;
    const salidas = this.salidasDelDia(l, ms);
    const duracionMs = perfiles[0].duracion * 1000;
    let i = buscar(salidas, ms - duracionMs);
    for (; i < salidas.length && salidas[i]! <= ms; i++) {
      const e = (ms - salidas[i]!) / 1000;
      for (const sentido of [0, 1] as const) {
        const d = avance(perfiles[sentido], e);
        const s = sentido === 0 ? d : l.largo - d;
        const [lon, lat] = puntoEn(l.trazado, acum, s, sentido === 0 ? 4 : -4);
        out.push({ linea: l.id, tipo: l.tipo, sentido, lon, lat });
      }
    }
  }

  private cabinas(l: Linea, ms: number, out: Vehiculo[]) {
    if (!this.enServicio(l, ms)) return;
    const acum = this.acum.get(l.id)!;
    const recorrido = ((ms / 1000) * VELOCIDAD.cable) % SEPARACION_CABINAS;
    for (let s = recorrido; s < l.largo; s += SEPARACION_CABINAS) {
      for (const sentido of [0, 1] as const) {
        const pos = sentido === 0 ? s : l.largo - s;
        const [lon, lat] = puntoEn(l.trazado, acum, pos, sentido === 0 ? 14 : -14);
        out.push({ linea: l.id, tipo: l.tipo, sentido, lon, lat });
      }
    }
  }

  /** Próximos trenes que pasan por una estación, en ambos sentidos. */
  llegadas(l: Linea, indice: number, ms: number, cuantos = 2): Llegada[] {
    if (l.tipo === 'cable') return [];
    const perfiles = this.perfiles.get(l.id)!;
    const n = l.estaciones.length;
    const out: Llegada[] = [];
    for (const sentido of [0, 1] as const) {
      const idx = sentido === 0 ? indice : n - 1 - indice;
      if (idx === n - 1) continue; // es la última estación en este sentido
      const hacia = l.estaciones[sentido === 0 ? n - 1 : 0]!.nombre;
      const offset = perfiles[sentido].sale[idx]! * 1000;
      const encontradas: number[] = [];
      for (const dia of [ms, medianocheBogota(ms) + 86400000 + 3600000]) {
        const salidas = this.salidasDelDia(l, dia);
        for (let i = buscar(salidas, ms - offset); i < salidas.length && encontradas.length < cuantos; i++) {
          const t = salidas[i]! + offset;
          if (t >= ms) encontradas.push(t);
        }
        if (encontradas.length >= cuantos) break;
      }
      for (const t of encontradas) out.push({ min: (t - ms) / 60000, hacia });
    }
    return out.sort((a, b) => a.min - b.min);
  }

  duracionViaje(l: Linea): number {
    return this.perfiles.get(l.id)![0].duracion;
  }
}

/** Primer índice con valor >= x (arreglo ordenado). */
function buscar(arr: number[], x: number): number {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid]! < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
