import { useState, type FormEvent, type ReactNode } from 'react';
import type { AireModelo, Clima, DatosAire, DatosMetro, EstacionAire } from '../tipos';
import type { Capas } from '../mapa/Mapa';
import type { Simulacion } from '../sim/simulacion';
import { COLOR_LINEA } from '../mapa/estilo';
import { ESCALA, categoria } from '../aire/ica';
import { describirTiempo } from '../datos/api';
import { demanda, enBogota, medianocheBogota, tipoDia, ventanaServicio } from '../sim/horario';
import { distancia } from '../sim/geo';
import { formatoFecha, formatoHora, formatoMinutos, normalizar } from './formato';
import * as I from './iconos';

export function Insignia({ id, chica }: { id: string; chica?: boolean }) {
  return (
    <span className={chica ? 'insignia chica' : 'insignia'} style={{ background: COLOR_LINEA[id] }} aria-label={`Línea ${id}`}>
      {id}
    </span>
  );
}

export function Tarjeta({ titulo, icono, children, extra }: { titulo: string; icono?: ReactNode; children: ReactNode; extra?: ReactNode }) {
  return (
    <section className="tarjeta">
      <header className="tarjeta-cabeza">
        <h2>
          {icono}
          {titulo}
        </h2>
        {extra}
      </header>
      {children}
    </section>
  );
}

/* ---------- Barra superior ---------- */

interface BarraProps {
  ms: number;
  enVivo: boolean;
  velocidad: number;
  pausado: boolean;
  nombres: string[];
  onBuscar: (nombre: string) => void;
}

export function BarraSuperior({ ms, enVivo, velocidad, pausado, nombres, onBuscar }: BarraProps) {
  const [texto, setTexto] = useState('');
  const [error, setError] = useState(false);
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const q = normalizar(texto);
    const hallado = nombres.find((n) => normalizar(n) === q) ?? nombres.find((n) => normalizar(n).includes(q));
    if (q && hallado) {
      onBuscar(hallado);
      setTexto('');
      setError(false);
    } else setError(true);
  };
  const estado = enVivo ? 'EN VIVO' : pausado ? 'EN PAUSA' : `REPITIENDO ${velocidad}×`;
  return (
    <header className="barra">
      <div className="marca">
        <I.Logo />
        <div>
          <strong>Pulso</strong>
          <span>Medellín · Valle de Aburrá</span>
        </div>
      </div>
      <span className={enVivo ? 'chip vivo' : 'chip'}>
        <span className="punto" aria-hidden="true" />
        {estado}
      </span>
      <form className="buscar" role="search" onSubmit={enviar}>
        <I.Buscar size={16} />
        <label htmlFor="buscar" className="oculto">
          Buscar estación
        </label>
        <input
          id="buscar"
          list="lista-estaciones"
          placeholder="Busca una estación del Metro"
          value={texto}
          aria-invalid={error}
          onChange={(e) => {
            setTexto(e.target.value);
            setError(false);
          }}
        />
        <datalist id="lista-estaciones">
          {nombres.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
      </form>
      <time className="hora" dateTime={new Date(ms).toISOString()}>
        <span>{formatoFecha(ms)}</span> {formatoHora(ms)}
      </time>
    </header>
  );
}

/* ---------- Capas ---------- */

const NOMBRES_CAPAS: [keyof Capas, string, string][] = [
  ['metro', 'Metro y tranvía', '#4f8dff'],
  ['cables', 'Metrocables', '#7ee081'],
  ['aire', 'Calidad del aire', '#ffd84d'],
  ['edificios', 'Edificios 3D', '#8f9bd0'],
  ['relieve', 'Montañas en relieve', '#5fa8a0'],
];

