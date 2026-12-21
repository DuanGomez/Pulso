import type { StyleSpecification } from 'maplibre-gl';

export const COLOR_LINEA: Record<string, string> = {
  A: '#4f8dff',
  B: '#ffa23a',
  T: '#2dd4bf',
  K: '#7ee081',
  J: '#f2d64b',
  L: '#b892ff',
  H: '#ff7aa8',
  M: '#7dd3fc',
  P: '#fb7d4b',
};

const FUENTE = ['Noto Sans Regular'];

/** Estilo nocturno propio sobre las teselas abiertas de OpenFreeMap (OpenStreetMap). */
export const estilo: StyleSpecification = {
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {
    osm: {
      type: 'vector',
      url: 'https://tiles.openfreemap.org/planet',
      attribution:
        '<a href="https://openfreemap.org">OpenFreeMap</a> · © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    },
    relieve: {
      type: 'raster-dem',
      tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
      encoding: 'terrarium',
      tileSize: 256,
      maxzoom: 14,
      attribution: 'Relieve: Mapzen / AWS Terrain Tiles',
    },
    sombras: {
      type: 'raster-dem',
      tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
      encoding: 'terrarium',
      tileSize: 256,
      maxzoom: 14,
    },
  },
  sky: {
    'sky-color': '#0b1020',
    'horizon-color': '#1a2440',
    'fog-color': '#0b1020',
    'sky-horizon-blend': 0.6,
    'horizon-fog-blend': 0.6,
    'fog-ground-blend': 0.4,
  },
  terrain: { source: 'relieve', exaggeration: 1.25 },
  layers: [
    { id: 'fondo', type: 'background', paint: { 'background-color': '#0d1222' } },
    {
      id: 'cobertura',
      type: 'fill',
      source: 'osm',
      'source-layer': 'landcover',
      paint: { 'fill-color': '#0f1a22', 'fill-opacity': 0.7 },
    },
    {
      id: 'parques',
      type: 'fill',
      source: 'osm',
      'source-layer': 'park',
      paint: { 'fill-color': '#10211f', 'fill-opacity': 0.8 },
    },
    {
      id: 'sombras',
      type: 'hillshade',
      source: 'sombras',
      paint: {
        'hillshade-shadow-color': '#04060d',
        'hillshade-highlight-color': '#2c3758',
        'hillshade-accent-color': '#141b33',
        'hillshade-exaggeration': 0.55,
      },
    },
    {
      id: 'agua',
      type: 'fill',
      source: 'osm',
      'source-layer': 'water',
      paint: { 'fill-color': '#0c2340' },
    },
    {
      id: 'rio',
      type: 'line',
      source: 'osm',
      'source-layer': 'waterway',
      filter: ['==', ['get', 'class'], 'river'],
      paint: { 'line-color': '#1d4a7a', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.5, 15, 6] },
    },
    {
      id: 'vias-menores',
      type: 'line',
      source: 'osm',
      'source-layer': 'transportation',
      minzoom: 12,
      filter: ['match', ['get', 'class'], ['minor', 'service', 'tertiary'], true, false],
      paint: {
        'line-color': '#1b2340',
        'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.4, 16, 3],
      },
    },
    {
      id: 'vias-principales',
      type: 'line',
      source: 'osm',
      'source-layer': 'transportation',
      filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary'], true, false],
      paint: {
        'line-color': '#28335a',
        'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.6, 16, 6],
      },
    },
    {
      id: 'edificios',
      type: 'fill-extrusion',
      source: 'osm',
      'source-layer': 'building',
      minzoom: 13,
      paint: {
        'fill-extrusion-color': [
          'interpolate',
          ['linear'],
          ['coalesce', ['get', 'render_height'], 6],
          0,
          '#19213a',
          40,
          '#26315a',
          120,
          '#35427a',
        ],
        'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 6],
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
        'fill-extrusion-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0, 14, 0.9],
      },
    },
    {
      id: 'barrios',
      type: 'symbol',
      source: 'osm',
      'source-layer': 'place',
      filter: ['match', ['get', 'class'], ['city', 'town', 'suburb', 'quarter', 'neighbourhood'], true, false],
      layout: {
        'text-field': ['get', 'name'],
        'text-font': FUENTE,
        'text-size': ['match', ['get', 'class'], ['city', 'town'], 14, 11],
        'text-letter-spacing': 0.04,
        'text-max-width': 8,
      },
      paint: {
        'text-color': '#7d89a8',
        'text-halo-color': '#0b1020',
        'text-halo-width': 1.4,
      },
    },
  ],
};

export const FUENTE_ETIQUETAS = FUENTE;
