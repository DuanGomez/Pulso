// Lee el PM2.5 de las estaciones oficiales del SIATA (geoportal) y escribe
// public/data/aire.json. El navegador no puede pedirlo directo (CORS), así que
// lo trae el despliegue cada hora. Si falla, se deja el archivo anterior.
import { mkdir, writeFile } from 'node:fs/promises';

const URL_SIATA = 'https://geoportal.siata.gov.co/fastgeoapi/geodata/geodataJson/1/pm25_minio';

try {
  const res = await fetch(URL_SIATA, { headers: { 'User-Agent': 'Pulso/1.0' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const geo = await res.json();
  const estaciones = geo.features
    .filter((f) => f.geometry?.coordinates && f.properties)
    .map(({ geometry, properties: p }) => ({
      codigo: p.codigo,
      nombre: p.nombreEstacion,
      municipio: p.Municipio,
      lon: geometry.coordinates[0],
      lat: geometry.coordinates[1],
      pm25: typeof p.PM25_24H_prom === 'number' && p.PM25_24H_prom >= 0 ? p.PM25_24H_prom : null,
      ica: typeof p.ICA_24H_prom === 'number' && p.ICA_24H_prom >= 0 ? p.ICA_24H_prom : null,
      hasta: p.fechaFin,
    }));
  await mkdir('public/data', { recursive: true });
  await writeFile(
    'public/data/aire.json',
    JSON.stringify({ fuente: 'SIATA · geoportal', actualizado: new Date().toISOString(), estaciones }),
  );
  console.log(`SIATA: ${estaciones.length} estaciones`);
} catch (err) {
  console.warn(`SIATA no respondió (${err.message}); se usa el último aire.json`);
}
