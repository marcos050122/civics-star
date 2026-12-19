// Dibujos de los stickers que no pueden ser emoji, hechos en SVG por código (cero
// descargas, se ven igual en cualquier tableta). Las banderas van aquí porque
// Windows no dibuja las banderas emoji (muestra "MX") y en la tableta dependen
// de la versión de Android.
//
// Sin dependencias de Phaser: ui/StickerView.ts los convierte en texturas.

export const FLAG_W = 300;
export const FLAG_H = 200;
const OBJ = 220;

// ---------------- Ayudas ----------------

const n1 = (n: number) => Number(n.toFixed(2));

/** Polígono regular o estrella centrada en (cx, cy). */
function starPath(cx: number, cy: number, r: number, points = 5, inner = 0.382, rotDeg = 0): string {
  const pts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / points + (rotDeg * Math.PI) / 180;
    const rr = i % 2 === 0 ? r : r * inner;
    pts.push(`${n1(cx + Math.cos(a) * rr)},${n1(cy + Math.sin(a) * rr)}`);
  }
  return pts.join(' ');
}
const star = (cx: number, cy: number, r: number, fill: string, points = 5, inner = 0.382, rot = 0) =>
  `<polygon points="${starPath(cx, cy, r, points, inner, rot)}" fill="${fill}"/>`;

function polyPoints(sides: number, r: number, rotDeg = 0, cx = OBJ / 2, cy = OBJ / 2): string {
  return Array.from({ length: sides }, (_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / sides + (rotDeg * Math.PI) / 180;
    return `${n1(cx + Math.cos(a) * r)},${n1(cy + Math.sin(a) * r)}`;
  }).join(' ');
}

const rect = (x: number, y: number, w: number, h: number, fill: string) =>
  `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" fill="${fill}"/>`;
const circle = (x: number, y: number, r: number, fill: string, extra = '') =>
  `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" fill="${fill}" ${extra}/>`;

/** Franjas horizontales con pesos (p. ej. Colombia: 2-1-1). */
function hBands(colors: string[], weights = colors.map(() => 1)): string {
  const total = weights.reduce((a, b) => a + b, 0);
  let y = 0;
  return colors
    .map((c, i) => {
      const h = (weights[i] / total) * FLAG_H;
      const r = rect(0, y, FLAG_W, h + 0.5, c);
      y += h;
      return r;
    })
    .join('');
}
function vBands(colors: string[], weights = colors.map(() => 1)): string {
  const total = weights.reduce((a, b) => a + b, 0);
  let x = 0;
  return colors
    .map((c, i) => {
      const w = (weights[i] / total) * FLAG_W;
      const r = rect(x, 0, w + 0.5, FLAG_H, c);
      x += w;
      return r;
    })
    .join('');
}

