import { answersFor } from '../core/content';
import { grade } from '../core/grade';
import { finishSession, nextGoal, type SessionSummary } from '../core/rewards';
import { Sfx } from '../core/sfx';
import { speak, stopSpeech } from '../core/speech';
import { cardOf, choicesFor, exerciseFor, record, isWeak, type ExerciseKind } from '../core/srs';
import { Store, type Card } from '../core/store';
import type { Question } from '../data/questions';
import { bar, clear, confetti, h, L, toTop } from './dom';
import { answersList, questionBlock, studyCard } from './studyCard';
import { showGift } from './rewardsUi';
import { stickerEl } from './sticker';

// Motor de las sesiones de estudio. Regla de oro: lo que se falla vuelve a
// salir unas preguntas después, con la explicación, hasta acertarlo. Solo la
// PRIMERA respuesta de cada pregunta cuenta para el progreso (así no se
// "infla" lo aprendido), pero la sesión no termina hasta que todo sale bien.

export interface SessionConfig {
  kind: SessionSummary['kind'];
  title: string;
  questions: Question[];
  /** preguntas nuevas: primero se enseñan con su tarjeta */
  fresh?: Set<number>;
  /** repaso de difíciles: cada una se debe acertar 3 veces seguidas */
  drill?: boolean;
  onExit: () => void;
  onAgain?: () => void;
}

interface Item {
  q: Question;
  attempts: number;
  /** aciertos seguidos en esta sesión (repaso de difíciles) */
  okRow: number;
  study: boolean;
  /** cómo estaba la pregunta antes de responderla (para "mi respuesta era correcta") */
  before?: Card;
}

const RETRY_GAP = 3;
const DRILL_TARGET = 3;

