import { useEffect, useRef } from 'react';
import { Map as MapaML, NavigationControl, setWorkerUrl, type GeoJSONSource, type MapLayerMouseEvent } from 'maplibre-gl';
import urlTrabajador from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { FeatureCollection } from 'geojson';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { DatosAire, DatosMetro } from '../tipos';
import type { Simulacion } from '../sim/simulacion';
import { categoria } from '../aire/ica';
import { COLOR_LINEA, FUENTE_ETIQUETAS, estilo } from './estilo';
import { CENTRO } from '../datos/api';

export interface Capas {
  metro: boolean;
  cables: boolean;
  aire: boolean;
  edificios: boolean;
  relieve: boolean;
}

export interface EstacionMapa {
  nombre: string;
  lineas: string[];
  lon: number;
  lat: number;
}

interface Props {
  metro: DatosMetro | null;
  aire: DatosAire | null;
  sim: Simulacion | null;
  capas: Capas;
  ahora: () => number;
  estaciones: EstacionMapa[];
  seleccion: string | null;
  enfoque: { lon: number; lat: number; n: number } | null;
  onEstacion: (nombre: string) => void;
  onAire: (codigo: number) => void;
  onLista?: () => void;
}

setWorkerUrl(urlTrabajador);

const vacio = (): FeatureCollection => ({ type: 'FeatureCollection', features: [] });