const svg = (w: number, h: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
/** Todas llevan un borde suave: las que tienen blanco se perderían sobre la tarjeta blanca. */
const flag = (body: string) =>
  svg(
    FLAG_W,
    FLAG_H,
    body +
      `<rect x="1.5" y="1.5" width="${FLAG_W - 3}" height="${FLAG_H - 3}" fill="none" stroke="#000" stroke-opacity="0.28" stroke-width="3"/>`,
  );
const obj = (body: string) => svg(OBJ, OBJ, body);

// ---------------- Banderas ----------------

/** Bandera británica dibujada en un recuadro de w x h. */
function unionJack(w: number, h: number, id: string): string {
  const t = h / 100;
  return (
    `<clipPath id="${id}"><rect width="${w}" height="${h}"/></clipPath><g clip-path="url(#${id})">` +
    rect(0, 0, w, h, '#012169') +
    `<path d="M0 0L${w} ${h}M${w} 0L0 ${h}" stroke="#fff" stroke-width="${20 * t}"/>` +
    `<path d="M0 0L${w} ${h}M${w} 0L0 ${h}" stroke="#C8102E" stroke-width="${8 * t}"/>` +
    `<path d="M${w / 2} 0V${h}M0 ${h / 2}H${w}" stroke="#fff" stroke-width="${33 * t}"/>` +
    `<path d="M${w / 2} 0V${h}M0 ${h / 2}H${w}" stroke="#C8102E" stroke-width="${20 * t}"/></g>`
  );
}

function usa(): string {
  const stripe = FLAG_H / 13;
  let s = rect(0, 0, FLAG_W, FLAG_H, '#fff');
  for (let i = 0; i < 13; i += 2) s += rect(0, i * stripe, FLAG_W, stripe, '#B31942');
  const cw = 124;
  const ch = stripe * 7;
  s += rect(0, 0, cw, ch, '#0A3161');
  // 50 estrellas: 9 filas alternando 6 y 5
  for (let r = 0; r < 9; r++) {
    const cols = r % 2 === 0 ? 6 : 5;
    for (let c = 0; c < cols; c++) {
      s += star((cw / 12) * (2 * c + (r % 2 === 0 ? 1 : 2)), (ch / 10) * (r + 1), 5.6, '#fff');
    }
  }
  return flag(s);
}

function mexico(): string {
  // escudo simplificado: águila con la serpiente sobre el nopal
  const eagle =
    `<path d="M122 118a30 30 0 0 0 56 0" fill="none" stroke="#2e7d32" stroke-width="7" stroke-linecap="round"/>` +
    `<path d="M138 128q12 8 24 0l-2 9h-20z" fill="#4fa7c9"/>` +
    `<path d="M150 126v-12M150 120q-12 0-12-9M150 120q12 0 12-9" stroke="#3f9b46" stroke-width="6" fill="none" stroke-linecap="round"/>` +
    `<path d="M131 78q-11 18 2 30l10 4 14-1q12-6 11-18l-9-13 4-9-9-4-9 5-4 10z" fill="#8a5a2b"/>` +
    `<path d="M131 78q-11 18 2 30l10-3-4-24z" fill="#6b4220"/>` +
    `<path d="M163 71l9 4-9 4z" fill="#f2b632"/>` +
    `<circle cx="157" cy="73" r="1.8" fill="#222"/>` +
    `<path d="M171 77q9 6 2 13t2 13" fill="none" stroke="#4caf50" stroke-width="4" stroke-linecap="round"/>`;
  return flag(vBands(['#006341', '#fff', '#C8102E']) + eagle);
}

function venezuela(): string {
  let s = hBands(['#FFCC00', '#00247D', '#CF142B']);
  for (let i = 0; i < 8; i++) {
    const a = Math.PI + ((i + 0.5) * Math.PI) / 8;
    s += star(150 + Math.cos(a) * 46, 124 + Math.sin(a) * 42, 8, '#fff');
  }
  return flag(s);
}

function sunOfMay(cx: number, cy: number, r: number): string {
  return (
    star(cx, cy, r, '#F6B40E', 16, 0.62) +
    circle(cx, cy, r * 0.5, '#F6B40E', 'stroke="#85340A" stroke-width="1.5"') +
    circle(cx - r * 0.17, cy - r * 0.08, r * 0.055, '#85340A') +
    circle(cx + r * 0.17, cy - r * 0.08, r * 0.055, '#85340A') +
    `<path d="M${cx - r * 0.18} ${cy + r * 0.16}q${r * 0.18} ${r * 0.14} ${r * 0.36} 0" stroke="#85340A" stroke-width="1.5" fill="none"/>`
  );
}

function brasil(): string {
  return flag(
    rect(0, 0, 300, 200, '#009739') +
      `<polygon points="150,18 278,100 150,182 22,100" fill="#FEDD00"/>` +
      circle(150, 100, 48, '#012169') +
      `<clipPath id="br"><circle cx="150" cy="100" r="48"/></clipPath>` +
      `<path d="M96 92q58-16 110 30" stroke="#fff" stroke-width="10" fill="none" clip-path="url(#br)"/>` +
      [[122, 108], [134, 122], [150, 116], [164, 130], [150, 134], [176, 120], [140, 138], [158, 78]]
        .map(([x, y]) => star(x, y, 3.6, '#fff'))
        .join(''),
  );
}

function canada(): string {
  const leaf =
    'M150 34l-10 19c-1.200 2-3 1.800-5 .8l-7.500-3.900 5.600 29.600c1.200 5.400-2.600 5.400-4.400 3.100l-13-14.600-2.100 7.400c-.3 1-1.300 2-3 1.800l-16.500-3.500 4.300 15.800c1 3.500 1.700 5-1 5.900l-5.900 2.800 28.400 23c1.100.9 1.700 2.500 1.300 3.900l-2.500 8.200c9.800-1.100 18.500-2.800 28.300-3.800.9-.1 2.300 1.300 2.300 2.300l-1.300 30h4.800l-.8-30c0-1 1.300-2.400 2.200-2.300 9.800 1 18.500 2.700 28.300 3.800l-2.500-8.200c-.4-1.400.2-3 1.300-3.900l28.400-23-5.900-2.800c-2.700-.9-2-2.400-1-5.900l4.300-15.800-16.500 3.500c-1.700.2-2.700-.8-3-1.800l-2.100-7.400-13 14.600c-1.800 2.300-5.600 2.300-4.400-3.100l5.600-29.600-7.500 3.900c-2 1-3.800 1.200-5-.8z';
  return flag(vBands(['#D80621', '#fff', '#D80621'], [1, 2, 1]) + `<path d="${leaf}" fill="#D80621"/>`);
}

function dominicana(): string {
  return flag(
    rect(0, 0, 300, 200, '#fff') +
      rect(0, 0, 130, 80, '#002D62') +
      rect(170, 0, 130, 80, '#CE1126') +
      rect(0, 120, 130, 80, '#CE1126') +
      rect(170, 120, 130, 80, '#002D62') +
      // escudo simplificado: laurel, palma y escudo con cruz
      `<path d="M139 88q-8 14 6 26M161 88q8 14-6 26" stroke="#2e7d32" stroke-width="4" fill="none" stroke-linecap="round"/>` +
      `<path d="M143 89h14v12q0 7-7 10-7-3-7-10z" fill="#002D62"/>` +
      `<path d="M150 89v22M143 98h14" stroke="#fff" stroke-width="3"/>` +
      `<path d="M141 84q9-5 18 0" stroke="#002D62" stroke-width="3.500" fill="none"/>` +
      `<path d="M142 117q8 4 16 0" stroke="#CE1126" stroke-width="3.500" fill="none"/>`,
  );
}

function espana(): string {
  return flag(
    hBands(['#AA151B', '#F1BF00', '#AA151B'], [1, 2, 1]) +
      // escudo simplificado: columnas, corona y cuarteles
      rect(68, 80, 6, 44, '#e8e8e8') + rect(118, 80, 6, 44, '#e8e8e8') +
      rect(66, 76, 10, 5, '#AA151B') + rect(116, 76, 10, 5, '#AA151B') +
      rect(66, 123, 10, 5, '#3a76b8') + rect(116, 123, 10, 5, '#3a76b8') +
      `<clipPath id="es"><path d="M79 82h34v26q0 14-17 20-17-6-17-20z"/></clipPath><g clip-path="url(#es)">` +
      rect(79, 82, 17, 22, '#AA151B') + rect(96, 82, 17, 22, '#f5f5f5') +
      rect(79, 104, 17, 26, '#F1BF00') + rect(96, 104, 17, 26, '#AA151B') +
      `<path d="M83 104v26M88 104v26M93 104v26" stroke="#AA151B" stroke-width="2.200"/>` +
      rect(83, 88, 9, 10, '#F1BF00') + circle(104, 93, 5, '#8e3a8e') + circle(104, 114, 5, 'none', 'stroke="#F1BF00" stroke-width="2"') +
      `</g><path d="M79 82h34v26q0 14-17 20-17-6-17-20z" fill="none" stroke="#7a4a00" stroke-width="1.500"/>` +
      `<path d="M81 80l-3-12 9 5 9-8 9 8 9-5-3 12z" fill="#F1BF00" stroke="#AA151B" stroke-width="2"/>`,
  );
}

function corea(): string {
  // Taegukgi: las barras son trigramas (línea entera o partida)
  const bar = (x: number, y: number, rot: number, lines: boolean[]) =>
    `<g transform="translate(${x} ${y}) rotate(${rot})">` +
    lines
      .map((full, i) => {
        const yy = -15 + i * 12;
        return full ? rect(-25, yy, 50, 8, '#000') : rect(-25, yy, 23, 8, '#000') + rect(2, yy, 23, 8, '#000');
      })
      .join('') +
    `</g>`;
  const deg = 33.69;
  return flag(
    rect(0, 0, 300, 200, '#fff') +
      `<g transform="translate(150 100) rotate(${deg})">` +
      `<circle r="50" fill="#0047A0"/>` +
      `<path d="M-50 0A50 50 0 0 1 50 0A25 25 0 0 0 0 0A25 25 0 0 1 -50 0z" fill="#CD2E3A"/></g>` +
      bar(67, 45, deg - 90, [true, true, true]) +
      bar(233, 155, deg - 90, [false, false, false]) +
      bar(233, 45, 90 - deg, [false, true, false]) +
      bar(67, 155, 90 - deg, [true, false, true]),
  );
}

function india(): string {
  let spokes = '';
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    spokes += `M150 100L${n1(150 + Math.cos(a) * 26)} ${n1(100 + Math.sin(a) * 26)}`;
  }
  return flag(
    hBands(['#FF9933', '#fff', '#138808']) +
      circle(150, 100, 27, 'none', 'stroke="#000080" stroke-width="4"') +
      `<path d="${spokes}" stroke="#000080" stroke-width="1.500"/>` +
      circle(150, 100, 5, '#000080'),
  );
}