export function PanelCapas({ capas, onCambio }: { capas: Capas; onCambio: (c: Capas) => void }) {
  return (
    <Tarjeta titulo="Capas" icono={<I.Capas size={15} />}>
      <ul className="capas">
        {NOMBRES_CAPAS.map(([clave, nombre, color]) => (
          <li key={clave}>
            <label className="interruptor">
              <span className="muestra" style={{ background: color }} aria-hidden="true" />
              <span className="nombre">{nombre}</span>
              <input type="checkbox" role="switch" checked={capas[clave]} onChange={(e) => onCambio({ ...capas, [clave]: e.target.checked })} />
              <span className="pista" aria-hidden="true" />
            </label>
          </li>
        ))}
      </ul>
    </Tarjeta>
  );
}

/* ---------- Resumen ---------- */

export function resumen(ms: number, metro: DatosMetro | null, sim: Simulacion | null, aire: DatosAire | null, clima: Clima | null) {
  const partes: string[] = [];
  if (metro && sim) {
    const v = sim.vehiculos(ms);
    const trenes = v.filter((x) => x.tipo === 'metro').length;
    const tranvias = v.filter((x) => x.tipo === 'tranvia').length;
    if (trenes + tranvias === 0) partes.push('El Metro está cerrado a esta hora.');
    else {
      const pico = demanda(tipoDia(ms), enBogota(ms).minutos) > 0.8;
      partes.push(`Hay ${trenes} trenes y ${tranvias} tranvías andando${pico ? ', en hora pico' : ''}.`);
    }
  }
  if (aire) {
    const con = aire.estaciones.filter((e) => e.pm25 != null);
    if (con.length) {
      const peor = con.reduce((a, b) => (b.pm25! > a.pm25! ? b : a));
      const buenas = con.filter((e) => e.pm25! <= 37).length;
      partes.push(
        `El aire está bien en ${buenas} de ${con.length} estaciones; la más cargada es ${peor.nombre} (${peor.municipio}) con ${Math.round(peor.pm25!)} µg/m³.`,
      );
    }
  }
  if (clima) partes.push(`${describirTiempo(clima.codigo)} y ${Math.round(clima.temperatura)} °C.`);
  return partes.join(' ');
}

export function Resumen({ texto }: { texto: string }) {
  return (
    <Tarjeta titulo="Ahora en la ciudad">
      <p className="resumen" aria-live="polite">
        {texto || 'Cargando datos…'}
      </p>
    </Tarjeta>
  );
}

/* ---------- Aire ---------- */

export function PanelAire({ aire, error, onAire }: { aire: DatosAire | null; error: boolean; onAire: (codigo: number) => void }) {
  if (!aire)
    return (
      <Tarjeta titulo="Calidad del aire · PM2.5" icono={<I.Hoja size={15} />}>
        <p className="suave">{error ? 'No pudimos leer el SIATA en este momento.' : 'Cargando estaciones del SIATA…'}</p>
      </Tarjeta>
    );
  const con = aire.estaciones.filter((e) => e.pm25 != null).sort((a, b) => b.pm25! - a.pm25!);
  const valores = con.map((e) => e.pm25!).sort((a, b) => a - b);
  const mediana = valores.length ? valores[Math.floor(valores.length / 2)]! : null;
  const cat = categoria(mediana);
  return (
    <Tarjeta titulo="Calidad del aire · PM2.5" icono={<I.Hoja size={15} />} extra={<span className="fuente">SIATA</span>}>
      <div className="cifra">
        <b style={{ color: cat.color }}>{mediana == null ? '–' : Math.round(mediana)}</b>
        <span>
          µg/m³ mediana del valle
          <br />
          <strong style={{ color: cat.color }}>{cat.nombre}</strong>
        </span>
      </div>
      <div className="escala" aria-hidden="true">
        {ESCALA.map((c) => (
          <span key={c.nombre} style={{ background: c.color }} />
        ))}
      </div>
      <p className="consejo">{cat.consejo}</p>
      <ul className="lista">
        {con.slice(0, 6).map((e) => (
          <li key={e.codigo}>
            <button type="button" onClick={() => onAire(e.codigo)}>
              <span>
                {e.nombre}
                <small>{e.municipio}</small>
              </span>
              <b style={{ color: categoria(e.pm25).color }}>{Math.round(e.pm25!)}</b>
            </button>
          </li>
        ))}
      </ul>
      <p className="nota">Promedio de 24 h por estación · {con.length} de {aire.estaciones.length} con dato</p>
    </Tarjeta>
  );
}

