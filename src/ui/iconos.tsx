interface P {
  size?: number;
}

const base = (size = 18) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
});

export const Logo = ({ size = 30 }: P) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
    <rect width="32" height="32" rx="9" fill="#151c33" />
    <path d="M5 17h5l3-8 5 15 3-7h6" fill="none" stroke="#ffb547" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
export const Buscar = ({ size }: P) => (
  <svg {...base(size)}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-4-4" />
  </svg>
);
export const Play = ({ size }: P) => (
  <svg {...base(size)} fill="currentColor" stroke="none">
    <path d="M7 4.5v15l13-7.5z" />
  </svg>
);
export const Pausa = ({ size }: P) => (
  <svg {...base(size)} fill="currentColor" stroke="none">
    <rect x="6" y="4.5" width="4" height="15" rx="1" />
    <rect x="14" y="4.5" width="4" height="15" rx="1" />
  </svg>
);
export const Cerrar = ({ size }: P) => (
  <svg {...base(size)}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);
export const Capas = ({ size }: P) => (
  <svg {...base(size)}>
    <path d="M12 3l9 5-9 5-9-5z" />
    <path d="M3 13l9 5 9-5" />
  </svg>
);
export const Tren = ({ size }: P) => (
  <svg {...base(size)}>
    <rect x="5" y="3" width="14" height="14" rx="3" />
    <path d="M5 11h14M9 21l-2-3M15 21l2-3" />
    <circle cx="9" cy="14" r=".5" />
    <circle cx="15" cy="14" r=".5" />
  </svg>
);
export const Hoja = ({ size }: P) => (
  <svg {...base(size)}>
    <path d="M4 20c0-9 6-15 16-16-1 10-7 16-16 16Z" />
    <path d="M4 20 13 11" />
  </svg>
);
export const Nube = ({ size }: P) => (
  <svg {...base(size)}>
    <path d="M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 18Z" />
  </svg>
);
export const Gota = ({ size }: P) => (
  <svg {...base(size)}>
    <path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11Z" />
  </svg>
);
export const Viento = ({ size }: P) => (
  <svg {...base(size)}>
    <path d="M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h8" />
  </svg>
);