function egipto(): string {
  // águila de Saladino simplificada
  const half =
    `<path d="M150 80q-8-10-22-8-8 22 0 46l8-4 2 10 8-8 4 6z" fill="#C09300"/>` +
    `<path d="M128 72q-8 22 0 46M134 73q-6 20 1 42" stroke="#8a6a00" stroke-width="1.500" fill="none"/>`;
  return flag(
    hBands(['#CE1126', '#fff', '#000']) +
      half +
      `<g transform="translate(300 0) scale(-1 1)">${half}</g>` +
      `<path d="M143 82h14v20q0 7-7 11-7-4-7-11z" fill="#fff" stroke="#8a6a00" stroke-width="1.500"/>` +
      rect(143.5, 83, 4.5, 20, '#CE1126') + rect(152, 83, 4.5, 20, '#000') +
      circle(150, 75, 6, '#C09300') + `<path d="M144 74l-6 2 6 2z" fill="#8a6a00"/>` +
      `<path d="M134 124h32v5h-32z" fill="#C09300"/>`,
  );
}

function australia(): string {
  const s7 = (x: number, y: number, r: number) => star(x, y, r, '#fff', 7, 0.45);
  return flag(
    rect(0, 0, 300, 200, '#012169') +
      unionJack(150, 100, 'au') +
      s7(75, 150, 24) + s7(225, 33, 12) + s7(225, 167, 12) + s7(188, 90, 12) + s7(258, 74, 12) +
      star(240, 110, 7, '#fff'),
  );
}

