import { answersFor } from '../core/content';
import { speak, speakWord, speakWords, stopSpeech, words } from '../core/speech';
import { answerForSpeech } from '../core/speechText';
import { Store } from '../core/store';
import { SECTIONS, type Question } from '../data/questions';
import { h, L, isEn, modal } from './dom';

/** Botón de bocina que lee un texto en inglés. */
export function speakBtn(text: string, label = '🔊'): HTMLButtonElement {
  return h('button', { class: 'icon-btn', 'aria-label': L('Escuchar en inglés', 'Listen'), onclick: () => void speak(text) }, label);
}

export function sectionChip(q: Question): HTMLElement {
  const s = SECTIONS.find((x) => x.id === q.sec)!;
  return h('span', { class: 'chip' }, `${s.icon} ${isEn() ? s.name : s.nameEs} · #${q.n}`, q.s65 ? h('span', { class: 'star65', title: '65/20' }, ' ★65/20') : null);
}

/** Pregunta en inglés con su traducción (que se puede mostrar/ocultar). */
export function questionBlock(q: Question, opts: { hideText?: boolean } = {}): HTMLElement {
  const showEs = Store.get().settings.showEs;
  const es = h('p', { class: `q-es${showEs ? '' : ' hide'}` }, q.qEs);
  const toggle = h('button', { class: 'link', onclick: () => { es.classList.toggle('hide'); } }, L('Ver/ocultar traducción', 'Show/hide Spanish'));
  const text = h('h2', { class: `q-en${opts.hideText ? ' blur' : ''}`, lang: 'en' }, q.q);
  const tools = h('span', { class: 'q-tools' },
    opts.hideText ? null : h('button', { class: 'icon-btn', 'aria-label': L('Practicar pronunciación', 'Practice pronunciation'), title: L('Pronunciación', 'Pronunciation'), onclick: () => pronunciation(q) }, '🐢'),
    speakBtn(q.q));
  return h('div', { class: 'q-block' }, h('div', { class: 'q-top' }, sectionChip(q), tools), text, es, isEn() ? null : toggle);
}

/** Lista de respuestas oficiales con traducción y bocina. */
export function answersList(q: Question, highlight: number[] = []): HTMLElement {
  const r = answersFor(q);
  const need = q.need ?? 1;
  const list = r.display ?? r.a;
  const head = need > 1 ? L(`Debes nombrar ${need}:`, `You must name ${need}:`) : list.length > 1 ? L('Cualquiera de estas vale:', 'Any of these is accepted:') : L('Respuesta:', 'Answer:');
  return h(
    'div',
    { class: 'answers' },
    h('p', { class: 'answers-head' }, head),
    h(
      'ul',
      null,
      list.map((a, i) =>
        h(
          'li',
          { class: !q.dyn && highlight.includes(i) ? 'hit' : '' },
          h('div', null, h('span', { lang: 'en', class: 'a-en' }, a), isEn() || q.dyn ? null : h('span', { class: 'a-es' }, r.aEs[i])),
          speakBtn(answerForSpeech(a), '🔈'),
        ),
      ),
    ),
    r.note ? h('p', { class: 'note' }, '⚠️ ', isEn() ? r.note.en : r.note.es) : null,
  );
}

/** Tarjeta completa para aprender una pregunta. */
export function studyCard(q: Question): HTMLElement {
  return h(
    'div',
    { class: 'card study' },
    questionBlock(q),
    answersList(q),
    h('button', { class: 'btn ghost', onclick: () => pronunciation(q) }, L('🐢 Practicar la pronunciación', '🐢 Practice pronunciation')),
    h('div', { class: 'why' }, h('strong', null, L('💡 Para entender', '💡 Why')), h('p', null, isEn() ? q.whyEn : q.why)),
  );
}

// ───────── Practicar pronunciación ─────────

/** Una frase en inglés con sus palabras para tocar y oír una por una. */
function sayLine(text: string, es?: string): HTMLElement {
  const list = words(text);
  const chips = list.map((w) => h('button', { class: 'word', lang: 'en', onclick: () => void speakWord(w) }, w));
  const mark = (i: number) => chips.forEach((c, j) => c.classList.toggle('on', j === i));
  return h('div', { class: 'say-line' },
    h('div', { class: 'words' }, chips),
    es && !isEn() ? h('p', { class: 'a-es' }, es) : null,
    h('div', { class: 'row say-btns' },
      h('button', { class: 'btn ghost small', onclick: () => void speak(text, 'en-US', 'a1') }, L('🐢 Despacio', '🐢 Slow')),
      h('button', { class: 'btn ghost small', onclick: () => void speakWords(list, mark) }, L('👆 Palabra por palabra', '👆 Word by word')),
      h('button', { class: 'btn ghost small', onclick: () => void speak(text, 'en-US', 'natural') }, L('🗣️ Normal', '🗣️ Normal')),
    ),
  );
}

/** Ventana para practicar cómo se dicen la pregunta y sus respuestas. */
export function pronunciation(q: Question): void {
  const r = answersFor(q);
  const list = (r.display ?? r.a).slice(0, 4);
  modal(
    h('div', { class: 'stack pron' },
      h('h2', null, L('🗣️ Practica la pronunciación', '🗣️ Practice pronunciation')),
      h('p', { class: 'muted small' }, L('1. Escucha despacio.  2. Repite en voz alta.  3. Toca una palabra para oírla sola.  4. Cuando te salga, prueba a velocidad normal.', '1. Listen slowly. 2. Repeat out loud. 3. Tap a word to hear it alone. 4. Then try normal speed.')),
      h('h3', null, L('Pregunta', 'Question')),
      sayLine(q.q, q.qEs),
      h('h3', null, list.length > 1 ? L('Respuestas', 'Answers') : L('Respuesta', 'Answer')),
      list.map((a, i) => sayLine(answerForSpeech(a), q.dyn ? undefined : r.aEs[i])),
    ),
    { wide: true, onClose: stopSpeech },
  );
}
