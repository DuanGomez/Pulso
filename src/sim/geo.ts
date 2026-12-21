const R = 6371008.8;
const rad = (d: number) => (d * Math.PI) / 180;

export function distancia(a: readonly [number, number], b: readonly [number, number]): number {
  const dLat = rad(b[1] - a[1]);
  const dLon = rad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function acumulado(trazado: readonly (readonly [number, number])[]): number[] {
  const out = [0];
  for (let i = 1; i < trazado.length; i++) {
    out.push(out[i - 1]! + distancia(trazado[i - 1]!, trazado[i]!));
  }
  return out;
}

/**
 * Punto a `s` metros sobre el trazado. `lateral` lo corre en metros a la derecha
 * del sentido de avance (para separar las dos vías o los dos cables).
 */
export function puntoEn(
  trazado: readonly (readonly [number, number])[],
  acum: readonly number[],
  s: number,
  lateral = 0,
): [number, number] {
  const total = acum[acum.length - 1]!;
  const x = Math.max(0, Math.min(total, s));
  let lo = 0;
  let hi = acum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (acum[mid]! <= x) lo = mid;
    else hi = mid;
  }
  const a = trazado[lo]!;
  const b = trazado[hi]!;
  const tramo = acum[hi]! - acum[lo]! || 1;
  const t = (x - acum[lo]!) / tramo;
  const lon = a[0] + (b[0] - a[0]) * t;
  const lat = a[1] + (b[1] - a[1]) * t;
  if (!lateral) return [lon, lat];
  const k = Math.cos(rad(lat));
  const dx = (b[0] - a[0]) * k;
  const dy = b[1] - a[1];
  const n = Math.hypot(dx, dy) || 1;
  const metrosPorGrado = 111320;
  // Perpendicular a la derecha: (dy, -dx)
  return [lon + ((dy / n) * lateral) / (metrosPorGrado * k), lat + ((-dx / n) * lateral) / metrosPorGrado];
}
