// Reglas de texto de la voz (sin dependencias): las usa la app al hablar y
// tools/voice-catalog.ts al generar los audios, para que coincidan.

// número escrito en letras seguido del mismo en cifras: "Two 2", "Four hundred thirty-five 435"
const NUM_THEN_DIGITS = /\b((?:[a-z]+-)?(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|[a-z]*teen|[a-z]*ty|hundred|thousand))\s+\d[\d,.]*\b/gi;

/** Texto de una respuesta para leerla: sin la cifra repetida y con lo opcional "(…)" seguido. */
export function answerForSpeech(a: string): string {
  return a.replace(/\s*\(\d[\d,.]*\)/g, '').replace(/[()]/g, '');
}

/** Limpia el texto para que la voz lo lea claro. */
export function cleanForSpeech(text: string): string {
  return text
    .replace(/[“”"*]/g, '')
    .replace(/\s*\(\d[\d,.]*\)/g, '') // "Twenty-seven (27)": el número escrito ya se dice
    .replace(NUM_THEN_DIGITS, '$1') // "Two 2 years" (sin paréntesis): tampoco repetir
    // paréntesis: "(the)" se lee seguido; uno largo, con una pausa
    .replace(/\(([^)]*)\)/g, (_m, inner: string) => (inner.trim().split(/\s+/).length <= 2 ? ` ${inner} ` : `, ${inner},`))
    .replace(/&/g, ' and ')
    .replace(/\bU\.S\.(?=\s|$|[,?])/g, 'U.S.')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.?!])/g, '$1')
    .replace(/,\s*,/g, ',')
    .replace(/^,\s*|,\s*$/g, '')
    .trim();
}

const BREAK_BEFORE = /^(of|and|or|but|in|on|at|to|for|from|with|that|who|which|what|when|where|because|during|before|after|under|by)$/i;

/** Parte la frase en trozos cortos (por signos de puntuación y antes de palabras como "of", "and", "in"…). */
export function phrases(text: string, maxWords: number): string[] {
  const out: string[] = [];
  for (const part of cleanForSpeech(text).split(/(?<=[,.?!;:])\s+/)) {
    const words = part.split(' ').filter(Boolean);
    if (words.length <= maxWords) {
      if (words.length) out.push(words.join(' '));
      continue;
    }
    let cur: string[] = [];
    for (const w of words) {
      if (cur.length >= 2 && (cur.length >= maxWords || BREAK_BEFORE.test(w))) {
        out.push(cur.join(' '));
        cur = [];
      }
      cur.push(w);
    }
    if (cur.length) {
      // no dejar una palabra suelta al final
      if (cur.length === 1 && out.length) out[out.length - 1] += ` ${cur[0]}`;
      else out.push(cur.join(' '));
    }
  }
  return out;
}

/** Palabras para leer una por una (sin signos). */
export function words(text: string): string[] {
  return cleanForSpeech(text)
    .split(/\s+/)
    .map((w) => {
      const t = w.replace(/[,?!;:]+$/, '');
      return /^([A-Za-z]\.)+$/.test(t) ? t : t.replace(/^[^\w']+|[^\w']+$/g, ''); // "U.S." se queda igual
    })
    .filter(Boolean);
}


/** Clave de un audio: el texto tal como se va a decir. */
export const voiceKey = (text: string) => cleanForSpeech(text);
/** Clave de una palabra suelta (sin mayúsculas). */
export const wordKey = (word: string) => `w:${word.toLowerCase()}`;
