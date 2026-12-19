// Respuestas que cambian con elecciones o nombramientos. USCIS exige decir el
// nombre de quien ocupe el cargo EL DÍA DE TU ENTREVISTA
// (ver uscis.gov/citizenship/testupdates).
//
// Cada cargo es una lista con fechas: la app elige sola el que corresponde a
// "hoy". Así un cambio ya conocido (p. ej. el gobernador nuevo de Florida en
// enero de 2027) aparece solo, sin actualizar. Lo imprevisto llega con
// "Buscar actualizaciones" (content/latest.json).
//
// Revisado: 18 dic 2026.

export interface Holder {
  name: string;
  /** otras formas aceptadas (apellido solo, sin inicial...) */
  alt?: string[];
  /** desde (AAAA-MM-DD, incluido) */
  from?: string;
  /** hasta (AAAA-MM-DD, excluido) */
  until?: string;
  /** aviso: dato aún por confirmar */
  verify?: string;
  verifyEn?: string;
}

export interface StateInfo {
  id: string;
  name: string;
  senators: Holder[];
  governor: Holder[];
  capital: string;
  /** capitales que la gente confunde (para elegir entre opciones) */
  wrongCapitals: string[];
}

export interface Officials {
  president: Holder[];
  vp: Holder[];
  speaker: Holder[];
  chief: Holder[];
  /** nombres de otros políticos, para las opciones incorrectas */
  decoys: string[];
}

export const OFFICIALS: Officials = {
  president: [{ name: 'Donald J. Trump', alt: ['Donald Trump', 'Trump'], from: '2025-01-20', until: '2029-01-20' }],
  vp: [{ name: 'JD Vance', alt: ['J.D. Vance', 'James David Vance', 'Vance'], from: '2025-01-20', until: '2029-01-20' }],
  speaker: [
    { name: 'Mike Johnson', alt: ['Michael Johnson', 'Johnson'], from: '2023-10-25', until: '2027-01-03' },
    {
      name: 'Hakeem Jeffries',
      alt: ['Jeffries'],
      from: '2027-01-03',
      verify: 'Los demócratas ganaron la Cámara en nov. 2026; la elección formal del Speaker es el 3 ene 2027. Confírmalo en uscis.gov/citizenship/testupdates.',
      verifyEn: 'Democrats won the House in Nov 2026; the Speaker vote is Jan 3, 2027. Confirm at uscis.gov/citizenship/testupdates.',
    },
  ],
  chief: [{ name: 'John Roberts', alt: ['John G. Roberts, Jr.', 'John G. Roberts', 'Roberts'] }],
  decoys: ['Joe Biden', 'Kamala Harris', 'Nancy Pelosi', 'Barack Obama', 'Marco Rubio', 'Clarence Thomas', 'Chuck Schumer', 'Mitch McConnell', 'Gavin Newsom', 'Kevin McCarthy'],
};

export const STATES: Record<string, StateInfo> = {
  FL: {
    id: 'FL',
    name: 'Florida',
    senators: [
      { name: 'Rick Scott', alt: ['Richard Scott', 'Scott'] },
      { name: 'Ashley Moody', alt: ['Ashley B. Moody', 'Moody'] },
    ],
    governor: [
      { name: 'Ron DeSantis', alt: ['Ronald DeSantis', 'DeSantis'], until: '2027-01-05' },
      { name: 'Byron Donalds', alt: ['Donalds'], from: '2027-01-05' },
    ],
    capital: 'Tallahassee',
    wrongCapitals: ['Miami', 'Orlando', 'Tampa', 'Jacksonville'],
  },
};

/** Fecha local AAAA-MM-DD. */
export function today(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Quién ocupa el cargo en la fecha dada. */
export function currentHolders(list: Holder[], on = today()): Holder[] {
  return list.filter((h) => (!h.from || h.from <= on) && (!h.until || on < h.until));
}