/* ---------- Metro ---------- */

export function PanelMetro({ metro, sim, ms }: { metro: DatosMetro | null; sim: Simulacion | null; ms: number }) {
  if (!metro || !sim)
    return (
      <Tarjeta titulo="Metro" icono={<I.Tren size={15} />}>
        <p className="suave">Cargando líneas…</p>
      </Tarjeta>
    );
  const v = sim.vehiculos(ms);
  const dia = tipoDia(ms);
  return (
    <Tarjeta titulo="Metro" icono={<I.Tren size={15} />} extra={<span className="fuente">simulado</span>}>
      <ul className="lineas">
        {metro.lineas.map((l) => {
          const abierta = sim.enServicio(l, ms);
          const n = v.filter((x) => x.linea === l.id).length;
          const [abre] = ventanaServicio(l.id, dia);
          const detalle = !abierta
            ? `Abre ${formatoHora(medianocheBogota(ms) + abre * 60000)}`
            : l.tipo === 'cable'
              ? 'Cabinas en marcha'
              : `${n} ${l.tipo === 'tranvia' ? 'tranvías' : 'trenes'}`;
          return (
            <li key={l.id}>
              <Insignia id={l.id} />
              <span className="nombre">{l.nombre}</span>
              <span className={abierta ? 'estado si' : 'estado'}>{detalle}</span>
            </li>
          );
        })}
      </ul>
    </Tarjeta>
  );
}

/* ---------- Clima ---------- */

export function PanelClima({ clima, ms }: { clima: Clima | null; ms: number }) {
  if (!clima)
    return (
      <Tarjeta titulo="Clima" icono={<I.Nube size={15} />}>
        <p className="suave">Cargando el clima…</p>
      </Tarjeta>
    );
  const ahora = new Date(ms + -5 * 3600000).toISOString().slice(0, 13);
  const i = Math.max(0, clima.horas.findIndex((h) => h.slice(0, 13) === ahora));
  const proximas = clima.horas.slice(i, i + 6).map((h, k) => ({ h: h.slice(11, 13), p: clima.lluviaProb[i + k] ?? 0 }));
  const lluvia = Math.max(...proximas.map((x) => x.p ?? 0));
  return (
    <Tarjeta titulo="Clima" icono={<I.Nube size={15} />} extra={<span className="fuente">Open-Meteo</span>}>
      <div className="clima">
        <b>{Math.round(clima.temperatura)}°</b>
        <div>
          <strong>{describirTiempo(clima.codigo)}</strong>
          <span>Se siente como {Math.round(clima.sensacion)}°</span>
        </div>
      </div>
      <div className="datos-clima">
        <span>
          <I.Gota size={14} /> {clima.humedad} % humedad
        </span>
        <span>
          <I.Viento size={14} /> {Math.round(clima.viento)} km/h
        </span>
      </div>
      <div className="lluvia" aria-label={`Probabilidad de lluvia en las próximas horas: hasta ${lluvia} %`}>
        {proximas.map((x) => (
          <div key={x.h}>
            <span className="barra-lluvia" style={{ height: `${Math.max(4, x.p ?? 0)}%` }} />
            <small>{Number(x.h) % 12 || 12}</small>
          </div>
        ))}
      </div>
      <p className="nota">Lluvia en las próximas 6 horas · máx. {lluvia} %</p>
    </Tarjeta>
  );
}

/* ---------- Detalles ---------- */

export interface EstacionUnica {
  nombre: string;
  lineas: string[];
  lon: number;
  lat: number;
}

