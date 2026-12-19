// Genera public/content/latest.json: el archivo que la app descarga con
// "Buscar actualizaciones". Para publicar respuestas nuevas:
//   1. cambia src/data/officials.ts (o preguntas) y sube BUNDLED_VERSION en src/core/content.ts
//   2. npm run build  → y publica la carpeta dist/ (o solo dist/content/latest.json)
// Las apps instaladas lo recogen sin pasar por Play Store.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { QUESTIONS } from '../src/data/questions';
import { OFFICIALS, STATES } from '../src/data/officials';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = (await import('node:fs')).readFileSync(path.join(root, 'src/core/content.ts'), 'utf8');
const version = Number(src.match(/BUNDLED_VERSION = (\d+)/)?.[1]);
// la fecha es la del contenido (en content.ts), no la de hoy: así el archivo solo cambia cuando cambian las respuestas
const updated = src.match(/updated: '([\d-]+)'/)?.[1] ?? localDate();
if (!version) throw new Error('No encuentro BUNDLED_VERSION');
if (QUESTIONS.length !== 128) throw new Error(`Se esperaban 128 preguntas y hay ${QUESTIONS.length}`);

function localDate(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const notes = process.env.CONTENT_NOTES;
const content = {
  schema: 1,
  version,
  updated,
  officials: OFFICIALS,
  states: STATES,
  questions: QUESTIONS,
  ...(notes ? { notes: { es: notes, en: process.env.CONTENT_NOTES_EN ?? notes } } : {}),
};
const out = path.join(root, 'public/content/latest.json');
mkdirSync(path.dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(content));
console.log(`(contenido) v${version} → public/content/latest.json`);
