// Convierte los datos abiertos crudos (data/raw) en public/data/metro.json:
// por cada línea, su trazado, su largo y sus estaciones ordenadas con la
// distancia (en metros) a la que quedan sobre el trazado.
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const LINEAS = [
  { id: 'A', fuente: 'Línea A', estaciones: ['Línea A'], tipo: 'metro', nombre: 'Niquía – La Estrella', desde: 'Niquía' },
  { id: 'B', fuente: 'Línea B', estaciones: ['Línea B'], tipo: 'metro', nombre: 'San Antonio – San Javier', desde: 'San Antonio' },
  { id: 'T', fuente: 'Línea T', estaciones: ['Línea T-A'], tipo: 'tranvia', nombre: 'Tranvía de Ayacucho', desde: 'San Antonio' },
  { id: 'K', fuente: 'Línea K', estaciones: ['Línea K'], tipo: 'cable', nombre: 'Acevedo – Santo Domingo', desde: 'Acevedo' },
  { id: 'J', fuente: 'Línea J', estaciones: ['Línea J'], tipo: 'cable', nombre: 'San Javier – La Aurora', desde: 'San Javier' },
  { id: 'L', fuente: 'Línea L', estaciones: ['Línea L'], tipo: 'cable', nombre: 'Santo Domingo – Arví', desde: 'Santo Domingo Savio' },
  { id: 'H', fuente: 'Línea H', estaciones: ['Línea H'], tipo: 'cable', nombre: 'Oriente – Villa Sierra', desde: 'Oriente' },
  { id: 'M', fuente: 'Línea M', estaciones: ['Línea M'], tipo: 'cable', nombre: 'Miraflores – Trece de Noviembre', desde: 'Miraflores' },
  { id: 'P', fuente: 'Línea P', estaciones: ['Línea P'], tipo: 'cable', nombre: 'Acevedo – El Progreso', desde: 'Acevedo' },
];

// Estaciones de otras líneas que quedan a menos de esta distancia del trazado
// se toman como estaciones de transferencia (p. ej. Acevedo en la Línea K).
const RADIO_TRANSFERENCIA = 140;
const LINEAS_OMITIDAS = new Set(['Línea 1', 'Línea 2', 'Línea O']);

const R = 6371008.8;
const rad = (d) => (d * Math.PI) / 180;

function haversine([lon1, lat1], [lon2, lat2]) {
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** Proyecta un punto sobre la polilínea; devuelve la distancia a lo largo y la separación. */
function proyectar(coords, acum, p) {
  const k = Math.cos(rad(p[1]));
  let mejor = { s: 0, d: Infinity };
  for (let i = 0; i < coords.length - 1; i++) {
    const a = coords[i];
    const b = coords[i + 1];
    const ax = (a[0] - p[0]) * k;
    const ay = a[1] - p[1];
    const bx = (b[0] - p[0]) * k;
    const by = b[1] - p[1];
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2));
    const q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const d = haversine(q, p);
    if (d < mejor.d) mejor = { s: acum[i] + (acum[i + 1] - acum[i]) * t, d };
  }
  return mejor;
}

function acumulado(coords) {
  const out = [0];
  for (let i = 1; i < coords.length; i++) out.push(out[i - 1] + haversine(coords[i - 1], coords[i]));
  return out;
}

const norm = (s) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

const lineasRaw = JSON.parse(await readFile('data/raw/lineas.geojson', 'utf8'));
const estacionesRaw = JSON.parse(await readFile('data/raw/estaciones.geojson', 'utf8'));

const salida = [];
for (const cfg of LINEAS) {
  const feat = lineasRaw.features.find((f) => f.properties.linea === cfg.fuente && f.properties.estado === 1);
  if (!feat) throw new Error(`No está el trazado de ${cfg.fuente}`);
  let coords =
    feat.geometry.type === 'LineString' ? feat.geometry.coordinates : feat.geometry.coordinates.flat();
  coords = coords.map(([x, y]) => [Math.round(x * 1e6) / 1e6, Math.round(y * 1e6) / 1e6]);
  let acum = acumulado(coords);

  const candidatas = estacionesRaw.features.filter((f) => {
    const p = f.properties;
    if (LINEAS_OMITIDAS.has(p.linea)) return false;
    if (cfg.estaciones.includes(p.linea)) return true; // propias (algunos cables figuran como proyectados)
    return p.estado === 1;
  });

  const vistas = new Map();
  for (const f of candidatas) {
    const propia = cfg.estaciones.includes(f.properties.linea);
    const { s, d } = proyectar(coords, acum, f.geometry.coordinates);
    if (!propia && d > RADIO_TRANSFERENCIA) continue;
    if (propia && d > 600) continue;
    const nombre = f.properties.nombre.replace(/\s+/g, ' ').trim();
    const clave = norm(nombre);
    const previa = vistas.get(clave);
    if (previa && previa.sep <= d) continue;
    vistas.set(clave, { nombre, s, sep: d, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] });
  }

  let estaciones = [...vistas.values()].sort((a, b) => a.s - b.s);
  // Orienta el trazado para que empiece en la estación de origen de la línea.
  const iOrigen = estaciones.findIndex((e) => norm(e.nombre) === norm(cfg.desde));
  if (iOrigen > estaciones.length / 2) {
    coords = coords.reverse();
    acum = acumulado(coords);
    estaciones = estaciones
      .map((e) => ({ ...e, s: proyectar(coords, acum, [e.lon, e.lat]).s }))
      .sort((a, b) => a.s - b.s);
  }
  if (estaciones.length < 2) throw new Error(`${cfg.id}: muy pocas estaciones (${estaciones.length})`);

  // Recorta el trazado entre la primera y la última estación.
  const s0 = estaciones[0].s;
  const s1 = estaciones.at(-1).s;
  const recorte = [];
  for (let i = 0; i < coords.length; i++) {
    if (acum[i] > s0 && acum[i] < s1) recorte.push(coords[i]);
  }
  const punto = (s) => {
    let i = acum.findIndex((v) => v >= s);
    if (i <= 0) return coords[Math.max(i, 0)];
    const t = (s - acum[i - 1]) / (acum[i] - acum[i - 1] || 1);
    return [coords[i - 1][0] + (coords[i][0] - coords[i - 1][0]) * t, coords[i - 1][1] + (coords[i][1] - coords[i - 1][1]) * t];
  };
  const trazado = [punto(s0), ...recorte, punto(s1)].map(([x, y]) => [
    Math.round(x * 1e6) / 1e6,
    Math.round(y * 1e6) / 1e6,
  ]);
  const acumFinal = acumulado(trazado);

  salida.push({
    id: cfg.id,
    nombre: cfg.nombre,
    tipo: cfg.tipo,
    largo: Math.round(acumFinal.at(-1)),
    trazado,
    estaciones: estaciones.map((e) => ({
      nombre: e.nombre,
      s: Math.round(proyectar(trazado, acumFinal, [e.lon, e.lat]).s),
      lon: Math.round(e.lon * 1e6) / 1e6,
      lat: Math.round(e.lat * 1e6) / 1e6,
    })),
  });
}

await mkdir('public/data', { recursive: true });
await writeFile(
  'public/data/metro.json',
  JSON.stringify({ fuente: 'Alcaldía de Medellín · datos abiertos (SITVA)', lineas: salida }),
);
for (const l of salida) {
  console.log(`${l.id} ${(l.largo / 1000).toFixed(1)} km · ${l.estaciones.length} est.: ${l.estaciones.map((e) => e.nombre).join(', ')}`);
}
