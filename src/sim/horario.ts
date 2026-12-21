// Horarios y frecuencias aproximadas del Metro de Medellín.
// Fuente de los horarios: metrodemedellin.gov.co (lunes a sábado 4:30 a. m. – 11:00 p. m.,
// domingos y festivos 5:00 a. m. – 10:00 p. m.; los cables de barrio abren más tarde el domingo).
// Las frecuencias son una aproximación para la simulación, no el plan oficial de operación.

export type TipoDia = 'habil' | 'sabado' | 'domingo';

const OFFSET_BOGOTA = -5 * 60 * 60 * 1000;

/** Fecha y minutos del día en hora de Colombia (UTC-5, sin horario de verano). */
export function enBogota(ms: number) {
  const d = new Date(ms + OFFSET_BOGOTA);
  return {
    clave: d.toISOString().slice(0, 10),
    diaSemana: d.getUTCDay(),
    minutos: d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60 + d.getUTCMilliseconds() / 60000,
  };
}

/** Milisegundos (época) de la medianoche de Bogotá del día que contiene `ms`. */
export function medianocheBogota(ms: number): number {
  const d = new Date(ms + OFFSET_BOGOTA);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - OFFSET_BOGOTA;
}

// Festivos de Colombia 2026 y 2027 (Ley Emiliani).
const FESTIVOS = new Set([
  '2026-01-01', '2026-01-12', '2026-03-23', '2026-04-02', '2026-04-03', '2026-05-01', '2026-05-18',
  '2026-06-08', '2026-06-15', '2026-06-29', '2026-07-20', '2026-08-07', '2026-08-17', '2026-10-12',
  '2026-11-02', '2026-11-16', '2026-12-08', '2026-12-25',
  '2027-01-01', '2027-01-11', '2027-03-22', '2027-03-25', '2027-03-26', '2027-05-01', '2027-05-10',
  '2027-05-31', '2027-06-07', '2027-07-05', '2027-07-20', '2027-08-07', '2027-08-16', '2027-10-18',
  '2027-11-01', '2027-11-15', '2027-12-08', '2027-12-25',
]);

export function tipoDia(ms: number): TipoDia {
  const { clave, diaSemana } = enBogota(ms);
  if (diaSemana === 0 || FESTIVOS.has(clave)) return 'domingo';
  if (diaSemana === 6) return 'sabado';
  return 'habil';
}

/** Ventana de servicio en minutos desde la medianoche: [apertura, cierre]. */
export function ventanaServicio(linea: string, dia: TipoDia): [number, number] {
  if (linea === 'L') return dia === 'domingo' ? [510, 1080] : [540, 1080];
  if (dia !== 'domingo') return [270, 1380];
  if (linea === 'A' || linea === 'B' || linea === 'T') return [300, 1320];
  if (linea === 'K') return [510, 1320];
  return [540, 1320];
}

/** Minutos entre trenes que salen de cada terminal a la hora `min`. */
export function frecuencia(linea: string, dia: TipoDia, min: number): number {
  const pico = dia === 'habil' && ((min >= 330 && min < 510) || (min >= 990 && min < 1170));
  const extremos = min < 330 || min >= 1260;
  const base = linea === 'A' ? 1 : linea === 'B' ? 1.5 : 1.8;
  let f: number;
  if (dia === 'domingo') f = extremos ? 10 : 7;
  else if (pico) f = 3;
  else if (extremos) f = 7;
  else f = dia === 'sabado' ? 5 : 4.5;
  return Math.round(f * base * 10) / 10;
}

/** Ocupación estimada (0–1) según la hora: curva típica de demanda de un sistema masivo. */
export function demanda(dia: TipoDia, min: number): number {
  const h = min / 60;
  const puntos: [number, number][] =
    dia === 'habil'
      ? [[4.5, 0.15], [6, 0.7], [7, 0.95], [8.5, 0.7], [10, 0.45], [12.5, 0.55], [15, 0.5], [17.5, 0.95], [19, 0.75], [21, 0.35], [23, 0.12]]
      : dia === 'sabado'
        ? [[4.5, 0.1], [7, 0.45], [10, 0.6], [13, 0.65], [17, 0.6], [20, 0.45], [23, 0.15]]
        : [[5, 0.08], [9, 0.3], [12, 0.45], [16, 0.5], [19, 0.35], [22, 0.1]];
  if (h <= puntos[0]![0]) return puntos[0]![1];
  for (let i = 1; i < puntos.length; i++) {
    const [h1, v1] = puntos[i]!;
    const [h0, v0] = puntos[i - 1]!;
    if (h <= h1) return v0 + ((v1 - v0) * (h - h0)) / (h1 - h0);
  }
  return puntos[puntos.length - 1]![1];
}