const FLAGS: Record<string, () => string> = {
  // América
  mexico,
  eeuu: usa,
  cuba: () =>
    flag(hBands(['#002A8F', '#fff', '#002A8F', '#fff', '#002A8F']) + `<polygon points="0,0 173,100 0,200" fill="#CB1515"/>` + star(57, 100, 32, '#fff')),
  puertorico: () =>
    flag(hBands(['#E00A1C', '#fff', '#E00A1C', '#fff', '#E00A1C']) + `<polygon points="0,0 173,100 0,200" fill="#0050F0"/>` + star(57, 100, 34, '#fff')),
  colombia: () => flag(hBands(['#FCD116', '#003893', '#CE1126'], [2, 1, 1])),
  venezuela,
  argentina: () => flag(hBands(['#6CACE4', '#fff', '#6CACE4']) + sunOfMay(150, 100, 29)),
  brasil,
  canada,
  chile: () => flag(hBands(['#fff', '#D52B1E']) + rect(0, 0, 100, 100, '#0039A6') + star(50, 50, 27, '#fff')),
  peru: () => flag(vBands(['#D91023', '#fff', '#D91023'])),
  dominicana,
  // Mundo
  espana,
  francia: () => flag(vBands(['#0055A4', '#fff', '#EF4135'])),
  italia: () => flag(vBands(['#009246', '#fff', '#CE2B37'])),
  alemania: () => flag(hBands(['#000', '#DD0000', '#FFCC00'])),
  reinounido: () => flag(unionJack(300, 200, 'uk')),
  japon: () => flag(rect(0, 0, 300, 200, '#fff') + circle(150, 100, 60, '#BC002D')),
  china: () =>
    flag(
      rect(0, 0, 300, 200, '#EE1C25') +
        star(50, 50, 30, '#FFFF00') +
        star(100, 20, 10, '#FFFF00', 5, 0.382, 20) +
        star(120, 40, 10, '#FFFF00', 5, 0.382, 45) +
        star(120, 70, 10, '#FFFF00') +
        star(100, 90, 10, '#FFFF00', 5, 0.382, 20),
    ),
  corea,
  india,
  egipto,
  suiza: () => flag(rect(0, 0, 300, 200, '#DA291C') + rect(131, 43, 38, 114, '#fff') + rect(93, 81, 114, 38, '#fff')),
  australia,
};

