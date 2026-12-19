// Paso 1 de la voz natural: lista TODO lo que la app dice en inglés y escribe
// tools/out/voice-catalog.json para tools/tts/generate.py (paso 2).
//
//   npm run voice          (catálogo + generar audios)
//
// Cada frase lleva dos audios: normal y A1 (despacio, por frases cortas con
// pausas). Cada palabra y cada letra, uno lento (para "palabra por palabra" y
// "deletrear"). Lo que no esté aquí (p. ej. el nombre de tu representante) lo
// dice la voz del teléfono.

import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { QUESTIONS } from '../src/data/questions';
import { OFFICIALS, STATES, type Holder } from '../src/data/officials';
import { STICKERS_EN } from '../src/data/stickersEn';
import { LETTER_NAMES, VOICE_SAMPLES } from '../src/core/voiceShared';
import { answerForSpeech, cleanForSpeech, phrases, voiceKey, words, wordKey } from '../src/core/speechText';

const A1_MAX_WORDS = 5;
const hash = (s: string) => createHash('sha1').update(s).digest('hex').slice(0, 10);

interface Entry { key: string; file: string; kind: 'sentence' | 'word' | 'letter'; text: string; slow?: string[] }
const entries = new Map<string, Entry>();

function sentence(raw: string) {
  const text = cleanForSpeech(raw);
  if (!text) return;
  const key = voiceKey(raw);
  if (!entries.has(key)) entries.set(key, { key, file: hash(key), kind: 'sentence', text, slow: phrases(raw, A1_MAX_WORDS) });
  for (const w of words(raw)) word(w);
}
function word(w: string) {
  const key = wordKey(w);
  if (!entries.has(key)) entries.set(key, { key, file: hash(key), kind: 'word', text: w });
}

for (const q of QUESTIONS) {
  sentence(q.q);
  for (const a of q.a) { sentence(a); sentence(answerForSpeech(a)); }
}
const holders = (l: Holder[]) => l.flatMap((h) => [h.name, ...(h.alt ?? [])]);
const o = OFFICIALS;
for (const n of [...holders(o.president), ...holders(o.vp), ...holders(o.speaker), ...holders(o.chief)]) sentence(n);
for (const st of Object.values(STATES)) for (const n of [...holders(st.senators), ...holders(st.governor), st.capital]) sentence(n);
for (const e of Object.values(STICKERS_EN)) { sentence(e.word); sentence(e.line); word(e.word); }
for (const s of VOICE_SAMPLES) sentence(s);
for (const [letter, say] of Object.entries(LETTER_NAMES)) {
  const key = `l:${letter}`;
  entries.set(key, { key, file: hash(key), kind: 'letter', text: say });
}

const list = [...entries.values()];
mkdirSync('tools/out', { recursive: true });
writeFileSync('tools/out/voice-catalog.json', JSON.stringify(list, null, 1));
const n = (k: Entry['kind']) => list.filter((e) => e.kind === k).length;
console.log(`Catálogo: ${n('sentence')} frases, ${n('word')} palabras, ${n('letter')} letras → tools/out/voice-catalog.json`);
