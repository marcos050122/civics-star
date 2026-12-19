import { answersFor } from '../core/content';
import { grade } from '../core/grade';
import { finishSession, nextGoal, type SessionSummary } from '../core/rewards';
import { Sfx } from '../core/sfx';
import { speak, stopSpeech } from '../core/speech';
import { cardOf, choicesFor, demoteToChoice, hitsToFlash, exerciseFor, record, recordFlash, isWeak, type ExerciseKind, type FlashRating } from '../core/srs';
import { answerForSpeech } from '../core/speechText';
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
  /** veces que dijo "no me la sé" en flashcard en esta sesión (a la 2.ª vuelve a opciones) */
  flashFails: number;
  /** cómo estaba la pregunta antes de responderla (para "mi respuesta era correcta") */
  before?: Card;
}

const RETRY_GAP = 3;
const DRILL_TARGET = 3;

export function runSession(root: HTMLElement, cfg: SessionConfig): void {
  const queue: Item[] = cfg.questions.map((q) => ({ q, attempts: 0, okRow: 0, flashFails: 0, study: !!cfg.fresh?.has(q.n) }));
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
    const base = exerciseFor(item.q);
    // repaso de difíciles: tras fallar, primero con opciones; luego sin opciones
    if (cfg.drill) return item.okRow === 0 && item.attempts > 0 ? 'choice' : mode === 'typed' ? 'typed' : 'flash';
    // flashcard fallada 2 veces en la sesión: se repasa con opciones
    if (base === 'flash' && item.flashFails >= 2) return 'choice';
    return base;
  }

  function showExercise(item: Item) {
    const kind = kindFor(item);
    const pane = h('div', { class: 'pane' });
    screen.appendChild(pane);
    if (item.attempts > 0) pane.appendChild(h('p', { class: 'eyebrow retry' }, L('🔁 Otra vez — ¡ahora sí!', '🔁 Again — you’ve got this!')));
    else if (kind === 'choice') pane.appendChild(progressTag(item));
    if (cfg.drill && item.okRow > 0) pane.appendChild(h('p', { class: 'eyebrow' }, L(`Acierto ${item.okRow} de ${DRILL_TARGET} seguidos`, `${item.okRow} of ${DRILL_TARGET} in a row`)));
    if (kind === 'choice') choiceExercise(pane, item);
    else if (kind === 'typed') typedExercise(pane, item);
    else flashExercise(pane, item);
  }

  /** Etiqueta: si es nueva o repaso, y cuánto falta para pasar a flashcard. */
  function progressTag(item: Item): HTMLElement {
    const c = cardOf(item.q.n);
    if (!c) return h('p', { class: 'tag-line new' }, L('✨ Nueva', '✨ New'));
    const left = hitsToFlash(item.q.n);
    const flashMode = Store.get().settings.answerMode === 'auto';
    const dots = h('span', { class: 'dots' }, [0, 1, 2].map((i) => h('i', { class: i < 3 - left ? 'on' : '' })));
    return h('p', { class: 'tag-line review' },
      L('🔁 Repaso', '🔁 Review'),
      flashMode && left > 0 ? h('span', null, dots, L(` ${left === 1 ? 'falta 1 acierto' : `faltan ${left} aciertos`} para flashcard`, ` ${left} more for flashcard`)) : null);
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

  /**
   * Flashcard: la pregunta sin opciones (como el día del examen). Se piensa o se
   * dice la respuesta en voz alta, se voltea la tarjeta y uno mismo se califica.
   */
  function flashExercise(pane: HTMLElement, item: Item) {
    const card = h('div', { class: 'card flash-card' });
    pane.append(h('p', { class: 'eyebrow' }, L('🃏 Flashcard: piensa la respuesta', '🃏 Flashcard: think of the answer')), card);

    const front = () => {
      const listen = Store.get().settings.listenOnly;
      const block = questionBlock(item.q, { hideText: listen });
      if (listen) block.querySelector('.q-es')?.classList.add('hide');
      const showText = () => {
        block.querySelector('.q-en')?.classList.remove('blur');
        if (Store.get().settings.showEs) block.querySelector('.q-es')?.classList.remove('hide');
      };
      card.replaceChildren(
        h('span', { class: 'flash-face' }, L('Pregunta', 'Question')),
        block,
        h('div', { class: 'flash-tools' },
          h('button', { class: 'pill-btn', onclick: () => void speak(item.q.q) }, L('🔁 Repetir', '🔁 Repeat')),
          h('button', {
            class: `pill-btn${listen ? ' on' : ''}`, 'aria-pressed': String(listen),
            onclick: () => { Store.get().settings.listenOnly = !listen; Store.save(); front(); },
          }, listen ? L('👂 Solo oír: sí', '👂 Listen only: on') : L('👂 Solo oír', '👂 Listen only')),
          listen ? h('button', { class: 'pill-btn', onclick: showText }, L('👁 Ver texto', '👁 Show text')) : null,
        ),
        h('p', { class: 'say-hint' }, L('🗣️ Dila en voz alta en inglés, como si el oficial te la preguntara.', '🗣️ Say it out loud in English, as if the officer asked you.')),
        h('button', { class: 'btn primary big', onclick: reveal }, L('👀 Mostrar respuesta', '👀 Show answer')),
        h('button', { class: 'link', onclick: () => { clear(pane); typedExercise(pane, item); } }, L('✍️ Prefiero escribirla', '✍️ I’d rather type it')),
      );
    };

    const back = () => {
      card.replaceChildren(
        h('span', { class: 'flash-face back' }, L('Respuesta', 'Answer')),
        h('p', { class: 'flash-q', lang: 'en' }, item.q.q),
        answersList(item.q),
        h('p', { class: 'muted center' }, L('¿Cómo te fue? Sé honesto: así sé cuándo volver a preguntártela.', 'How did it go? Be honest — that’s how I know when to ask again.')),
        h('div', { class: 'rate' },
          h('button', { class: 'rate-btn again', onclick: () => rate('again') }, h('b', null, '😕'), L('No me la sé', 'Didn’t know'), h('small', null, L('Otra vez hoy', 'Again today'))),
          h('button', { class: 'rate-btn good', onclick: () => rate('good') }, h('b', null, '🙂'), L('Me la sé', 'I knew it'), h('small', null, L('Más adelante', 'Later'))),
          h('button', { class: 'rate-btn easy', onclick: () => rate('easy') }, h('b', null, '🤩'), L('Muy bien', 'Easy'), h('small', null, L('Mucho después', 'Much later'))),
        ),
      );
    };

    const reveal = () => {
      stopSpeech();
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (reduce) { back(); void speak(answerForSpeech(answersFor(item.q).a[0] ?? '')); return; }
      card.classList.add('flip-out');
      setTimeout(() => {
        card.classList.remove('flip-out');
        back();
        card.classList.add('flip-in');
        setTimeout(() => card.classList.remove('flip-in'), 260);
        void speak(answerForSpeech(answersFor(item.q).a[0] ?? ''));
      }, 170);
    };

    const rate = (r: FlashRating) => {
      stopSpeech();
      const ok = r !== 'again';
      const first = item.attempts === 0;
      item.attempts += 1;
      if (!ok) item.flashFails += 1;
      if (first) {
        firstResult.set(item.q.n, ok);
        recordFlash(item.q.n, r);
      } else if (!ok && item.flashFails >= 2) demoteToChoice(item.q.n);
      if (ok) {
        Sfx.right();
        return continueAfter(item, true);
      }
      Sfx.wrong();
      card.querySelectorAll('.rate, .muted').forEach((el) => el.remove());
      const backToChoice = item.flashFails >= 2 || (cardOf(item.q.n)?.box ?? 0) < 3;
      card.append(
        h('div', { class: 'feedback ko' },
          h('div', { class: 'why' }, h('strong', null, L('💡 Para entender', '💡 Why')), h('p', null, Store.get().settings.lang === 'en' ? item.q.whyEn : item.q.why)),
          h('p', { class: 'muted' }, backToChoice
            ? L('La repasamos con opciones hasta que la tengas firme. ¡Repítela en voz alta!', 'We’ll review it with options until it sticks. Say it out loud!')
            : L('Volverá a salir en unas preguntas. ¡Repítela en voz alta!', 'It will come back in a few questions. Say it out loud!')),
        ),
        h('button', { class: 'btn primary big', onclick: () => continueAfter(item, false) }, L('Continuar', 'Continue')),
      );
    };

    front();
    void speak(item.q.q);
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