export function DetalleEstacion({
  estacion,
  metro,
  sim,
  ms,
  aire,
  onCerrar,
}: {
  estacion: EstacionUnica;
  metro: DatosMetro;
  sim: Simulacion;
  ms: number;
  aire: DatosAire | null;
  onCerrar: () => void;
}) {
  const cercana = aire?.estaciones
    .filter((e) => e.pm25 != null)
    .map((e) => ({ e, d: distancia([e.lon, e.lat], [estacion.lon, estacion.lat]) }))
    .sort((a, b) => a.d - b.d)[0];
  const dia = tipoDia(ms);
  const centro = ['San Antonio', 'Parque Berrío', 'Poblado', 'Industriales', 'Universidad', 'Acevedo', 'Alpujarra', 'Prado'];
  const factor = centro.includes(estacion.nombre) ? 1.08 : 0.86;
  const ocupacion = Math.min(98, Math.round(demanda(dia, enBogota(ms).minutos) * factor * 100));
  const algunaAbierta = estacion.lineas.some((id) => sim.enServicio(metro.lineas.find((l) => l.id === id)!, ms));

  return (
    <aside className="detalle" aria-label={`Estación ${estacion.nombre}`}>
      <header>
        <div>
          <h2>{estacion.nombre}</h2>
          <div className="insignias">
            {estacion.lineas.map((id) => (
              <Insignia key={id} id={id} chica />
            ))}
          </div>
        </div>
        <button type="button" className="cerrar" onClick={onCerrar} aria-label="Cerrar">
          <I.Cerrar size={18} />
        </button>
      </header>
      {estacion.lineas.map((id) => {
        const l = metro.lineas.find((x) => x.id === id)!;
        const i = l.estaciones.findIndex((e) => e.nombre === estacion.nombre);
        if (l.tipo === 'cable') {
          return (
            <div key={id} className="bloque">
              <h3>
                <Insignia id={id} chica /> Metrocable
              </h3>
              <p className="suave">{sim.enServicio(l, ms) ? 'Cabinas pasando cada pocos segundos.' : 'Fuera de servicio a esta hora.'}</p>
            </div>
          );
        }
        const llegadas = sim.llegadas(l, i, ms, 2);
        const porDestino = new Map<string, number[]>();
        llegadas.forEach((x) => porDestino.set(x.hacia, [...(porDestino.get(x.hacia) ?? []), x.min]));
        return (
          <div key={id} className="bloque">
            <h3>
              <Insignia id={id} chica /> Próximos {l.tipo === 'tranvia' ? 'tranvías' : 'trenes'}
            </h3>
            <ul className="llegadas">
              {[...porDestino.entries()].map(([hacia, mins]) => (
                <li key={hacia}>
                  <span>Hacia {hacia}</span>
                  <b>{formatoMinutos(mins[0]!)}</b>
                  {mins[1] != null && <small>luego {formatoMinutos(mins[1])}</small>}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      {algunaAbierta && (
        <div className="bloque">
          <h3>Ocupación estimada</h3>
          <div className="medidor" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={ocupacion} aria-label="Ocupación estimada">
            <span style={{ width: `${ocupacion}%`, background: ocupacion > 80 ? '#ff7a59' : ocupacion > 55 ? '#ffb547' : '#3ddc84' }} />
          </div>
          <p className="nota">{ocupacion} % según la demanda típica a esta hora</p>
        </div>
      )}
      {cercana && (
        <div className="bloque">
          <h3>Aire cerca</h3>
          <p className="aire-cerca">
            <b style={{ color: categoria(cercana.e.pm25).color }}>{Math.round(cercana.e.pm25!)}</b> µg/m³ ·{' '}
            {categoria(cercana.e.pm25).nombre}
            <small>
              {cercana.e.nombre}, a {(cercana.d / 1000).toFixed(1)} km
            </small>
          </p>
        </div>
      )}
    </aside>
  );
}

export function DetalleAire({ estacion, onCerrar }: { estacion: EstacionAire; onCerrar: () => void }) {
  const cat = categoria(estacion.pm25);
  return (
    <aside className="detalle" aria-label={`Estación de aire ${estacion.nombre}`}>
      <header>
        <div>
          <h2>{estacion.nombre}</h2>
          <p className="suave">
            {estacion.municipio} · estación SIATA {estacion.codigo}
          </p>
        </div>
        <button type="button" className="cerrar" onClick={onCerrar} aria-label="Cerrar">
          <I.Cerrar size={18} />
        </button>
      </header>
      <div className="cifra">
        <b style={{ color: cat.color }}>{estacion.pm25 == null ? '–' : Math.round(estacion.pm25)}</b>
        <span>
          µg/m³ promedio 24 h
          <br />
          <strong style={{ color: cat.color }}>{cat.nombre}</strong>
        </span>
      </div>
      {cat.consejo && <p className="consejo">{cat.consejo}</p>}
      <p className="nota">Medición hasta {estacion.hasta}</p>
    </aside>
  );
}

/* ---------- Línea de tiempo ---------- */

interface TiempoProps {
  ms: number;
  enVivo: boolean;
  pausado: boolean;
  velocidad: number;
  aireModelo: AireModelo | null;
  onIrA: (ms: number) => void;
  onVelocidad: (v: number) => void;
  onAlternar: () => void;
  onEnVivo: () => void;
}

const INICIO = 4 * 60;
const FIN = 24 * 60;

export function LineaTiempo({ ms, enVivo, pausado, velocidad, aireModelo, onIrA, onVelocidad, onAlternar, onEnVivo }: TiempoProps) {
  const base = medianocheBogota(ms);
  const min = Math.min(FIN, Math.max(INICIO, enBogota(ms).minutos));
  const pct = ((min - INICIO) / (FIN - INICIO)) * 100;
  const clave = enBogota(ms).clave;
  const serie =
    aireModelo?.horas
      .map((h, i) => ({ h, v: aireModelo.pm25[i] }))
      .filter((x) => x.h.startsWith(clave) && x.v != null)
      .map((x) => ({ m: Number(x.h.slice(11, 13)) * 60, v: x.v! }))
      .filter((x) => x.m >= INICIO) ?? [];
  const maximo = Math.max(40, ...serie.map((x) => x.v));
  const puntos = serie.map((x) => `${((x.m - INICIO) / (FIN - INICIO)) * 1000},${44 - (x.v / maximo) * 40}`).join(' ');

  return (
    <section className="tiempo" aria-label="Línea de tiempo">
      <button type="button" className="redondo" onClick={onAlternar} aria-label={pausado ? 'Reproducir' : 'Pausar'}>
        {pausado ? <I.Play size={18} /> : <I.Pausa size={18} />}
      </button>
      <div className="pista-tiempo">
        <div className="marcas" aria-hidden="true">
          {[6, 9, 12, 15, 18, 21].map((h) => (
            <span key={h} style={{ left: `${((h * 60 - INICIO) / (FIN - INICIO)) * 100}%` }}>
              {h === 12 ? '12 m.' : h < 12 ? `${h} a. m.` : `${h - 12} p. m.`}
            </span>
          ))}
        </div>
        <svg viewBox="0 0 1000 46" preserveAspectRatio="none" className="grafica" role="img" aria-label="PM2.5 estimado durante el día">
          {puntos && <polyline points={puntos} fill="none" stroke="#ffb547" strokeWidth="2" vectorEffect="non-scaling-stroke" />}
        </svg>
        <span className="cursor" style={{ left: `${pct}%` }} aria-hidden="true" />
        <input
          type="range"
          min={INICIO}
          max={FIN - 1}
          step={1}
          value={Math.round(min)}
          aria-label="Hora de la simulación"
          aria-valuetext={formatoHora(ms)}
          onChange={(e) => onIrA(base + Number(e.target.value) * 60000)}
        />
      </div>
      <div className="velocidades" role="group" aria-label="Velocidad">
        {[1, 60, 300].map((v) => (
          <button key={v} type="button" aria-pressed={!pausado && velocidad === v} onClick={() => onVelocidad(v)}>
            {v}×
          </button>
        ))}
        <button type="button" className={enVivo ? 'vivo activo' : 'vivo'} onClick={onEnVivo} aria-pressed={enVivo}>
          En vivo
        </button>
      </div>
      <p className="nota-tiempo">Línea naranja: PM2.5 del modelo Open-Meteo para hoy</p>
    </section>
  );
}
