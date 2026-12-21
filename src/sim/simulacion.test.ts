import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import type { DatosMetro } from '../tipos';
import { categoria } from '../aire/ica';
import { acumulado, distancia, puntoEn } from './geo';
import { enBogota, frecuencia, tipoDia, ventanaServicio } from './horario';
import { Simulacion } from './simulacion';

const datos = JSON.parse(readFileSync('public/data/metro.json', 'utf8')) as DatosMetro;
const sim = new Simulacion(datos.lineas);
const linea = (id: string) => datos.lineas.find((l) => l.id === id)!;
/** 2026-12-21 (lunes) a la hora dada en Bogotá. */
const lunes = (h: number, m = 0) => Date.UTC(2026, 11, 21, h + 5, m);

describe('horario', () => {
  it('reconoce días hábiles, sábados, domingos y festivos', () => {
    expect(tipoDia(lunes(10))).toBe('habil');
    expect(tipoDia(Date.UTC(2026, 11, 26, 15))).toBe('sabado');
    expect(tipoDia(Date.UTC(2026, 11, 27, 15))).toBe('domingo');
    expect(tipoDia(Date.UTC(2026, 11, 25, 15))).toBe('domingo'); // Navidad
  });

  it('usa la hora de Colombia', () => {
    expect(enBogota(lunes(6, 30)).minutos).toBe(390);
  });

  it('los trenes van más seguido en hora pico', () => {
    expect(frecuencia('A', 'habil', 7 * 60)).toBeLessThan(frecuencia('A', 'habil', 11 * 60));
    expect(frecuencia('A', 'domingo', 11 * 60)).toBeGreaterThan(frecuencia('A', 'habil', 11 * 60));
  });

  it('abre más tarde los domingos', () => {
    expect(ventanaServicio('A', 'habil')[0]).toBeLessThan(ventanaServicio('A', 'domingo')[0]);
    expect(ventanaServicio('J', 'domingo')[0]).toBe(540);
  });
});

describe('simulación', () => {
  it('la línea A tarda cerca de 40 minutos de punta a punta', () => {
    const min = sim.duracionViaje(linea('A')) / 60;
    expect(min).toBeGreaterThan(35);
    expect(min).toBeLessThan(48);
  });

  it('no hay trenes a las 2 de la mañana y sí a las 7', () => {
    expect(sim.vehiculos(lunes(2)).length).toBe(0);
    const pico = sim.vehiculos(lunes(7)).filter((v) => v.linea === 'A').length;
    expect(pico).toBeGreaterThan(20);
  });

  it('todos los trenes quedan sobre su línea', () => {
    for (const v of sim.vehiculos(lunes(12, 17))) {
      const l = linea(v.linea);
      const acum = acumulado(l.trazado);
      let cerca = false;
      for (let s = 0; s <= l.largo && !cerca; s += 20) {
        cerca = distancia(puntoEn(l.trazado, acum, s), [v.lon, v.lat]) < 40;
      }
      expect(cerca).toBe(true);
    }
  });

  it('da los próximos trenes de una estación del medio en los dos sentidos', () => {
    const a = linea('A');
    const i = a.estaciones.findIndex((e) => e.nombre === 'San Antonio');
    const llegadas = sim.llegadas(a, i, lunes(9, 3), 1);
    expect(llegadas).toHaveLength(2);
    expect(new Set(llegadas.map((l) => l.hacia))).toEqual(new Set(['Niquía', 'La Estrella']));
    for (const l of llegadas) expect(l.min).toBeLessThanOrEqual(frecuencia('A', 'habil', 540) + 0.01);
  });

  it('después del cierre la próxima salida es al otro día', () => {
    const a = linea('A');
    const [prox] = sim.llegadas(a, 0, lunes(23, 30), 1);
    expect(prox!.min).toBeGreaterThan(4 * 60);
  });

  it('los cables mueven cabinas solo en su horario', () => {
    expect(sim.vehiculos(lunes(3)).some((v) => v.tipo === 'cable')).toBe(false);
    expect(sim.vehiculos(lunes(10)).some((v) => v.linea === 'K')).toBe(true);
    expect(sim.vehiculos(lunes(20)).some((v) => v.linea === 'L')).toBe(false); // Arví cierra a las 6
  });
});

describe('ICA', () => {
  it('clasifica el PM2.5 con la norma colombiana', () => {
    expect(categoria(8).nombre).toBe('Buena');
    expect(categoria(37).nombre).toBe('Aceptable');
    expect(categoria(38).nombre).toBe('Dañina para grupos sensibles');
    expect(categoria(null).nombre).toBe('Sin dato');
  });
});
