export type TipoLinea = 'metro' | 'tranvia' | 'cable';

export interface Estacion {
  nombre: string;
  /** Distancia en metros desde el inicio del trazado. */
  s: number;
  lon: number;
  lat: number;
}

export interface Linea {
  id: string;
  nombre: string;
  tipo: TipoLinea;
  largo: number;
  trazado: [number, number][];
  estaciones: Estacion[];
}

export interface DatosMetro {
  fuente: string;
  lineas: Linea[];
}

export interface EstacionAire {
  codigo: number;
  nombre: string;
  municipio: string;
  lon: number;
  lat: number;
  pm25: number | null;
  ica: number | null;
  hasta: string;
}

export interface DatosAire {
  fuente: string;
  actualizado: string;
  estaciones: EstacionAire[];
}

export interface Vehiculo {
  linea: string;
  tipo: TipoLinea;
  sentido: 0 | 1;
  lon: number;
  lat: number;
}

export interface Llegada {
  /** Minutos que faltan. */
  min: number;
  hacia: string;
}

export interface Clima {
  temperatura: number;
  sensacion: number;
  humedad: number;
  viento: number;
  codigo: number;
  esDia: boolean;
  /** Serie horaria del día: hora ISO local → valores. */
  horas: string[];
  temperaturaHoras: number[];
  lluviaProb: (number | null)[];
}

export interface AireModelo {
  horas: string[];
  pm25: (number | null)[];
}
