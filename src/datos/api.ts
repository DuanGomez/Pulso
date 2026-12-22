import type { AireModelo, Clima, DatosAire, DatosMetro } from '../tipos';

const BASE = import.meta.env.BASE_URL;
export const CENTRO: [number, number] = [-75.5736, 6.2476];

async function json<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return (await res.json()) as T;
}

export const cargarMetro = () => json<DatosMetro>(`${BASE}data/metro.json`);
// El aire del SIATA lo refresca cada hora la GitHub Action que publica en GitHub Pages (que permite CORS).
// Desde cualquier otro dominio (p. ej. pages.dev) se lee de ahí y, si falla, de la copia local.
const AIRE_VIVO = 'https://duangomez.github.io/Pulso/data/aire.json';
export async function cargarAire(): Promise<DatosAire> {
  const t = Math.floor(Date.now() / 600000);
  if (!location.hostname.endsWith('github.io')) {
    try {
      return await json<DatosAire>(`${AIRE_VIVO}?t=${t}`);
    } catch {
      /* se usa la copia que viene con el despliegue */
    }
  }
  return json<DatosAire>(`${BASE}data/aire.json?t=${t}`);
}

interface RespuestaClima {
  current: {
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    wind_speed_10m: number;
    weather_code: number;
    is_day: number;
  };
  hourly: { time: string[]; temperature_2m: number[]; precipitation_probability: (number | null)[] };
}

export async function cargarClima(): Promise<Clima> {
  const u = new URL('https://api.open-meteo.com/v1/forecast');
  u.search = new URLSearchParams({
    latitude: String(CENTRO[1]),
    longitude: String(CENTRO[0]),
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day',
    hourly: 'temperature_2m,precipitation_probability',
    timezone: 'America/Bogota',
    past_days: '1',
    forecast_days: '2',
  }).toString();
  const r = await json<RespuestaClima>(u.toString());
  return {
    temperatura: r.current.temperature_2m,
    sensacion: r.current.apparent_temperature,
    humedad: r.current.relative_humidity_2m,
    viento: r.current.wind_speed_10m,
    codigo: r.current.weather_code,
    esDia: r.current.is_day === 1,
    horas: r.hourly.time,
    temperaturaHoras: r.hourly.temperature_2m,
    lluviaProb: r.hourly.precipitation_probability,
  };
}

export async function cargarAireModelo(): Promise<AireModelo> {
  const u = new URL('https://air-quality-api.open-meteo.com/v1/air-quality');
  u.search = new URLSearchParams({
    latitude: String(CENTRO[1]),
    longitude: String(CENTRO[0]),
    hourly: 'pm2_5',
    timezone: 'America/Bogota',
    past_days: '1',
    forecast_days: '2',
  }).toString();
  const r = await json<{ hourly: { time: string[]; pm2_5: (number | null)[] } }>(u.toString());
  return { horas: r.hourly.time, pm25: r.hourly.pm2_5 };
}

/** Código WMO del tiempo → texto corto en español. */
export function describirTiempo(codigo: number): string {
  if (codigo === 0) return 'Despejado';
  if (codigo <= 2) return 'Parcialmente nublado';
  if (codigo === 3) return 'Nublado';
  if (codigo <= 48) return 'Neblina';
  if (codigo <= 57) return 'Llovizna';
  if (codigo <= 67) return 'Lluvia';
  if (codigo <= 77) return 'Granizo';
  if (codigo <= 82) return 'Aguaceros';
  return 'Tormenta';
}
