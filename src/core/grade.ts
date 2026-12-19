// Corrige respuestas escritas en inglés con tolerancia: sin importar
// mayúsculas, acentos, artículos, partes opcionales "(...)", números en letra o
// en cifra, y errores de dedo pequeños. Ante la duda, la pantalla deja que el
// usuario diga "mi respuesta era correcta".

const UNITS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
};
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const ORDINALS: Record<string, string> = {
  first: '1', second: '2', third: '3', fourth: '4', fifth: '5', sixth: '6', seventh: '7', eighth: '8', ninth: '9', tenth: '10',
  sixteenth: '16', fourteenth: '14', fifteenth: '15', nineteenth: '19', '1st': '1', '2nd': '2', '3rd': '3', '4th': '4',
  '10th': '10', '14th': '14', '15th': '15', '16th': '16', '19th': '19', '22nd': '22', '34th': '34', twentysecond: '22',
};
const STOP = new Set(['the', 'a', 'an', 'of', 'to', 'and', 'in', 'for', 'is', 'it', 'they', 'their', 'that', 'be', 'by', 'on', 'from', 'are', 'there', 'because', 'can', 'was']);

/** "four hundred thirty five" → "435" (en una lista de palabras). */
function numbersToDigits(words: string[]): string[] {
  const out: string[] = [];
  let acc: number | null = null;
  const flush = () => {
    if (acc !== null) out.push(String(acc));
    acc = null;
  };
  for (const w of words) {
    if (w in UNITS) acc = (acc ?? 0) + UNITS[w];
    else if (w in TENS) acc = (acc ?? 0) + TENS[w];
    else if (w === 'hundred' && acc !== null) acc *= 100;
    else if (w === 'and' && acc !== null) continue;
    else {
      flush();
      out.push(ORDINALS[w] ?? w);
    }
  }
  flush();
  return out;
}

export function normalize(s: string): string {
  const base = s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’‘`´]/g, "'")
    .replace(/u\.s\.a?\.?/g, 'us')
    .replace(/d\.c\./g, 'dc')
    .replace(/'s\b/g, 's')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  return numbersToDigits(base.split(/\s+/).filter(Boolean)).join(' ');
}

/** Formas aceptables de una respuesta oficial: con y sin las partes entre paréntesis. */
export function variants(answer: string): string[] {
  const noBrackets = answer.replace(/\[[^\]]*\]/g, '');
  const forms = new Set<string>();
  const withParens = noBrackets.replace(/[()]/g, ' ');
  const withoutParens = noBrackets.replace(/\([^)]*\)/g, ' ');
  for (const f of [withParens, withoutParens]) {
    forms.add(normalize(f));
    for (const part of f.split('/')) if (f.includes('/')) forms.add(normalize(part));
  }
  // lo que va entre paréntesis también vale solo, si es un número: "Twenty-seven (27)" → "27"
  for (const m of noBrackets.matchAll(/\(([^)]*)\)/g)) if (/^\d+$/.test(m[1].trim())) forms.add(m[1].trim());
  forms.delete('');
  return [...forms];
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}

const similar = (a: string, b: string) => 1 - levenshtein(a, b) / Math.max(a.length, b.length, 1);

/** palabras genéricas que se pueden omitir ("executive" = "executive branch", "Christmas" = "Christmas Day") */
const SOFT = new Set(['branch', 'day', 'battle', 'surrender', 'encampment']);
/** relleno que se puede decir de más ("I think it's...") */
const FILLER = new Set(['i', 'think', 'its', 'called', 'yes', 'um', 'sir', 'maam', 'answer', 'would', 'say', 'believe', 'name', 'his', 'her', 'he', 'she', 'we', 'our', 'my', 'this']);
const keyTokens = (s: string) => s.split(' ').filter((t) => t && !STOP.has(t));

/** ¿El texto escrito equivale a esta respuesta oficial? */
export function matchesAnswer(input: string, answer: string): boolean {
  const inp = normalize(input);
  if (!inp) return false;
  const inTokens = keyTokens(inp);
  for (const v of variants(answer)) {
    if (inp === v) return true;
    if (v.length >= 4 && similar(inp, v) >= 0.82) return true;
    // la respuesta completa aparece dentro de lo escrito ("I think it is the Constitution")
    if (v.length >= 4 && ` ${inp} `.includes(` ${v} `)) return true;
    const all = keyTokens(v);
    const want = all.filter((w) => !SOFT.has(w)).length ? all.filter((w) => !SOFT.has(w)) : all;
    if (!want.length) continue;
    const same = (t: string, w: string) => t === w || (w.length > 4 && similar(t, w) >= 0.8);
    const hit = want.filter((w) => inTokens.some((t) => same(t, w))).length;
    // lo que sobra solo puede ser relleno: "legislative and executive" no vale por "executive"
    const extra = inTokens.filter((t) => !all.some((w) => same(t, w)) && !FILLER.has(t));
    if (hit / want.length >= 0.8 && extra.length === 0) return true;
  }
  return false;
}

/** Corta "A, B and C" en partes. */
export function splitParts(input: string): string[] {
  return input
    .split(/,|;|\n|\band\b|\by\b|&|\+/i)
    .map((s) => s.trim())
    .filter(Boolean);
}

export interface GradeResult {
  ok: boolean;
  /** índices de respuestas oficiales reconocidas */
  matched: number[];
}

/** Corrige una respuesta escrita que debe nombrar `need` respuestas distintas. */
export function grade(input: string, answers: string[], need = 1): GradeResult {
  const found = new Set<number>();
  const pieces = need > 1 ? splitParts(input) : [input];
  for (const piece of pieces) {
    const i = answers.findIndex((a, idx) => !found.has(idx) && matchesAnswer(piece, a));
    if (i >= 0) found.add(i);
  }
  // (si pide una sola, no se aceptan listas de intentos: el oficial tampoco las acepta)
  return { ok: found.size >= need, matched: [...found] };
}