// ---------------- Espacio ----------------

/** Esfera con bandas recortadas + luz arriba a la izquierda y sombra abajo a la derecha. */
function planet(id: string, base: string, details: string, r = 82, extraBack = '', extraFront = ''): string {
  return obj(
    `<defs><radialGradient id="${id}g" cx="0.32" cy="0.28" r="0.85"><stop offset="0" stop-color="#fff" stop-opacity="0.55"/>` +
      `<stop offset="0.4" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.5"/></radialGradient>` +
      `<clipPath id="${id}c"><circle cx="110" cy="110" r="${r}"/></clipPath></defs>` +
      extraBack +
      circle(110, 110, r, base) +
      `<g clip-path="url(#${id}c)">${details}</g>` +
      circle(110, 110, r, `url(#${id}g)`) +
      extraFront,
  );
}
const craters = (list: [number, number, number][], fill: string) =>
  list.map(([x, y, r]) => circle(x, y, r, fill) + circle(x + r * 0.15, y + r * 0.18, r * 0.75, 'rgba(0,0,0,0.12)')).join('');

const SPACE: Record<string, () => string> = {
  sol: () =>
    obj(
      star(110, 110, 106, '#FFB300', 14, 0.74) +
        `<defs><radialGradient id="sol"><stop offset="0" stop-color="#FFF59D"/><stop offset="0.7" stop-color="#FFD740"/><stop offset="1" stop-color="#FF9800"/></radialGradient></defs>` +
        circle(110, 110, 72, 'url(#sol)') +
        circle(88, 102, 8, '#7a3d00') + circle(132, 102, 8, '#7a3d00') +
        `<path d="M86 126q24 22 48 0" stroke="#7a3d00" stroke-width="7" fill="none" stroke-linecap="round"/>`,
    ),
  mercurio: () => planet('mer', '#a59a90', craters([[80, 80, 15], [135, 70, 10], [120, 130, 20], [70, 135, 11], [160, 115, 12], [105, 165, 10]], '#8a7f76'), 68),
  venus: () =>
    planet('ven', '#e8b866', `<path d="M20 70q50-24 90 0t100-6M20 108q50 22 95 0t90 4M20 146q50-20 95 2t90-6" stroke="#f7dca0" stroke-width="15" fill="none"/><path d="M20 90q60 14 180 0M30 168q60-12 150 0" stroke="#c98f3c" stroke-width="7" fill="none"/>`, 80),
  tierra: () =>
    planet(
      'tie',
      '#2a7fd6',
      // América simplificada, África asomando, polos y nubes
      `<path d="M62 48q30-18 50-6l4 14-16 12 2 10-12 8 8 10-6 4-14-12-12-18-14-6z" fill="#4caf50"/>` +
        `<path d="M92 104q22-4 34 14l-6 22-14 18-4 22-10-18-2-22-8-18z" fill="#4caf50"/>` +
        `<path d="M162 64q26-4 40 14v46l-18 18-10-22-14-12-6-22z" fill="#5fb85a"/>` +
        `<path d="M60 34q50-16 100 0l-14 8q-36-8-72 0z" fill="#fff"/><path d="M66 186q44-14 88 0v20H66z" fill="#fff"/>` +
        `<path d="M40 96q22-10 40 0M128 88q20-8 34 2M54 150q20-8 36 0M134 160q18-8 34 0" stroke="#fff" stroke-opacity="0.75" stroke-width="8" stroke-linecap="round" fill="none"/>`,
      86,
    ),
  marte: () =>
    planet('mar', '#d1603d', `<path d="M30 96q40-16 80 4t90-10v22q-46 14-90 0t-80 6z" fill="#a8432a" fill-opacity="0.75"/>` + craters([[78, 70, 10], [140, 148, 15], [92, 152, 8], [150, 66, 7]], '#b44f30') + `<ellipse cx="110" cy="33" rx="34" ry="9" fill="#fff"/>`, 78),
  jupiter: () =>
    planet('jup', '#e3c9a0', rect(10, 48, 200, 16, '#c99b6a') + rect(10, 78, 200, 22, '#b87a4a') + rect(10, 112, 200, 10, '#f2e2c4') + rect(10, 126, 200, 20, '#c48a58') + rect(10, 160, 200, 14, '#cfa67a') + `<ellipse cx="142" cy="136" rx="25" ry="15" fill="#c8452e" stroke="#f2d9b8" stroke-width="4"/>`, 92),
  saturno: () => {
    const ring = (clip: string) =>
      `<g transform="rotate(-16 110 110)"><g clip-path="url(#${clip})"><ellipse cx="110" cy="110" rx="98" ry="27" fill="none" stroke="#d8bd86" stroke-width="13"/><ellipse cx="110" cy="110" rx="82" ry="20" fill="none" stroke="#a88b56" stroke-width="5"/></g></g>`;
    return planet(
      'sat',
      '#ecd18f',
      `<g transform="rotate(-16 110 110)">${rect(20, 76, 180, 12, '#d9b26a')}${rect(20, 100, 180, 14, '#cfa25a')}${rect(20, 130, 180, 12, '#dcb873')}</g>`,
      60,
      `<defs><clipPath id="satb"><rect x="-10" y="60" width="240" height="50"/></clipPath><clipPath id="satf"><rect x="-10" y="110" width="240" height="50"/></clipPath></defs>${ring('satb')}`,
      ring('satf'),
    );
  },
  urano: () =>
    planet('ura', '#8fdde3', `<path d="M76 20v180M144 20v180" stroke="#b9eff2" stroke-width="14"/>`, 74, '', `<ellipse cx="110" cy="110" rx="17" ry="100" fill="none" stroke="#dff8fa" stroke-width="4" stroke-dasharray="118 112" stroke-dashoffset="-92" transform="rotate(8 110 110)"/>`),
  neptuno: () =>
    planet('nep', '#3558d4', `<path d="M20 78q50-12 100 0t90-4M20 146q50 12 100 0t90 4" stroke="#5f86f0" stroke-width="12" fill="none"/><ellipse cx="88" cy="114" rx="22" ry="12" fill="#22389c"/><path d="M120 100q20-8 36 0M70 136q14-6 26 0" stroke="#fff" stroke-opacity="0.8" stroke-width="5" stroke-linecap="round" fill="none"/>`, 80),
  pluton: () =>
    planet('plu', '#c9a685', craters([[70, 80, 9], [150, 78, 8], [66, 132, 7]], '#a98562') + `<path d="M122 164c-44-26-52-44-44-60 8-14 30-14 40 2 10-16 34-18 42-2 8 18-4 38-38 60z" fill="#f6e7d2"/>`, 66),
  galaxia: () => {
    let s = `<defs><radialGradient id="gal"><stop offset="0" stop-color="#fff"/><stop offset="0.4" stop-color="#ffd6f5"/><stop offset="1" stop-color="#b388ff" stop-opacity="0"/></radialGradient></defs>`;
    s += circle(110, 110, 104, '#1d1650') + `<g transform="rotate(-24 110 110) translate(110 110) scale(1 0.62)">`;
    for (let arm = 0; arm < 4; arm++)
      for (let i = 0; i < 26; i++) {
        const t = i / 25;
        const a = (arm * Math.PI) / 2 + t * 3.6;
        const r = 14 + t * 78;
        const col = ['#b388ff', '#7fd6ff', '#ff9bd2', '#ffe9a8'][(i + arm) % 4];
        s += circle(Math.cos(a) * r, Math.sin(a) * r, 8.5 - t * 5.5, col, `fill-opacity="${n1(0.95 - t * 0.35)}"`);
      }
    s += circle(0, 0, 34, 'url(#gal)') + `</g>`;
    for (const [x, y] of [[40, 70], [66, 34], [160, 30], [186, 84], [176, 160], [60, 178], [120, 196], [30, 124]]) s += star(x, y, 4.5, '#fff', 4, 0.35);
    return obj(s);
  },
  fugaz: () =>
    obj(
      `<defs><linearGradient id="fug" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fd6ff" stop-opacity="0"/><stop offset="1" stop-color="#ffd94a"/></linearGradient></defs>` +
        `<path d="M208 8L96 92l34 36z" fill="url(#fug)"/><path d="M214 66l-84 48 12 20z" fill="url(#fug)"/><path d="M150 4L82 84l20 12z" fill="url(#fug)"/>` +
        `<polygon points="${starPath(82, 138, 72, 5, 0.5, -14)}" fill="#ffd94a" stroke="#ff9f1a" stroke-width="7" stroke-linejoin="round"/>` +
        circle(66, 132, 6.5, '#7a3d00') + circle(98, 127, 6.5, '#7a3d00') +
        `<path d="M70 149q14 11 26-5" stroke="#7a3d00" stroke-width="5.500" fill="none" stroke-linecap="round"/>`,
    ),
};