export function runSession(root: HTMLElement, cfg: SessionConfig): void {
  const queue: Item[] = cfg.questions.map((q) => ({ q, attempts: 0, okRow: 0, study: !!cfg.fresh?.has(q.n) }));
  const total = queue.length;
  const firstResult = new Map<number, boolean>();
  let done = 0;

  const screen = h('div', { class: 'screen session' });
  clear(root);
  root.appendChild(screen);

  const header = () => {
    const left = total - done;
    return h(
      'div',
      { class: 'session-top' },
      h('button', { class: 'icon-btn', 'data-back': '', 'aria-label': L('Salir', 'Exit'), onclick: () => confirmExit() }, '✕'),
      h('div', { class: 'grow' }, h('div', { class: 'session-title' }, cfg.title), bar(done, total)),
      h('span', { class: 'counter' }, `${left}`),
    );
  };

  function confirmExit() {
    stopSpeech();
    if (done === 0 || confirm(L('¿Salir? Lo que ya respondiste queda guardado.', 'Exit? Your answers so far are saved.'))) cfg.onExit();
  }

  function next() {
    stopSpeech();
    const item = queue.shift();
    if (!item) return finish();
    clear(screen);
    toTop();
    screen.appendChild(header());
    if (item.study) return showStudy(item);
    showExercise(item);
  }

  /** Pregunta nueva: primero se aprende. */
  function showStudy(item: Item) {
    item.study = false;
    void speak(item.q.q);
    screen.appendChild(
      h(
        'div',
        { class: 'pane' },
        h('p', { class: 'eyebrow' }, L('✨ Pregunta nueva: apréndela', '✨ New question: learn it')),
        studyCard(item.q),
        h('button', { class: 'btn primary big', onclick: () => { queue.splice(Math.min(1, queue.length), 0, item); next(); } }, L('¡Entendido! Pruébame', 'Got it! Quiz me')),
      ),
    );
  }

  function kindFor(item: Item): ExerciseKind {
    const mode = Store.get().settings.answerMode;
    // modo Aprendiz: siempre opciones, también en el repaso de difíciles
    if (mode === 'choice') return 'choice';
    // repaso de difíciles: tras fallar, primero con opciones; luego a escribir
    if (cfg.drill) return item.okRow === 0 && item.attempts > 0 ? 'choice' : 'typed';
    return item.attempts > 0 && exerciseFor(item.q) === 'oral' ? 'typed' : exerciseFor(item.q);
  }

  function showExercise(item: Item) {
    const kind = kindFor(item);
    const pane = h('div', { class: 'pane' });
    screen.appendChild(pane);
    if (item.attempts > 0) pane.appendChild(h('p', { class: 'eyebrow retry' }, L('🔁 Otra vez — ¡ahora sí!', '🔁 Again — you’ve got this!')));
    if (cfg.drill && item.okRow > 0) pane.appendChild(h('p', { class: 'eyebrow' }, L(`Acierto ${item.okRow} de ${DRILL_TARGET} seguidos`, `${item.okRow} of ${DRILL_TARGET} in a row`)));
    if (kind === 'choice') choiceExercise(pane, item);
    else if (kind === 'typed') typedExercise(pane, item);
    else oralExercise(pane, item);
  }

  function choiceExercise(pane: HTMLElement, item: Item) {
    const { options, correct } = choicesFor(item.q);
    pane.appendChild(questionBlock(item.q));
    const list = h('div', { class: 'choices' });
    for (const opt of options) {
      list.appendChild(
        h('button', {
          class: 'choice', lang: 'en',
          onclick: (e: Event) => {
            const ok = opt === correct;
            list.querySelectorAll('button').forEach((b) => {
              (b as HTMLButtonElement).disabled = true;
              if (b.textContent === correct) b.classList.add('right');
            });
            if (!ok) (e.currentTarget as HTMLElement).classList.add('wrong');
            answered(item, ok, 'choice', opt);
          },
        }, opt),
      );
    }
    pane.appendChild(list);
  }

  function typedExercise(pane: HTMLElement, item: Item) {
    pane.appendChild(questionBlock(item.q));
    const need = item.q.need ?? 1;
    const input = h('textarea', {
      class: 'answer-input', rows: need > 1 ? 3 : 2, lang: 'en', autocapitalize: 'off', spellcheck: false,
      placeholder: need > 1 ? L(`Escribe ${need} respuestas en inglés, separadas por comas`, `Type ${need} answers, separated by commas`) : L('Escribe tu respuesta en inglés', 'Type your answer in English'),
    });
    let helped = false;
    const hintBox = h('p', { class: 'hint' });
    const submit = () => {
      const text = input.value.trim();
      if (!text) return input.focus();
      const r = answersFor(item.q);
      const g = grade(text, r.a, need);
      answered(item, g.ok, helped ? 'choice' : 'typed', text, g.matched, !g.ok);
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        submit();
      }
    });
    pane.append(
      input,
      hintBox,
      h(
        'div',
        { class: 'row' },
        h('button', { class: 'btn ghost', onclick: () => answered(item, false, 'typed', '') }, L('No sé', 'I don’t know')),
        h('button', {
          class: 'btn ghost',
          // atascado escribiendo: elegir entre opciones (cuenta como acierto con opciones)
          onclick: () => { clear(pane); pane.appendChild(h('p', { class: 'eyebrow' }, L('👀 Elige entre opciones', '👀 Pick from options'))); choiceExercise(pane, item); },
        }, L('👀 Ver opciones', '👀 Show options')),
        h('button', {
          class: 'btn ghost',
          onclick: () => {
            helped = true;
            const a = answersFor(item.q).a[0] ?? '';
            hintBox.textContent = `${L('Pista', 'Hint')}: ${a.replace(/\([^)]*\)/g, '').trim().split(' ').map((w) => w.slice(0, 2) + '…').join(' ')}`;
          },
        }, L('💡 Pista', '💡 Hint')),
        h('button', { class: 'btn primary', onclick: submit }, L('Comprobar', 'Check')),
      ),
    );
    setTimeout(() => input.focus(), 50);
  }

  /** Como en la entrevista: se escucha, se responde en voz alta y uno mismo se califica con honestidad. */
  function oralExercise(pane: HTMLElement, item: Item) {
    const block = questionBlock(item.q, { hideText: true });
    pane.append(
      h('p', { class: 'eyebrow' }, L('🎤 Modo entrevista: escucha y responde en voz alta', '🎤 Interview mode: listen and answer out loud')),
      block,
    );
    void speak(item.q.q);
    const reveal = () => {
      block.querySelector('.q-en')?.classList.remove('blur');
      clear(actions);
      actions.append(
        answersList(item.q),
        h('p', { class: 'muted' }, L('¿Lo dijiste bien? Sé honesto: así la app sabe qué repasar.', 'Did you say it right? Be honest — that’s how the app knows what to review.')),
        h('div', { class: 'row' },
          h('button', { class: 'btn bad', onclick: () => answered(item, false, 'oral', '') }, L('❌ No lo sabía', '❌ I didn’t know')),
          h('button', { class: 'btn good', onclick: () => answered(item, true, 'oral', '') }, L('✅ Lo dije bien', '✅ I said it right')),
        ),
      );
    };
    const actions = h('div', { class: 'stack' },
      h('div', { class: 'row' },
        h('button', { class: 'btn ghost', onclick: () => void speak(item.q.q) }, L('🔁 Repetir', '🔁 Repeat')),
        h('button', { class: 'btn ghost', onclick: () => block.querySelector('.q-en')?.classList.remove('blur') }, L('👁 Ver texto', '👁 Show text')),
      ),
      h('div', { class: 'row' },
        h('button', { class: 'btn ghost', onclick: () => { clear(pane); typedExercise(pane, item); } }, L('✍️ Prefiero escribir', '✍️ Type instead')),
        h('button', { class: 'btn primary', onclick: reveal }, L('Ya respondí → ver respuesta', 'I answered → reveal')),
      ),
    );
    pane.appendChild(actions);
  }

  function answered(item: Item, ok: boolean, kind: ExerciseKind, given: string, matched: number[] = [], canOverride = false) {
    const first = item.attempts === 0;
    item.attempts += 1;
    if (first) {
      firstResult.set(item.q.n, ok);
      const prev = cardOf(item.q.n);
      item.before = prev ? { ...prev } : undefined;
      record(item.q.n, ok, kind);
    }
    if (ok) Sfx.right();
    else Sfx.wrong();
    showFeedback(item, ok, given, matched, canOverride, first, kind);
  }

  function showFeedback(item: Item, ok: boolean, given: string, matched: number[], canOverride: boolean, first: boolean, kind: ExerciseKind) {
    const pane = screen.querySelector('.pane')!;
    pane.querySelectorAll('.answer-input, .row, .hint, .stack').forEach((el) => el.remove());
    const fb = h(
      'div',
      { class: `feedback ${ok ? 'ok' : 'ko'}` },
      h('h3', null, ok ? L('✅ ¡Correcto!', '✅ Correct!') : L('❌ Aún no', '❌ Not yet')),
      given && kind !== 'choice' ? h('p', { class: 'given' }, L('Tu respuesta: ', 'Your answer: '), h('em', { lang: 'en' }, given)) : null,
      answersList(item.q, matched),
      ok ? null : h('div', { class: 'why' }, h('strong', null, L('💡 Para entender', '💡 Why')), h('p', null, Store.get().settings.lang === 'en' ? item.q.whyEn : item.q.why)),
      ok ? null : h('p', { class: 'muted' }, L('Volverá a salir en unas preguntas. ¡Repítela en voz alta!', 'It will come back in a few questions. Say it out loud!')),
    );
    const cont = h('button', { class: 'btn primary big', onclick: () => continueAfter(item, ok) }, L('Continuar', 'Continue'));
    const actions = h('div', { class: 'row' });
    if (canOverride && !ok)
      actions.appendChild(
        h('button', {
          class: 'btn ghost',
          onclick: () => {
            // la corrección automática se equivocó: se cuenta como acierto
            if (first) {
              const save = Store.get();
              if (item.before) save.cards[item.q.n] = item.before;
              else delete save.cards[item.q.n];
              save.todayCount -= 1;
              record(item.q.n, true, 'typed');
              firstResult.set(item.q.n, true);
            }
            Sfx.right();
            continueAfter(item, true);
          },
        }, L('Mi respuesta era correcta', 'My answer was correct')),
      );
    actions.appendChild(cont);
    pane.append(fb, actions);
    cont.focus();
    if (!ok) void speak(answersFor(item.q).a[0] ?? '');
  }

  function continueAfter(item: Item, ok: boolean) {
    if (cfg.drill) {
      if (ok) {
        item.okRow += 1;
        const c = cardOf(item.q.n);
        if (c && item.attempts > 1) {
          c.streak = Math.max(c.streak, item.okRow);
          Store.save();
        }
      } else {
        item.okRow = 0;
        item.study = true; // repasar la explicación completa antes de volver a intentar
      }
      if (item.okRow >= DRILL_TARGET || (!isWeak(cardOf(item.q.n)) && ok)) done += 1;
      else queue.splice(Math.min(RETRY_GAP, queue.length), 0, item);
    } else if (ok) done += 1;
    else queue.splice(Math.min(RETRY_GAP, queue.length), 0, item);
    next();
  }

  function finish() {
    stopSpeech();
    const correctFirst = [...firstResult.values()].filter(Boolean).length;
    const reward = finishSession({ kind: cfg.kind, total, correctFirst });
    clear(screen);
    Sfx.coin();
    if (correctFirst === total && total >= 5) confetti();
    const goal = nextGoal();
    const stars = Store.get().stars;
    screen.appendChild(
      h(
        'div',
        { class: 'pane center' },
        h('div', { class: 'big-emoji' }, correctFirst / Math.max(total, 1) >= 0.8 ? '🏆' : '💪'),
        h('h2', null, L('¡Sesión terminada!', 'Session complete!')),
        h('p', { class: 'lead' }, L(`${correctFirst} de ${total} a la primera. Todo lo demás, aprendido a la segunda.`, `${correctFirst} of ${total} on the first try. The rest, learned on the retry.`)),
        h('div', { class: 'stars-earned' }, `+${reward.stars} ⭐`),
        goal
          ? h('div', { class: 'goal' }, stickerEl(goal, { size: 54, hidden: stars < goal.cost }), h('div', null,
              h('p', null, stars >= goal.cost ? L(`¡Ya puedes conseguir ${goal.name}! Ve al álbum.`, `You can get ${goal.name} now! Open the album.`) : L(`Próximo sticker: faltan ${goal.cost - stars} ⭐`, `Next sticker: ${goal.cost - stars} ⭐ to go`)),
              bar(Math.min(stars, goal.cost), goal.cost, 'gold')))
          : null,
        h('div', { class: 'row' },
          h('button', { class: 'btn ghost', onclick: cfg.onExit }, L('Inicio', 'Home')),
          cfg.onAgain ? h('button', { class: 'btn primary', onclick: cfg.onAgain }, L('Otra ronda', 'Another round')) : null,
        ),
      ),
    );
    if (reward.gift) setTimeout(() => showGift(), 600);
  }

  if (!queue.length) {
    screen.appendChild(h('div', { class: 'pane center' }, h('p', { class: 'lead' }, L('No hay preguntas aquí por ahora. 🎉', 'Nothing to study here right now. 🎉')), h('button', { class: 'btn primary', onclick: cfg.onExit }, L('Volver', 'Back'))));
    return;
  }
  next();
}
