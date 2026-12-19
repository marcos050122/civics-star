import { answersFor } from '../core/content';
import { speak } from '../core/speech';
import { Store } from '../core/store';
import { SECTIONS, type Question } from '../data/questions';
import { h, L, isEn } from './dom';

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
  return h('div', { class: 'q-block' }, h('div', { class: 'q-top' }, sectionChip(q), speakBtn(q.q)), text, es, isEn() ? null : toggle);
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
          speakBtn(a.replace(/[()]/g, ''), '🔈'),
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
    h('div', { class: 'why' }, h('strong', null, L('💡 Para entender', '💡 Why')), h('p', null, isEn() ? q.whyEn : q.why)),
  );
}