export function Mapa(props: Props) {
  const contenedor = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapaML | null>(null);
  const listo = useRef(false);
  const ultimo = useRef(props);
  ultimo.current = props;

  // Crear el mapa una sola vez.
  useEffect(() => {
    if (!contenedor.current) return;
    const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const angosto = window.innerWidth < 760;
    const m = new MapaML({
      container: contenedor.current,
      style: estilo,
      center: angosto ? [-75.575, 6.235] : CENTRO,
      zoom: angosto ? 11.2 : 12.1,
      pitch: 58,
      bearing: -16,
      maxPitch: 80,
      minZoom: 9.5,
      maxBounds: [
        [-75.85, 6.0],
        [-75.25, 6.55],
      ],
      attributionControl: { compact: true },
      fadeDuration: reducido ? 0 : 300,
    });
    m.addControl(new NavigationControl({ visualizePitch: true }), 'top-right');
    mapa.current = m;

    m.on('load', () => {
      m.addSource('aire', { type: 'geojson', data: vacio() });
      m.addLayer({
        id: 'aire-calor',
        type: 'heatmap',
        source: 'aire',
        paint: {
          'heatmap-weight': ['interpolate', ['linear'], ['coalesce', ['get', 'pm25'], 0], 0, 0, 12, 0.35, 37, 0.75, 60, 1],
          'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 10, 1.2, 14, 2],
          'heatmap-radius': ['interpolate', ['exponential', 2], ['zoom'], 10, 50, 13, 220, 15, 700],
          'heatmap-opacity': 0.5,
          'heatmap-color': [
            'interpolate',
            ['linear'],
            ['heatmap-density'],
            0,
            'rgba(0,0,0,0)',
            0.2,
            'rgba(61,220,132,0.35)',
            0.45,
            'rgba(255,216,77,0.55)',
            0.7,
            'rgba(255,154,60,0.7)',
            1,
            'rgba(255,82,99,0.8)',
          ],
        },
      });

      m.addSource('lineas', { type: 'geojson', data: vacio() });
      m.addLayer({
        id: 'lineas-borde',
        type: 'line',
        source: 'lineas',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#070a14',
          'line-width': ['interpolate', ['linear'], ['zoom'], 10, 4, 16, 12],
          'line-opacity': 0.8,
        },
      });
      m.addLayer({
        id: 'lineas-metro',
        type: 'line',
        source: 'lineas',
        filter: ['!=', ['get', 'tipo'], 'cable'],
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': ['interpolate', ['linear'], ['zoom'], 10, 2.2, 16, 7],
        },
      });
      m.addLayer({
        id: 'lineas-cable',
        type: 'line',
        source: 'lineas',
        filter: ['==', ['get', 'tipo'], 'cable'],
        paint: {
          'line-color': ['get', 'color'],
          'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.6, 16, 4],
          'line-dasharray': [2, 1.4],
        },
      });

      m.addSource('vehiculos', { type: 'geojson', data: vacio() });
      m.addLayer({
        id: 'vehiculos-brillo',
        type: 'circle',
        source: 'vehiculos',
        filter: ['!=', ['get', 'tipo'], 'cable'],
        paint: {
          'circle-color': ['get', 'color'],
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 6, 16, 18],
          'circle-blur': 1,
          'circle-opacity': 0.55,
        },
      });
      m.addLayer({
        id: 'vehiculos',
        type: 'circle',
        source: 'vehiculos',
        paint: {
          'circle-color': ['case', ['==', ['get', 'tipo'], 'cable'], ['get', 'color'], '#f5f7fb'],
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            10,
            ['case', ['==', ['get', 'tipo'], 'cable'], 1.6, 2.6],
            16,
            ['case', ['==', ['get', 'tipo'], 'cable'], 4.5, 7],
          ],
          'circle-stroke-color': ['get', 'color'],
          'circle-stroke-width': ['case', ['==', ['get', 'tipo'], 'cable'], 0, 2],
        },
      });

      m.addSource('estaciones', { type: 'geojson', data: vacio() });
      m.addLayer({
        id: 'estaciones',
        type: 'circle',
        source: 'estaciones',
        paint: {
          'circle-color': '#0b1020',
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 2.6, 16, 7],
          'circle-stroke-color': ['case', ['get', 'sel'], '#ffb547', '#e8ecf4'],
          'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 10, ['case', ['get', 'sel'], 3, 1.2], 16, ['case', ['get', 'sel'], 4.5, 2.5]],
        },
      });
      m.addLayer({
        id: 'estaciones-nombre',
        type: 'symbol',
        source: 'estaciones',
        minzoom: 12.4,
        layout: {
          'text-field': ['get', 'nombre'],
          'text-font': FUENTE_ETIQUETAS,
          'text-size': 11.5,
          'text-offset': [0.9, 0],
          'text-anchor': 'left',
          'text-optional': true,
        },
        paint: { 'text-color': '#dfe5f2', 'text-halo-color': '#0b1020', 'text-halo-width': 1.6 },
      });

      m.addLayer({
        id: 'aire-puntos',
        type: 'circle',
        source: 'aire',
        paint: {
          'circle-color': ['get', 'color'],
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 7, 15, 13],
          'circle-stroke-color': '#0b1020',
          'circle-stroke-width': 2,
        },
      });
      m.addLayer({
        id: 'aire-valor',
        type: 'symbol',
        source: 'aire',
        minzoom: 10.8,
        layout: {
          'text-field': ['to-string', ['get', 'valor']],
          'text-font': FUENTE_ETIQUETAS,
          'text-size': ['interpolate', ['linear'], ['zoom'], 11, 9, 15, 12],
          'text-allow-overlap': true,
        },
        paint: { 'text-color': '#0b1020' },
      });

      for (const capa of ['estaciones', 'aire-puntos']) {
        m.on('mouseenter', capa, () => (m.getCanvas().style.cursor = 'pointer'));
        m.on('mouseleave', capa, () => (m.getCanvas().style.cursor = ''));
      }
      m.on('click', 'estaciones', (e: MapLayerMouseEvent) => {
        const nombre = e.features?.[0]?.properties?.nombre as string | undefined;
        if (nombre) ultimo.current.onEstacion(nombre);
      });
      m.on('click', 'aire-puntos', (e: MapLayerMouseEvent) => {
        const codigo = Number(e.features?.[0]?.properties?.codigo);
        if (Number.isFinite(codigo)) ultimo.current.onAire(codigo);
      });

      listo.current = true;
      pintarDatos();
      aplicarCapas();
    });

    // Animación de los vehículos (~20 cuadros por segundo para no recargar el mapa).
    let raf = 0;
    let previo = 0;
    const cuadro = (t: number) => {
      raf = requestAnimationFrame(cuadro);
      if (!listo.current || t - previo < 50) return;
      previo = t;
      const { sim, capas, ahora } = ultimo.current;
      const fuente = m.getSource('vehiculos') as GeoJSONSource | undefined;
      if (!sim || !fuente) return;
      const lista = sim.vehiculos(ahora(), (l) => (l.tipo === 'cable' ? capas.cables : capas.metro));
      fuente.setData({
        type: 'FeatureCollection',
        features: lista.map((v) => ({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [v.lon, v.lat] },
          properties: { tipo: v.tipo, color: COLOR_LINEA[v.linea] ?? '#fff' },
        })),
      });
    };
    raf = requestAnimationFrame(cuadro);

    return () => {
      cancelAnimationFrame(raf);
      listo.current = false;
      m.remove();
      mapa.current = null;
    };
  }, []);

  function pintarDatos() {
    const m = mapa.current;
    if (!m || !listo.current) return;
    const { metro, aire, estaciones, seleccion } = ultimo.current;
    if (metro) {
      (m.getSource('lineas') as GeoJSONSource).setData({
        type: 'FeatureCollection',
        features: metro.lineas.map((l) => ({
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: l.trazado },
          properties: { id: l.id, tipo: l.tipo, color: COLOR_LINEA[l.id] ?? '#fff' },
        })),
      });
    }
    (m.getSource('estaciones') as GeoJSONSource).setData({
      type: 'FeatureCollection',
      features: estaciones.map((e) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [e.lon, e.lat] },
        properties: { nombre: e.nombre, sel: e.nombre === seleccion },
      })),
    });
    if (aire) {
      (m.getSource('aire') as GeoJSONSource).setData({
        type: 'FeatureCollection',
        features: aire.estaciones.map((e) => ({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [e.lon, e.lat] },
          properties: {
            codigo: e.codigo,
            pm25: e.pm25,
            valor: e.pm25 == null ? '–' : Math.round(e.pm25),
            color: categoria(e.pm25).color,
          },
        })),
      });
    }
  }

  function aplicarCapas() {
    const m = mapa.current;
    if (!m || !listo.current) return;
    const { capas } = ultimo.current;
    const ver = (ids: string[], si: boolean) =>
      ids.forEach((id) => m.getLayer(id) && m.setLayoutProperty(id, 'visibility', si ? 'visible' : 'none'));
    ver(['lineas-metro', 'estaciones', 'estaciones-nombre', 'vehiculos', 'vehiculos-brillo', 'lineas-borde'], capas.metro || capas.cables);
    ver(['lineas-cable'], capas.cables);
    if (m.getLayer('lineas-metro')) m.setFilter('lineas-metro', capas.metro ? ['!=', ['get', 'tipo'], 'cable'] : ['==', 1, 0]);
    ver(['aire-calor', 'aire-puntos', 'aire-valor'], capas.aire);
    ver(['edificios'], capas.edificios);
    ver(['sombras'], capas.relieve);
    m.setTerrain(capas.relieve ? { source: 'relieve', exaggeration: 1.25 } : null);
  }

  useEffect(pintarDatos, [props.metro, props.aire, props.estaciones, props.seleccion]);
  useEffect(aplicarCapas, [props.capas]);

  useEffect(() => {
    const m = mapa.current;
    if (!m || !props.enfoque) return;
    const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const destino = { center: [props.enfoque.lon, props.enfoque.lat] as [number, number], zoom: Math.max(m.getZoom(), 14.2), pitch: 60 };
    if (reducido) m.jumpTo(destino);
    else m.flyTo({ ...destino, duration: 1600, essential: true });
  }, [props.enfoque]);

  return <div ref={contenedor} className="mapa" role="region" aria-label="Mapa 3D del Valle de Aburrá" />;
}
