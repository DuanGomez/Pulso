import { useEffect, useMemo, useState } from 'react';
import type { AireModelo, Clima, DatosAire, DatosMetro } from './tipos';
import { cargarAire, cargarAireModelo, cargarClima, cargarMetro } from './datos/api';
import { Simulacion } from './sim/simulacion';
import { Mapa, type Capas } from './mapa/Mapa';
import { useReloj } from './reloj';
import {
  BarraSuperior,
  DetalleAire,
  DetalleEstacion,
  LineaTiempo,
  PanelAire,
  PanelCapas,
  PanelClima,
  PanelMetro,
  Resumen,
  resumen,
  type EstacionUnica,
} from './ui/Paneles';
import * as I from './ui/iconos';

type Pestana = 'metro' | 'aire' | 'clima' | 'capas';

const PESTANAS: [Pestana, string, () => React.ReactNode][] = [
  ['metro', 'Metro', () => <I.Tren size={20} />],
  ['aire', 'Aire', () => <I.Hoja size={20} />],
  ['clima', 'Clima', () => <I.Nube size={20} />],
  ['capas', 'Capas', () => <I.Capas size={20} />],
];

export default function App() {
  const reloj = useReloj();
  const ms = reloj.ahora();

  const [metro, setMetro] = useState<DatosMetro | null>(null);
  const [aire, setAire] = useState<DatosAire | null>(null);
  const [errorAire, setErrorAire] = useState(false);
  const [clima, setClima] = useState<Clima | null>(null);
  const [aireModelo, setAireModelo] = useState<AireModelo | null>(null);
  const [capas, setCapas] = useState<Capas>({ metro: true, cables: true, aire: true, edificios: true, relieve: true });
  const [seleccion, setSeleccion] = useState<string | null>(null);
  const [seleccionAire, setSeleccionAire] = useState<number | null>(null);
  const [enfoque, setEnfoque] = useState<{ lon: number; lat: number; n: number } | null>(null);
  const [pestana, setPestana] = useState<Pestana | null>(null);

  useEffect(() => {
    cargarMetro().then(setMetro).catch(console.error);
    const leerAire = () =>
      cargarAire()
        .then((a) => {
          setAire(a);
          setErrorAire(false);
        })
        .catch(() => setErrorAire(true));
    const leerClima = () => {
      cargarClima().then(setClima).catch(console.error);
      cargarAireModelo().then(setAireModelo).catch(console.error);
    };
    leerAire();
    leerClima();
    const id = window.setInterval(() => {
      leerAire();
      leerClima();
    }, 15 * 60000);
    return () => window.clearInterval(id);
  }, []);

  const sim = useMemo(() => (metro ? new Simulacion(metro.lineas) : null), [metro]);

  const estaciones = useMemo<EstacionUnica[]>(() => {
    if (!metro) return [];
    const mapa = new Map<string, EstacionUnica>();
    for (const l of metro.lineas) {
      for (const e of l.estaciones) {
        const previa = mapa.get(e.nombre);
        if (previa) previa.lineas.push(l.id);
        else mapa.set(e.nombre, { nombre: e.nombre, lineas: [l.id], lon: e.lon, lat: e.lat });
      }
    }
    return [...mapa.values()];
  }, [metro]);

  const visibles = useMemo(
    () => estaciones.filter((e) => e.lineas.some((id) => (['K', 'J', 'L', 'H', 'M', 'P'].includes(id) ? capas.cables : capas.metro))),
    [estaciones, capas.metro, capas.cables],
  );

  const elegirEstacion = (nombre: string, volar = false) => {
    setSeleccion(nombre);
    setSeleccionAire(null);
    setPestana(null);
    const e = estaciones.find((x) => x.nombre === nombre);
    if (e && volar) setEnfoque({ lon: e.lon, lat: e.lat, n: Date.now() });
  };
  const elegirAire = (codigo: number, volar = false) => {
    setSeleccionAire(codigo);
    setSeleccion(null);
    setPestana(null);
    const e = aire?.estaciones.find((x) => x.codigo === codigo);
    if (e && volar) setEnfoque({ lon: e.lon, lat: e.lat, n: Date.now() });
  };

  const estacionSel = estaciones.find((e) => e.nombre === seleccion) ?? null;
  const aireSel = aire?.estaciones.find((e) => e.codigo === seleccionAire) ?? null;
  const texto = resumen(ms, metro, sim, aire, clima);

  const panelAire = <PanelAire aire={aire} error={errorAire} onAire={(c) => elegirAire(c, true)} />;
  const panelMetro = <PanelMetro metro={metro} sim={sim} ms={ms} />;
  const panelClima = <PanelClima clima={clima} ms={ms} />;
  const panelCapas = <PanelCapas capas={capas} onCambio={setCapas} />;

  return (
    <div className="app">
      <Mapa
        metro={metro}
        aire={aire}
        sim={sim}
        capas={capas}
        ahora={reloj.ahora}
        estaciones={visibles}
        seleccion={seleccion}
        enfoque={enfoque}
        onEstacion={(n) => elegirEstacion(n)}
        onAire={(c) => elegirAire(c)}
      />

      <BarraSuperior
        ms={ms}
        enVivo={reloj.enVivo}
        velocidad={reloj.velocidad}
        pausado={reloj.pausado}
        nombres={estaciones.map((e) => e.nombre).sort((a, b) => a.localeCompare(b, 'es'))}
        onBuscar={(n) => elegirEstacion(n, true)}
      />

      <div className="columna izquierda">
        {panelCapas}
        <Resumen texto={texto} />
        <p className="creditos">
          Datos: <a href="https://siata.gov.co">SIATA</a> · Alcaldía de Medellín (datos abiertos) ·{' '}
          <a href="https://open-meteo.com">Open-Meteo</a>. El Metro es una simulación con horarios reales, no la posición GPS de
          los trenes.
        </p>
      </div>

      <div className="columna derecha">
        {panelAire}
        {panelMetro}
        {panelClima}
      </div>

      {estacionSel && metro && sim && (
        <DetalleEstacion estacion={estacionSel} metro={metro} sim={sim} ms={ms} aire={aire} onCerrar={() => setSeleccion(null)} />
      )}
      {aireSel && <DetalleAire estacion={aireSel} onCerrar={() => setSeleccionAire(null)} />}

      {pestana && (
        <div className="hoja" role="dialog" aria-label={PESTANAS.find((p) => p[0] === pestana)![1]}>
          <button type="button" className="cerrar flotante" onClick={() => setPestana(null)} aria-label="Cerrar">
            <I.Cerrar size={18} />
          </button>
          {pestana === 'metro' && (
            <>
              <Resumen texto={texto} />
              {panelMetro}
            </>
          )}
          {pestana === 'aire' && panelAire}
          {pestana === 'clima' && panelClima}
          {pestana === 'capas' && panelCapas}
        </div>
      )}

      <LineaTiempo
        ms={ms}
        enVivo={reloj.enVivo}
        pausado={reloj.pausado}
        velocidad={reloj.velocidad}
        aireModelo={aireModelo}
        onIrA={reloj.irA}
        onVelocidad={reloj.cambiarVelocidad}
        onAlternar={reloj.alternar}
        onEnVivo={reloj.volverEnVivo}
      />

      <nav className="pestanas" aria-label="Paneles">
        {PESTANAS.map(([id, nombre, icono]) => (
          <button key={id} type="button" aria-pressed={pestana === id} onClick={() => setPestana(pestana === id ? null : id)}>
            {icono()}
            <span>{nombre}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
