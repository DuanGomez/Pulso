// Descarga las líneas y estaciones del sistema Metro desde los datos abiertos
// de la Alcaldía de Medellín (servidor de mapas ArcGIS) y las guarda en data/raw.
import { mkdir, writeFile } from 'node:fs/promises';

const BASE =
  'https://www.medellin.gov.co/servidormapas/rest/services/transporte/VC_Infraest_Gestion_Transporte/MapServer';

async function query(layer, params) {
  const url = new URL(`${BASE}/${layer}/query`);
  for (const [k, v] of Object.entries({ where: '1=1', outSR: '4326', f: 'geojson', ...params })) {
    url.searchParams.set(k, v);
  }
  const res = await fetch(url, { headers: { 'User-Agent': 'Pulso/1.0' } });
  if (!res.ok) throw new Error(`${layer}: HTTP ${res.status}`);
  const json = await res.json();
  if (!json.features?.length) throw new Error(`${layer}: sin datos`);
  return json;
}

const lineas = await query(12, { outFields: 'linea,nombre_tra,nombre,estado', geometryPrecision: '6' });
const estaciones = await query(11, { outFields: 'nombre,linea,estado,tipo_est', geometryPrecision: '6' });

await mkdir('data/raw', { recursive: true });
await writeFile('data/raw/lineas.geojson', JSON.stringify(lineas));
await writeFile('data/raw/estaciones.geojson', JSON.stringify(estaciones));
console.log(`líneas: ${lineas.features.length} · estaciones: ${estaciones.features.length}`);