// ---------------- Figuras ----------------

const FLAT = 'stroke="#fff" stroke-width="9" stroke-linejoin="round"';
const poly = (sides: number, fill: string, rot = 0, r = 92) =>
  obj(`<polygon points="${polyPoints(sides, r, rot)}" fill="${fill}" ${FLAT}/>`);
const EDGE = 'stroke="#fff" stroke-width="5" stroke-linejoin="round"';

const SHAPES: Record<string, () => string> = {
  pentagono: () => poly(5, '#26b6a8'),
  hexagono: () => poly(6, '#ffb020'),
  octagono: () => poly(8, '#e8455d', 22.5),
  rombo: () => obj(`<polygon points="110,14 180,110 110,206 40,110" fill="#3d9be9" ${FLAT}/>`),
  trapecio: () => obj(`<polygon points="68,56 152,56 204,164 16,164" fill="#9b6bf0" ${FLAT}/>`),
  estrella: () => obj(`<polygon points="${starPath(110, 116, 98, 5, 0.45)}" fill="#ffd94a" ${FLAT}/>`),
  corazon: () =>
    obj(`<path d="M110 194C30 142 12 108 20 74c8-34 62-46 90-4 28-42 82-30 90 4 8 34-10 68-90 120z" fill="#ff5c8a" ${FLAT}/>`),
  cubo: () =>
    obj(
      `<polygon points="110,18 192,62 110,106 28,62" fill="#8fe3a0" ${EDGE}/>` +
        `<polygon points="28,62 110,106 110,202 28,156" fill="#2bb673" ${EDGE}/>` +
        `<polygon points="192,62 110,106 110,202 192,156" fill="#1b8a55" ${EDGE}/>`,
    ),
  esfera: () =>
    obj(
      `<defs><radialGradient id="esf" cx="0.34" cy="0.3" r="0.8"><stop offset="0" stop-color="#ffd0dc"/><stop offset="0.35" stop-color="#ff6b8f"/><stop offset="1" stop-color="#a81f4a"/></radialGradient></defs>` +
        circle(110, 110, 90, 'url(#esf)', 'stroke="#fff" stroke-width="5"') +
        `<ellipse cx="110" cy="110" rx="90" ry="26" fill="none" stroke="#fff" stroke-opacity="0.5" stroke-width="3" stroke-dasharray="7 7"/>`,
    ),
  cono: () =>
    obj(
      `<defs><linearGradient id="con"><stop offset="0" stop-color="#ffc98a"/><stop offset="0.5" stop-color="#ff9f1a"/><stop offset="1" stop-color="#b8620a"/></linearGradient></defs>` +
        `<path d="M110 14L30 170a80 26 0 0 0 160 0z" fill="url(#con)" ${EDGE}/>` +
        `<path d="M30 170a80 26 0 0 1 160 0" fill="none" stroke="#fff" stroke-opacity="0.6" stroke-width="3" stroke-dasharray="7 7"/>`,
    ),
  cilindro: () =>
    obj(
      `<defs><linearGradient id="cil"><stop offset="0" stop-color="#a8d8ff"/><stop offset="0.5" stop-color="#3d9be9"/><stop offset="1" stop-color="#1b5c99"/></linearGradient></defs>` +
        `<path d="M42 46v128a68 24 0 0 0 136 0V46z" fill="url(#cil)" ${EDGE}/>` +
        `<ellipse cx="110" cy="46" rx="68" ry="24" fill="#c9e7ff" ${EDGE}/>`,
    ),
  piramide: () =>
    obj(
      `<polygon points="110,18 20,158 92,200" fill="#f2c14e" ${EDGE}/>` +
        `<polygon points="110,18 92,200 200,158" fill="#c98a1f" ${EDGE}/>`,
    ),
};

// ---------------- Índice ----------------

export interface StickerArt {
  svg: string;
  w: number;
  h: number;
}

/** art: "bandera-mexico" | "espacio-marte" | "figura-cubo" */
export function stickerArt(art: string): StickerArt {
  const [kind, name] = art.split('-');
  const table = kind === 'bandera' ? FLAGS : kind === 'espacio' ? SPACE : SHAPES;
  const draw = table[name];
  if (!draw) throw new Error(`Sticker sin dibujo: ${art}`);
  return kind === 'bandera' ? { svg: draw(), w: FLAG_W, h: FLAG_H } : { svg: draw(), w: OBJ, h: OBJ };
}
