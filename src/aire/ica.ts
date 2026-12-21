// Categorías del Índice de Calidad del Aire para PM2.5 en Colombia
// (Resolución 2254 de 2017, promedio de 24 horas en µg/m³).

export interface Categoria {
  nombre: string;
  corto: string;
  color: string;
  consejo: string;
}

const CATEGORIAS: [number, Categoria][] = [
  [12, { nombre: 'Buena', corto: 'Buena', color: '#3ddc84', consejo: 'Buen momento para salir a caminar o montar en bici.' }],
  [37, { nombre: 'Aceptable', corto: 'Aceptable', color: '#ffd84d', consejo: 'Sin problema para la mayoría; personas muy sensibles, con calma.' }],
  [55, { nombre: 'Dañina para grupos sensibles', corto: 'Sensibles', color: '#ff9a3c', consejo: 'Niños, mayores y personas con asma: mejor bajar el ejercicio al aire libre.' }],
  [150, { nombre: 'Dañina para la salud', corto: 'Dañina', color: '#ff5263', consejo: 'Evita el ejercicio intenso al aire libre.' }],
  [250, { nombre: 'Muy dañina para la salud', corto: 'Muy dañina', color: '#b06ad9', consejo: 'Quédate en espacios cerrados en lo posible.' }],
  [Infinity, { nombre: 'Peligrosa', corto: 'Peligrosa', color: '#a3324f', consejo: 'Evita salir.' }],
];

export const SIN_DATO: Categoria = { nombre: 'Sin dato', corto: 'Sin dato', color: '#6b7690', consejo: '' };

export function categoria(pm25: number | null | undefined): Categoria {
  if (pm25 == null || Number.isNaN(pm25)) return SIN_DATO;
  const v = Math.round(pm25);
  return CATEGORIAS.find(([max]) => v <= max)![1];
}

export const ESCALA = CATEGORIAS.slice(0, 4).map(([max, c]) => ({ max, ...c }));
