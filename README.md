<div align="center">

# Pulso · Medellín en vivo

**El Valle de Aburrá en un mapa 3D que respira:** el Metro moviéndose según sus horarios reales, la calidad del aire de las estaciones del SIATA y el clima del momento.

[**Abrir Pulso →**](https://duangomez.github.io/Pulso/)

<a href="https://duangomez.github.io/Pulso/"><img src="./docs/pulso.webp" alt="Pulso: mapa 3D de Medellín con las líneas del Metro, los trenes en hora pico y la calidad del aire por estación" width="100%" /></a>

</div>

## Qué hace

- **Metro simulado.** Las líneas A, B, el tranvía T-A y los Metrocables K, J, L, H, M y P, con su trazado y estaciones reales. Los trenes salen de cada terminal según el horario (lunes a sábado 4:30 a. m. – 11:00 p. m., domingos y festivos 5:00 a. m. – 10:00 p. m., cables con sus propios horarios), con más frecuencia en hora pico, y frenan y arrancan en cada estación.
- **Próximos trenes por estación.** Busca o toca una estación y ves cuánto falta para el próximo tren en cada sentido, la ocupación estimada y el aire más cercano.
- **Calidad del aire del SIATA.** PM2.5 promedio de 24 h de las estaciones oficiales, clasificado con el ICA de la Resolución 2254 de 2017, más una capa de calor sobre el valle.
- **Clima.** Temperatura, sensación, humedad, viento y probabilidad de lluvia de las próximas horas.
- **Repite el día.** Una línea de tiempo para mover la hora, verla a 60× o 300× y volver a "En vivo".
- **3D.** Relieve real de las montañas del valle y edificios extruidos.
- **Funciona en el celular** con pestañas abajo y paneles tipo hoja.

## Cómo funciona

```
 Datos abiertos Alcaldía ─► scripts/fetch-metro.mjs ─► data/raw ─► scripts/build-metro.mjs ─► metro.json ─┐
 (líneas y estaciones)       (GitHub Action semanal)                (trazado + distancia de cada estación)  │
                                                                                                           ├─► React + MapLibre
 SIATA geoportal (PM2.5) ──► scripts/fetch-aire.mjs ──► aire.json (en cada despliegue, cada hora) ─────────┤
                                                                                                           │
 Open-Meteo (clima y PM2.5 del modelo) ──────────────► directo desde el navegador ─────────────────────────┘
```

- El SIATA no deja leer sus datos desde otro sitio (CORS), así que una **GitHub Action despliega cada hora** y trae el aire fresco antes de construir. Si el SIATA no responde, queda la última copia buena.
- La **simulación** (`src/sim`) calcula para cada línea un perfil de viaje (tiempos de llegada y salida en cada estación) y, con las salidas del día, ubica cada tren en el trazado. Es pura y tiene pruebas con Vitest.
- El **mapa** usa un estilo nocturno propio sobre las teselas abiertas de OpenFreeMap (OpenStreetMap) y el relieve de AWS Terrain Tiles.

> Los trenes son una **simulación con horarios reales**, no la posición GPS de cada tren: el Metro de Medellín no publica esa información.

## Tecnologías

React 19 · TypeScript (estricto) · Vite · MapLibre GL (3D, relieve, capas de calor) · Vitest · GitHub Actions · GitHub Pages

## Correrlo

```bash
npm install
npm run dev      # http://localhost:5173/Pulso/
npm test         # pruebas de la simulación y del ICA
npm run build
```

## Fuentes de datos

- **SIATA** · Sistema de Alerta Temprana de Medellín y el Valle de Aburrá: PM2.5 de la red oficial de calidad del aire.
- **Alcaldía de Medellín** · datos abiertos del Sistema Integrado de Transporte (líneas y estaciones).
- **Open-Meteo** · clima y pronóstico de PM2.5.
- **OpenStreetMap / OpenFreeMap** · mapa base. **Mapzen / AWS Terrain Tiles** · relieve.

---

Hecho por [Duan Gómez](https://duangomez.pages.dev) en Medellín.
