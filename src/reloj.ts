import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

/**
 * Reloj de la simulación. En vivo sigue la hora real; también se puede pausar,
 * mover a cualquier hora del día y acelerar para "repetir el día".
 */
export function useReloj() {
  const estado = useRef({ baseReal: Date.now(), baseSim: Date.now(), velocidad: 1, pausado: false });
  const [, setTick] = useState(0);
  const [info, setInfo] = useState({ velocidad: 1, pausado: false, enVivo: true });

  const ahora = useCallback(() => {
    const e = estado.current;
    if (e.pausado) return e.baseSim;
    return e.baseSim + (Date.now() - e.baseReal) * e.velocidad;
  }, []);

  const reanclar = useCallback(
    (cambios: Partial<{ baseSim: number; velocidad: number; pausado: boolean }>) => {
      const e = estado.current;
      const actual = ahora();
      Object.assign(e, { baseReal: Date.now(), baseSim: actual }, cambios);
      const enVivo = !e.pausado && e.velocidad === 1 && Math.abs(e.baseSim - Date.now()) < 5000;
      setInfo({ velocidad: e.velocidad, pausado: e.pausado, enVivo });
    },
    [ahora],
  );

  // Refresca la interfaz: 1 vez por segundo en vivo, más seguido si va acelerado.
  useEffect(() => {
    const cada = info.velocidad > 1 && !info.pausado ? 250 : 1000;
    const id = window.setInterval(() => setTick((t) => t + 1), cada);
    return () => window.clearInterval(id);
  }, [info.velocidad, info.pausado]);

  const acciones = useMemo(
    () => ({
      irA: (ms: number) => reanclar({ baseSim: ms }),
      cambiarVelocidad: (v: number) => reanclar({ velocidad: v, pausado: false }),
      alternar: () => reanclar({ pausado: !estado.current.pausado }),
      volverEnVivo: () => reanclar({ baseSim: Date.now(), velocidad: 1, pausado: false }),
    }),
    [reanclar],
  );

  return { ahora, ...info, ...acciones };
}
