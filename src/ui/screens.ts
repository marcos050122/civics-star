import { ContentStore, answersFor } from '../core/content';
import { shareApp, shareUrl } from '../core/share';
import { APP_VERSION, RELEASES_URL, canSelfUpdate, checkAppUpdate, openDownload, pendingRelease, type Release } from '../core/appUpdate';
import { grade } from '../core/grade';
import { GIFT_EVERY, albumHasNews, claimableMedals, finishSession, nextGoal } from '../core/rewards';
import { Sfx } from '../core/sfx';
import { hasEnglishVoice, listVoices, speak, stopSpeech } from '../core/speech';
import {
  buildDailySession, cardOf, choicesFor, isMastered, isWeak, newQuestions, passProbability, pool, readyForTyping, record, sectionStats, shuffle, stats, weakQuestions,
} from '../core/srs';
import { Store } from '../core/store';
import { SECTIONS, type Question, type SectionId } from '../data/questions';
import { bar, clear, confetti, h, isEn, L, modal, pct, toast, toTop } from './dom';
import { showGift, topBar } from './rewardsUi';
import { runSession } from './session';
import { stickerEl } from './sticker';
import { answersList, questionBlock, studyCard } from './studyCard';

export type Go = (route: string) => void;

// ───────────── Inicio ─────────────

export function homeScreen(root: HTMLElement, go: Go): void {
  clear(root);
  const save = Store.get();
  const st = stats();
  const p = passProbability();
  const goal = nextGoal();
  const repMissing = !save.settings.rep && save.settings.state !== 'custom' && !save.settings.mode65;
  const days = save.settings.examDate ? Math.ceil((new Date(save.settings.examDate).getTime() - Date.now()) / 86_400_000) : null;

  const tile = (icon: string, title: string, sub: string, route: string, badge?: string | number | false) =>
    h('button', { class: 'tile', onclick: () => go(route) }, h('span', { class: 'tile-icon' }, icon), h('strong', null, title), h('span', { class: 'muted' }, sub), badge ? h('span', { class: 'badge' }, String(badge)) : null);

  const gauge = h('div', { class: 'gauge', style: `--p:${p}` }, h('div', { class: 'gauge-in' }, h('strong', null, pct(p)), h('span', null, L('de aprobar hoy', 'to pass today'))));

  root.appendChild(
    h(
      'div',
      { class: 'screen home' },
      h('header', { class: 'home-top' },
        h('div', { class: 'brand' }, h('span', { class: 'logo' }, '★'), h('div', null, h('strong', null, 'Civics Star'), h('span', null, L('Ciudadanía USA · examen 2025', 'U.S. Citizenship · 2025 test')))),
        h('div', { class: 'pills' },
          h('span', { class: 'star-pill', title: L('Estrellas', 'Stars') }, `⭐ ${save.stars}`),
          h('span', { class: 'star-pill', title: L('Días seguidos', 'Day streak') }, `🔥 ${save.streak}`),
          h('button', { class: 'lang', onclick: () => { save.settings.lang = isEn() ? 'es' : 'en'; Store.save(); homeScreen(root, go); } }, isEn() ? 'ES' : 'EN'),
        ),
      ),
      h('section', { class: 'hero card' },
        h('div', { class: 'hero-main' },
          gauge,
          h('div', { class: 'hero-info' },
            h('p', { class: 'lead' }, save.settings.mode65 ? L('Modo 65/20: te harán 10 de 20 preguntas y necesitas 6.', '65/20 mode: asked 10 of 20, need 6.') : L('Te harán hasta 20 de 128 preguntas. Necesitas 12 correctas.', 'You’ll be asked up to 20 of 128. You need 12 correct.')),
            days !== null && days >= 0 ? h('p', { class: 'days' }, L(`📅 Faltan ${days} días para tu examen`, `📅 ${days} days to your test`)) : null,
          ),
        ),
        h('div', { class: 'mini-stats' },
          h('span', { class: 'ms m' }, h('b', null, st.mastered), L('dominadas', 'mastered')),
          h('span', { class: 'ms k' }, h('b', null, st.known - st.mastered), L('conocidas', 'known')),
          h('span', { class: 'ms l' }, h('b', null, st.learning - (st.known - st.mastered)), L('aprendiendo', 'learning')),
          h('span', { class: 'ms n' }, h('b', null, st.fresh), L('nuevas', 'new')),
        ),
        h('div', { class: 'today' },
          h('div', { class: 'today-head' }, h('span', null, L('🎯 Meta de hoy', '🎯 Today’s goal')), h('b', null, `${save.todayCount}/${save.settings.dailyGoal}`)),
          bar(save.todayCount, save.settings.dailyGoal, 'gold'),
        ),
      ),
      h('button', { class: 'btn primary huge', onclick: () => go('practice') },
        h('span', null, L('▶ Práctica del día', '▶ Daily practice')),
        h('small', null, (() => {
          const { questions, fresh } = buildDailySession();
          const rev = questions.length - fresh.size;
          if (!rev) return L(`${fresh.size} preguntas nuevas`, `${fresh.size} new questions`);
          return fresh.size ? L(`${rev} repasos + ${fresh.size} nuevas`, `${rev} reviews + ${fresh.size} new`) : L(`${rev} repasos`, `${rev} reviews`);
        })()),
      ),
      pendingRelease()
        ? h('button', { class: 'notice', onclick: () => showAppUpdate(pendingRelease()!) }, L(`⬇️ Hay una versión nueva de Civics Star (${pendingRelease()!.version}). Tócame para instalarla.`, `⬇️ New Civics Star version (${pendingRelease()!.version}). Tap to install.`))
        : null,
      readyForTyping()
        ? h('div', { class: 'notice level-up' },
            h('p', null, L(`🎓 Ya conoces ${st.known} de ${st.total} preguntas eligiendo entre opciones. ¿Listo para el siguiente nivel? Las que ya sabes te las preguntaré en flashcard, sin opciones, como en el examen real.`,
              `🎓 You know ${st.known} of ${st.total} questions with options. Ready for the next level? Questions you know will come as flashcards, without options, like the real test.`)),
            h('div', { class: 'row' },
              h('button', { class: 'btn primary', onclick: () => { save.settings.answerMode = 'auto'; Store.save(); toast(L('Modo Flashcards activado 💪 Puedes volver en Ajustes.', 'Flashcards mode on 💪')); homeScreen(root, go); } }, L('Sí, subir de nivel', 'Yes, level up')),
            ))
        : null,
      repMissing ? h('button', { class: 'notice', onclick: () => go('settings') }, L('📝 Falta tu representante (pregunta 29). Tócame para escribirlo.', '📝 Your representative is missing (question 29). Tap to add it.')) : null,
      h('div', { class: 'tiles' },
        tile('📚', L('Aprender por tema', 'Learn by topic'), L('Paso a paso, con explicación', 'Step by step, explained'), 'learn'),
        tile('🎯', L('Preguntas difíciles', 'Tough questions'), st.weak ? L(`${st.weak} por reforzar`, `${st.weak} to reinforce`) : L('¡Ninguna ahora!', 'None right now!'), 'weak', st.weak),
        tile('🎤', L('Simulacro de entrevista', 'Mock interview'), L('Como el día del examen', 'Just like test day'), 'mock'),
        tile('🔎', L('Ver las 128', 'Browse all 128'), L('Buscar y repasar', 'Search and review'), 'explore'),
        tile('📒', L('Álbum de stickers', 'Sticker album'), L('Los mismos de Star Boy', 'Same as Star Boy'), 'album', albumHasNews() && '!'),
        tile('🏅', L('Medallas', 'Medals'), L('Metas a largo plazo', 'Long-term goals'), 'medals', claimableMedals() || false),
        tile('📈', L('Mi progreso', 'My progress'), L('Por tema e historial', 'By topic and history'), 'progress'),
        tile('⚙️', L('Ajustes', 'Settings'), L('Idioma, voz, actualizar', 'Language, voice, update'), 'settings'),
      ),
      h('div', { class: 'card gift-row' },
        h('span', null, '🎁'),
        h('div', { class: 'grow' }, h('p', null, L(`Regalo sorpresa: ${save.gift}/${GIFT_EVERY} sesiones`, `Surprise gift: ${save.gift}/${GIFT_EVERY} sessions`)), bar(save.gift, GIFT_EVERY, 'gold')),
        goal ? h('button', { class: 'goal-mini', onclick: () => go('album') }, stickerEl(goal, { size: 40, hidden: save.stars < goal.cost }), h('span', null, `${Math.min(save.stars, goal.cost)}/${goal.cost} ⭐`)) : null,
      ),
      h('button', { class: 'btn ghost share-btn', onclick: () => void shareApp() }, L('📤 Compartir Civics Star con alguien', '📤 Share Civics Star')),
    ),
  );
}

// ───────────── Práctica / Aprender / Difíciles ─────────────

export function practice(root: HTMLElement, go: Go): void {
  const { questions, fresh } = buildDailySession();
  runSession(root, { kind: 'practice', title: L('Práctica del día', 'Daily practice'), questions, fresh, onExit: () => go('home'), onAgain: () => practice(root, go) });
}

export function weakDrill(root: HTMLElement, go: Go): void {
  const qs = weakQuestions().slice(0, 8);
  runSession(root, {
    kind: 'weak', title: L('Preguntas difíciles', 'Tough questions'), questions: qs, drill: true,
    onExit: () => go('home'), onAgain: weakQuestions().length > qs.length ? () => weakDrill(root, go) : undefined,
  });
}

export function learnScreen(root: HTMLElement, go: Go): void {
  clear(root);
  const lang = isEn();
  root.appendChild(
    h('div', { class: 'screen' },
      topBar(L('Aprender por tema', 'Learn by topic'), () => go('home')),
      h('p', { class: 'muted' }, L('Cada lección enseña 5 preguntas nuevas y luego te pone a prueba hasta que las aciertes todas.', 'Each lesson teaches 5 new questions and then quizzes you until you get them all right.')),
      h('div', { class: 'section-list' },
        SECTIONS.map((s) => {
          const ss = sectionStats(s.id);
          if (!ss.total) return null;
          const left = newQuestions(s.id).length;
          return h('button', { class: 'section card', onclick: () => lesson(root, go, s.id) },
            h('span', { class: 'tile-icon' }, s.icon),
            h('div', { class: 'grow' },
              h('span', { class: 'muted small' }, lang ? s.part : s.partEs),
              h('strong', null, lang ? s.name : s.nameEs),
              h('span', { class: 'muted' }, L(`${ss.mastered}/${ss.total} dominadas · ${left} nuevas`, `${ss.mastered}/${ss.total} mastered · ${left} new`)),
              bar(ss.mastered, ss.total),
            ),
            h('span', { class: 'chev' }, left ? '›' : '↻'),
          );
        }),
      ),
    ),
  );
}

function lesson(root: HTMLElement, go: Go, sec: SectionId) {
  let qs = newQuestions(sec).slice(0, 5);
  let fresh = new Set(qs.map((q) => q.n));
  if (!qs.length) {
    // tema ya visto entero: repasar las menos firmes del tema
    const cards = Store.get().cards;
    qs = pool().filter((q) => q.sec === sec).sort((a, b) => (cards[a.n]?.box ?? 0) - (cards[b.n]?.box ?? 0)).slice(0, 8);
    fresh = new Set();
  }
  const s = SECTIONS.find((x) => x.id === sec)!;
  runSession(root, { kind: 'learn', title: isEn() ? s.name : s.nameEs, questions: qs, fresh, onExit: () => go('learn'), onAgain: () => lesson(root, go, sec) });
}

// ───────────── Simulacro de entrevista ─────────────

export function mockScreen(root: HTMLElement, go: Go): void {
  const mode65 = Store.get().settings.mode65;
  const ask = mode65 ? 10 : 20;
  const passAt = mode65 ? 6 : 12;
  const failAt = ask - passAt + 1;
  clear(root);
  root.appendChild(
    h('div', { class: 'screen' },
      topBar(L('Simulacro de entrevista', 'Mock interview'), () => go('home')),
      h('div', { class: 'card center' },
        h('div', { class: 'big-emoji' }, '🧑‍⚖️'),
        h('h2', null, L('Como el día del examen', 'Just like test day')),
        h('p', null, L(
          `El oficial te hará hasta ${ask} preguntas en inglés. Apruebas al acertar ${passAt}; termina antes si fallas ${failAt}.`,
          `The officer asks up to ${ask} questions in English. You pass at ${passAt} correct; it ends early at ${failAt} wrong.`)),
        h('p', { class: 'muted' }, Store.get().settings.answerMode === 'choice'
          ? L('Escucharás cada pregunta (el texto queda oculto, como en la entrevista) y eliges la respuesta. En modo Flashcards la dirás en voz alta.', 'You’ll hear each question (text hidden) and pick the answer. In Flashcards mode you’ll say it out loud.')
          : L('Escucharás cada pregunta (el texto queda oculto, como en la entrevista). Respóndela escribiendo o en voz alta.', 'You’ll hear each question (text hidden, like the interview). Answer by typing or out loud.')),
        h('button', { class: 'btn primary big', onclick: () => runMock(root, go, ask, passAt, failAt) }, L('Empezar', 'Start')),
      ),
    ),
  );
}

function runMock(root: HTMLElement, go: Go, ask: number, passAt: number, failAt: number) {
  const all = ContentStore.get().questions.filter((q) => !Store.get().settings.mode65 || q.s65).filter((q) => !answersFor(q).needsSetup);
  const qs = shuffle(all).slice(0, ask);
  const results: { q: Question; ok: boolean; given: string }[] = [];
  let i = 0;

  const step = () => {
    stopSpeech();
    const right = results.filter((r) => r.ok).length;
    const wrong = results.length - right;
    if (right >= passAt || wrong >= failAt || i >= qs.length) return end(right >= passAt);
    const q = qs[i];
    clear(root);
    toTop();
    const block = questionBlock(q, { hideText: true });
    block.querySelector('.q-es')?.classList.add('hide');
    const input = h('textarea', { class: 'answer-input', rows: 2, lang: 'en', autocapitalize: 'off', spellcheck: false, placeholder: L('Escribe tu respuesta en inglés…', 'Type your answer…') });
    const submitTyped = () => {
      const g = grade(input.value, answersFor(q).a, q.need ?? 1);
      done(g.ok, input.value);
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submitTyped(); } });
    const done = (ok: boolean, given: string) => {
      results.push({ q, ok, given });
      record(q.n, ok, 'flash');
      if (ok) Sfx.right(); else Sfx.wrong();
      i++;
      step();
    };
    const selfGrade = () => {
      block.querySelector('.q-en')?.classList.remove('blur');
      controls.replaceChildren(
        answersList(q),
        h('div', { class: 'row' },
          h('button', { class: 'btn bad', onclick: () => done(false, L('(en voz alta)', '(out loud)')) }, L('❌ No lo dije bien', '❌ I got it wrong')),
          h('button', { class: 'btn good', onclick: () => done(true, L('(en voz alta)', '(out loud)')) }, L('✅ Lo dije bien', '✅ I got it right')),
        ),
      );
    };
    const choiceMode = Store.get().settings.answerMode === 'choice';
    if (choiceMode) {
      const { options, correct } = choicesFor(q);
      const list = h('div', { class: 'choices' }, options.map((opt) => h('button', {
        class: 'choice', lang: 'en',
        onclick: async (e: Event) => {
          list.querySelectorAll('button').forEach((b) => { (b as HTMLButtonElement).disabled = true; if (b.textContent === correct) b.classList.add('right'); });
          if (opt !== correct) (e.currentTarget as HTMLElement).classList.add('wrong');
          block.querySelector('.q-en')?.classList.remove('blur');
          await new Promise((r) => setTimeout(r, opt === correct ? 600 : 1600));
          results.push({ q, ok: opt === correct, given: opt });
          record(q.n, opt === correct, 'choice');
          if (opt === correct) Sfx.right(); else Sfx.wrong();
          i++;
          step();
        },
      }, opt)));
      root.appendChild(
        h('div', { class: 'screen session' },
          h('div', { class: 'session-top' },
            h('button', { class: 'icon-btn', 'data-back': '', onclick: () => { if (confirm(L('¿Terminar el simulacro?', 'End the mock interview?'))) go('home'); } }, '✕'),
            h('div', { class: 'grow' }, h('div', { class: 'session-title' }, L(`Pregunta ${i + 1}`, `Question ${i + 1}`)), bar(i, ask)),
            h('span', { class: 'counter ok' }, `✓${right}`), h('span', { class: 'counter ko' }, `✗${wrong}`),
          ),
          h('div', { class: 'pane' }, h('p', { class: 'eyebrow' }, L('🧑‍⚖️ El oficial pregunta (escucha y elige):', '🧑‍⚖️ The officer asks (listen and choose):')), block,
            h('div', { class: 'row' }, h('button', { class: 'btn ghost', onclick: () => void speak(q.q) }, L('🔁 Repetir', '🔁 Repeat')), h('button', { class: 'btn ghost', onclick: () => block.querySelector('.q-en')?.classList.remove('blur') }, L('👁 Ver texto', '👁 Show text'))),
            list),
        ),
      );
      void speak(q.q);
      return;
    }
    const controls = h('div', { class: 'stack' },
      input,
      h('div', { class: 'row' },
        h('button', { class: 'btn ghost', onclick: () => void speak(q.q) }, L('🔁 Repetir', '🔁 Repeat')),
        h('button', { class: 'btn ghost', onclick: selfGrade }, L('🎤 Respondí en voz alta', '🎤 I answered out loud')),
        h('button', { class: 'btn primary', onclick: submitTyped }, L('Responder', 'Answer')),
      ),
    );
    root.appendChild(
      h('div', { class: 'screen session' },
        h('div', { class: 'session-top' },
          h('button', { class: 'icon-btn', 'data-back': '', onclick: () => { if (confirm(L('¿Terminar el simulacro?', 'End the mock interview?'))) go('home'); } }, '✕'),
          h('div', { class: 'grow' }, h('div', { class: 'session-title' }, L(`Pregunta ${i + 1}`, `Question ${i + 1}`)), bar(i, ask)),
          h('span', { class: 'counter ok' }, `✓${right}`), h('span', { class: 'counter ko' }, `✗${wrong}`),
        ),
        h('div', { class: 'pane' }, h('p', { class: 'eyebrow' }, L('🧑‍⚖️ El oficial pregunta:', '🧑‍⚖️ The officer asks:')), block, controls),
      ),
    );
    void speak(q.q);
    setTimeout(() => input.focus(), 50);
  };

  const end = (passed: boolean) => {
    stopSpeech();
    const right = results.filter((r) => r.ok).length;
    const reward = finishSession({ kind: 'mock', total: results.length, correctFirst: right, passed });
    if (passed) { Sfx.fanfare(); confetti(120); } else Sfx.wrong();
    clear(root);
    root.appendChild(
      h('div', { class: 'screen' },
        topBar(L('Resultado', 'Result'), () => go('home')),
        h('div', { class: `card center result ${passed ? 'ok' : 'ko'}` },
          h('div', { class: 'big-emoji' }, passed ? '🗽' : '📘'),
          h('h2', null, passed ? L('¡APROBADO!', 'PASSED!') : L('Todavía no', 'Not yet')),
          h('p', { class: 'lead' }, L(`${right} correctas de ${results.length}`, `${right} correct of ${results.length}`)),
          h('div', { class: 'stars-earned' }, `+${reward.stars} ⭐`),
          passed ? null : h('p', null, L('Las que fallaste ya quedaron marcadas para repasar. ¡Ve a "Preguntas difíciles"!', 'The ones you missed are now marked for review. Go to "Tough questions"!')),
        ),
        h('div', { class: 'review-list' },
          results.map((r) => h('details', { class: `card review ${r.ok ? 'ok' : 'ko'}` },
            h('summary', null, r.ok ? '✅ ' : '❌ ', h('span', { lang: 'en' }, r.q.q)),
            r.given ? h('p', { class: 'given' }, L('Tu respuesta: ', 'Your answer: '), h('em', null, r.given)) : null,
            answersList(r.q),
          )),
        ),
        h('div', { class: 'row' },
          h('button', { class: 'btn ghost', onclick: () => go('home') }, L('Inicio', 'Home')),
          h('button', { class: 'btn primary', onclick: () => runMock(root, go, ask, passAt, failAt) }, L('Otro simulacro', 'Try again')),
        ),
      ),
    );
    if (reward.gift) setTimeout(() => showGift(), 800);
  };
  step();
}

// ───────────── Explorar las 128 ─────────────

export function exploreScreen(root: HTMLElement, go: Go): void {
  let filter = '';
  let sec: SectionId | '' = '';
  let only: '' | 'weak' | 'fresh' | 's65' = '';
  const list = h('div', { class: 'q-list' });
  const renderList = () => {
    clear(list);
    const f = filter.toLowerCase();
    const qs = ContentStore.get().questions.filter((q) => {
      const c = cardOf(q.n);
      if (sec && q.sec !== sec) return false;
      if (only === 'weak' && !isWeak(c)) return false;
      if (only === 'fresh' && c) return false;
      if (only === 's65' && !q.s65) return false;
      if (!f) return true;
      return `${q.n} ${q.q} ${q.qEs} ${answersFor(q).a.join(' ')} ${q.aEs.join(' ')}`.toLowerCase().includes(f);
    });
    list.append(
      ...qs.map((q) => {
        const c = cardOf(q.n);
        const status = !c ? '○' : isMastered(c) ? '●' : isWeak(c) ? '!' : '◐';
        return h('button', { class: 'q-row', onclick: () => modal(h('div', null, studyCard(q)), { title: L(`Pregunta ${q.n}`, `Question ${q.n}`), onClose: stopSpeech }) },
          h('span', { class: `status s-${status === '●' ? 'm' : status === '!' ? 'w' : status === '◐' ? 'l' : 'n'}` }, status),
          h('span', { class: 'grow' }, h('span', { class: 'q-num' }, `${q.n}. `), h('span', { lang: 'en' }, q.q), isEn() ? null : h('span', { class: 'q-es small' }, q.qEs)),
        );
      }),
    );
    if (!qs.length) list.appendChild(h('p', { class: 'muted center' }, L('Nada coincide.', 'No matches.')));
  };
  const sel = h('select', { onchange: (e: Event) => { sec = (e.target as HTMLSelectElement).value as SectionId; renderList(); } },
    h('option', { value: '' }, L('Todos los temas', 'All topics')),
    SECTIONS.map((s) => h('option', { value: s.id }, `${s.icon} ${isEn() ? s.name : s.nameEs}`)));
  const sel2 = h('select', { onchange: (e: Event) => { only = (e.target as HTMLSelectElement).value as typeof only; renderList(); } },
    h('option', { value: '' }, L('Todas', 'All')),
    h('option', { value: 'weak' }, L('Difíciles', 'Tough')),
    h('option', { value: 'fresh' }, L('Sin ver', 'Not seen')),
    h('option', { value: 's65' }, '★ 65/20'));
  clear(root);
  root.appendChild(
    h('div', { class: 'screen' },
      topBar(L('Las 128 preguntas', 'All 128 questions'), () => go('home')),
      h('div', { class: 'filters' },
        h('input', { type: 'search', placeholder: L('Buscar (inglés o español)…', 'Search…'), oninput: (e: Event) => { filter = (e.target as HTMLInputElement).value; renderList(); } }),
        sel, sel2),
      h('p', { class: 'legend muted small' }, L('● dominada · ◐ aprendiendo · ! difícil · ○ sin ver', '● mastered · ◐ learning · ! tough · ○ not seen')),
      list,
    ),
  );
  renderList();
}

// ───────────── Progreso ─────────────

export function progressScreen(root: HTMLElement, go: Go): void {
  const save = Store.get();
  const st = stats();
  const kindName = (k: string) => ({ practice: L('Práctica', 'Practice'), learn: L('Lección', 'Lesson'), weak: L('Difíciles', 'Tough'), mock: L('Simulacro', 'Mock') })[k] ?? k;
  clear(root);
  root.appendChild(
    h('div', { class: 'screen' },
      topBar(L('Mi progreso', 'My progress'), () => go('home')),
      h('div', { class: 'card stat-grid' },
        statBox(pct(passProbability()), L('prob. de aprobar', 'pass chance')),
        statBox(`${st.mastered}/${st.total}`, L('dominadas', 'mastered')),
        statBox(String(save.daysStudied), L('días estudiados', 'days studied')),
        statBox(`${save.mocksPassed}/${save.mocksTaken}`, L('simulacros aprobados', 'mocks passed')),
        statBox(String(save.bestStreak), L('mejor racha', 'best streak')),
        statBox(String(save.stickersOwned.length), L('stickers', 'stickers')),
      ),
      h('h2', null, L('Por tema', 'By topic')),
      h('div', { class: 'card' },
        SECTIONS.map((s) => {
          const ss = sectionStats(s.id);
          if (!ss.total) return null;
          return h('div', { class: 'sec-row' }, h('span', null, `${s.icon} ${isEn() ? s.name : s.nameEs}`), h('span', { class: 'muted' }, `${ss.mastered}/${ss.total}`), bar(ss.mastered, ss.total));
        }),
      ),
      h('h2', null, L('Lo que más te cuesta', 'Hardest for you')),
      h('div', { class: 'card' },
        weakQuestions().slice(0, 8).map((q) => h('button', { class: 'q-row', onclick: () => modal(h('div', null, studyCard(q)), { title: L(`Pregunta ${q.n}`, `Question ${q.n}`), onClose: stopSpeech }) }, h('span', { class: 'status s-w' }, '!'), h('span', { class: 'grow', lang: 'en' }, `${q.n}. ${q.q}`))),
        weakQuestions().length ? null : h('p', { class: 'muted' }, L('¡Nada por ahora! 🎉', 'Nothing right now! 🎉')),
      ),
      h('h2', null, L('Últimas sesiones', 'Recent sessions')),
      h('div', { class: 'card' },
        save.history.slice(0, 15).map((it) => h('div', { class: 'hist-row' },
          h('span', null, new Date(it.at).toLocaleDateString(isEn() ? 'en-US' : 'es-US', { day: 'numeric', month: 'short' })),
          h('span', null, kindName(it.kind)),
          h('span', null, `${it.right}/${it.total}`, it.kind === 'mock' ? (it.passed ? ' ✅' : ' ❌') : ''),
        )),
        save.history.length ? null : h('p', { class: 'muted' }, L('Aún no hay sesiones.', 'No sessions yet.')),
      ),
    ),
  );
}

const statBox = (value: string, label: string) => h('div', { class: 'stat' }, h('strong', null, value), h('span', null, label));

// ───────────── Ajustes ─────────────

export function settingsScreen(root: HTMLElement, go: Go): void {
  const save = Store.get();
  const s = save.settings;
  const content = ContentStore.get();
  const set = <K extends keyof typeof s>(k: K, v: (typeof s)[K]) => { s[k] = v; Store.save(); };
  const field = (label: string, control: Node, help?: string) => h('label', { class: 'field' }, h('span', null, label), control, help ? h('small', { class: 'muted' }, help) : null);
  /** interruptor sí/no: el texto a la izquierda y el botón a la derecha */
  const toggle = (label: string, key: 'showEs' | 'mode65' | 'sound' | 'listenOnly', help?: string) =>
    h('label', { class: 'field switch-row' },
      h('span', { class: 'grow' }, h('span', { class: 'sw-label' }, label), help ? h('small', { class: 'muted' }, help) : null),
      h('input', { type: 'checkbox', class: 'switch', role: 'switch', checked: s[key], onchange: (e: Event) => set(key, (e.target as HTMLInputElement).checked) }));
  /** opciones en tarjetas (más fácil de leer que una lista desplegable) */
  const picker = <V extends string>(name: string, value: V, opts: readonly (readonly [V, string, string])[], onPick: (v: V) => void) =>
    h('div', { class: 'level-pick' },
      opts.map(([id, title, desc]) =>
        h('label', { class: value === id ? 'on' : '' },
          h('input', { type: 'radio', name, checked: value === id, onchange: () => onPick(id) }),
          h('span', null, h('strong', null, title), h('small', null, desc)))));
  const updateStatus = h('p', { class: 'muted small' }, L(`Contenido v${content.version} · ${content.updated}`, `Content v${content.version} · ${content.updated}`));

  // menú de voces (se llena cuando el teléfono responde)
  const voicePicker = h('label', { class: 'field' }, h('span', null, L('Voz en inglés', 'English voice')), h('small', { class: 'muted' }, L('Buscando voces…', 'Looking for voices…')));
  void listVoices().then((vs) => {
    if (!vs.length) { voicePicker.lastChild!.textContent = L('No hay voces en inglés. En Android: Ajustes → Idioma → Texto a voz → instala inglés (EE. UU.).', 'No English voices installed.'); return; }
    const sel = h('select', { onchange: (e: Event) => { set('voice', (e.target as HTMLSelectElement).value); void speak('Hello! My name is Civics Star. Let’s practice together.'); } },
      vs.map((v, i) => h('option', { value: v.id, selected: s.voice ? s.voice === v.id : i === 0 }, `${v.label}${v.offline ? '' : L(' · necesita internet', ' · needs internet')}`)));
    voicePicker.replaceChildren(h('span', null, L('Voz en inglés', 'English voice')), sel, h('small', { class: 'muted' }, L(vs[0]?.id === '' ? '⭐ Voz natural: grabada con voz neural de alta calidad, suena igual en todos los teléfonos y funciona sin internet. 📱 = voces de tu teléfono.' : '⭐ = la recomendada. Prueba varias y quédate con la que entiendas mejor.', vs[0]?.id === '' ? '⭐ Natural voice: high-quality neural voice, works offline. 📱 = phone voices.' : '⭐ = recommended. Try a few.')));
  });

  const checkUpdates = async (btn: HTMLButtonElement) => {
    btn.disabled = true;
    btn.textContent = L('Buscando…', 'Checking…');
    const [r, rel] = await Promise.all([ContentStore.checkForUpdates(), checkAppUpdate()]);
    btn.disabled = false;
    btn.textContent = L('🔄 Buscar actualizaciones', '🔄 Check for updates');
    const newApp = pendingRelease();
    if (r.status === 'updated') {
      Sfx.fanfare();
      toast(L(`¡Respuestas actualizadas (v${r.content.version})!`, `Answers updated (v${r.content.version})!`), 3500);
      if (r.content.notes && !newApp) modal(h('div', null, h('p', null, isEn() ? r.content.notes.en : r.content.notes.es)), { title: L('✨ Novedades', '✨ What’s new') });
    }
    if (newApp) showAppUpdate(newApp);
    else if (r.status !== 'updated')
      toast(r.status === 'offline' && !rel ? L('Sin conexión: inténtalo con internet.', 'Offline: try again with internet.') : L('Todo al día ✓ Tienes la última versión.', 'All up to date ✓'));
    settingsScreen(root, go);
  };

  clear(root);
  root.appendChild(
    h('div', { class: 'screen settings' },
      topBar(L('Ajustes', 'Settings'), () => go('home')),
      h('section', { class: 'card stack' },
        h('h2', null, L('Estudio', 'Study')),
        field(L('Idioma de la app', 'App language'),
          h('select', { onchange: (e: Event) => { set('lang', (e.target as HTMLSelectElement).value as 'es' | 'en'); settingsScreen(root, go); } },
            h('option', { value: 'es', selected: s.lang === 'es' }, 'Español'), h('option', { value: 'en', selected: s.lang === 'en' }, 'English')),
          L('El examen siempre es en inglés; las ayudas salen en español.', 'The test is always in English.')),
        toggle(L('Mostrar traducción al español', 'Show Spanish translation'), 'showEs'),
        h('div', { class: 'field' },
          h('span', null, L('Tipo de respuesta', 'Answer type')),
          picker('answer-mode', s.answerMode, [
            ['auto', L('🃏 Flashcards (recomendado)', '🃏 Flashcards (recommended)'), L('Con opciones hasta acertarla 3 veces seguidas; después en flashcard: piensas la respuesta, la ves y te calificas.', 'Choices until you get it right 3 times in a row; then as a flashcard: think, reveal, rate yourself.')],
            ['choice', L('🟢 Solo opciones', '🟢 Choices only'), L('Siempre eliges entre opciones. Para los primeros días.', 'Always multiple choice. For the first days.')],
            ['typed', L('🔴 Exacto', '🔴 Exact'), L('Siempre escribes la respuesta, como en el examen.', 'Always type the answer, like the test.')],
          ] as const, (v) => { set('answerMode', v); settingsScreen(root, go); }),
          h('small', { class: 'muted' }, L('En Flashcards también puedes tocar «✍️ Prefiero escribirla» en cualquier tarjeta.', 'In Flashcards you can also tap “✍️ I’d rather type it” on any card.'))),
        toggle(L('Flashcard: solo oír la pregunta', 'Flashcard: listen only'), 'listenOnly', L('Oculta el texto y solo la escuchas, como en la entrevista. También se cambia desde la tarjeta.', 'Hides the text so you only hear it, like the interview.')),
        toggle(L('Modo 65/20 (solo 20 preguntas)', '65/20 mode (20 questions only)'), 'mode65', L('Para quien tiene 65 años o más y 20 años o más como residente permanente.', 'For age 65+ with 20+ years as a permanent resident.')),
        field(L('Meta diaria (respuestas)', 'Daily goal (answers)'), h('input', { type: 'number', min: 5, max: 200, value: s.dailyGoal, onchange: (e: Event) => set('dailyGoal', Math.max(5, Number((e.target as HTMLInputElement).value) || 20)) })),
        field(L('Fecha de mi examen (opcional)', 'My test date (optional)'), h('input', { type: 'date', value: s.examDate, onchange: (e: Event) => set('examDate', (e.target as HTMLInputElement).value) })),
      ),
      h('section', { class: 'card stack' },
        h('h2', null, L('Voz y sonido', 'Voice and sound')),
        h('p', { class: 'muted small' }, L('¿Cómo quieres oír el inglés?', 'How do you want to hear English?')),
        h('div', { class: 'level-pick' },
          ([
            ['a1', L('🐢 A1 · Estoy empezando con el inglés', '🐢 A1 · Beginner'), L('Muy despacio, en frases cortas con pausas. Ideal para entender y copiar la pronunciación.', 'Very slow, short phrases with pauses.')],
            ['clear', L('🙂 Claro · Ya entiendo algo', '🙂 Clear · Intermediate'), L('Despacio y claro, con pausas pequeñas.', 'Slow and clear, small pauses.')],
            ['natural', L('🎤 Entrevista · Velocidad real', '🎤 Interview · Real speed'), L('Como te hablará el oficial. Úsalo antes del examen.', 'Like the officer will speak.')],
          ] as const).map(([id, title, desc]) =>
            h('label', { class: s.voiceLevel === id ? 'on' : '' },
              h('input', { type: 'radio', name: 'voice-level', checked: s.voiceLevel === id, onchange: () => { set('voiceLevel', id); void speak('What is the supreme law of the land?'); settingsScreen(root, go); } }),
              h('span', null, h('strong', null, title), h('small', null, desc)))),
        ),
        voicePicker,
        toggle(L('Sonidos', 'Sounds'), 'sound'),
        h('button', { class: 'btn ghost', onclick: async () => { void speak('Hello! What is the form of government of the United States?'); if (!(await hasEnglishVoice())) toast(L('No encuentro voz en inglés. En Android: Ajustes → Idioma → Texto a voz → instala inglés.', 'No English voice found. Install one in Android Settings → Text-to-speech.'), 5000); } }, L('🔊 Probar voz en inglés', '🔊 Test English voice')),
      ),
      h('section', { class: 'card stack' },
        h('h2', null, L('Mi estado y mis representantes', 'My state and representatives')),
        field(L('Estado', 'State'),
          h('select', { onchange: (e: Event) => { set('state', (e.target as HTMLSelectElement).value); settingsScreen(root, go); } },
            Object.values(content.states).map((st) => h('option', { value: st.id, selected: s.state === st.id }, st.name)),
            h('option', { value: 'custom', selected: s.state === 'custom' }, L('Otro estado (escribir a mano)', 'Other state (type manually)'))),
          L('Florida viene listo: senadores, gobernador y capital se actualizan solos.', 'Florida is built in and updates automatically.')),
        s.state === 'custom'
          ? [
              field(L('Mis senadores (separados por coma)', 'My senators (comma separated)'), h('input', { value: s.custom.senators, onchange: (e: Event) => { s.custom.senators = (e.target as HTMLInputElement).value; Store.save(); } })),
              field(L('Mi gobernador', 'My governor'), h('input', { value: s.custom.governor, onchange: (e: Event) => { s.custom.governor = (e.target as HTMLInputElement).value; Store.save(); } })),
              field(L('Capital de mi estado', 'My state capital'), h('input', { value: s.custom.capital, onchange: (e: Event) => { s.custom.capital = (e.target as HTMLInputElement).value; Store.save(); } })),
            ]
          : null,
        field(L('Mi representante (pregunta 29)', 'My representative (question 29)'),
          h('input', { value: s.rep, placeholder: L('Nombre y apellido', 'First and last name'), onchange: (e: Event) => { set('rep', (e.target as HTMLInputElement).value.trim()); } }),
          L('Depende de tu dirección. Búscalo con tu código postal en house.gov ("Find your representative"). Cambia con las elecciones: revísalo antes del examen.', 'Depends on your address. Find it by ZIP code at house.gov.')),
      ),
      h('section', { class: 'card stack' },
        h('h2', null, L('Actualizaciones', 'Updates')),
        h('p', { class: 'muted small' }, L(`App v${APP_VERSION}`, `App v${APP_VERSION}`), canSelfUpdate() ? L(' · se actualiza desde GitHub', ' · updates from GitHub') : ''),
        pendingRelease() ? h('button', { class: 'notice', onclick: () => showAppUpdate(pendingRelease()!) }, L(`⬇️ Hay una versión nueva de la app: ${pendingRelease()!.version}. Tócame.`, `⬇️ New app version ${pendingRelease()!.version}. Tap me.`)) : null,
        h('p', null, L('Algunas respuestas cambian con las elecciones (presidente, Speaker, gobernador…). Debes decir quién ocupa el cargo el día de tu entrevista.', 'Some answers change with elections. Answer with who holds the office on your interview day.')),
        updateStatus,
        h('button', { class: 'btn primary', onclick: (e: Event) => void checkUpdates(e.currentTarget as HTMLButtonElement) }, L('🔄 Buscar actualizaciones', '🔄 Check for updates')),
        h('p', { class: 'muted small' }, L('Confirma siempre en uscis.gov/citizenship/testupdates antes de tu entrevista.', 'Always confirm at uscis.gov/citizenship/testupdates before your interview.')),
      ),
      h('section', { class: 'card stack' },
        h('h2', null, L('Compartir la app', 'Share the app')),
        h('p', null, L('Envía el enlace de descarga a un familiar o amigo que también se prepare para la ciudadanía.', 'Send the download link to a friend preparing for citizenship.')),
        h('button', { class: 'btn primary', onclick: () => void shareApp() }, L('📤 Compartir enlace de descarga', '📤 Share download link')),
        h('p', { class: 'muted small' }, shareUrl()),
      ),
      h('section', { class: 'card stack' },
        h('h2', null, L('Mi progreso (copia de seguridad)', 'My progress (backup)')),
        h('p', { class: 'muted' }, L('Todo se guarda solo en este teléfono, sin cuentas. Para cambiar de teléfono, copia tu progreso y pégalo en el nuevo.', 'Everything is saved on this device only. To move phones, copy your progress and paste it on the new one.')),
        h('div', { class: 'row' },
          h('button', { class: 'btn ghost', onclick: async () => { const txt = Store.exportJson(); try { await navigator.clipboard.writeText(txt); toast(L('Copiado ✓ Guárdalo en una nota o envíatelo.', 'Copied ✓')); } catch { modal(h('textarea', { class: 'answer-input', rows: 8, readonly: true }, txt)); } } }, L('📋 Copiar mi progreso', '📋 Copy my progress')),
          h('button', { class: 'btn ghost', onclick: () => importDialog(root, go) }, L('📥 Pegar progreso', '📥 Paste progress')),
        ),
      ),
      h('section', { class: 'card stack' },
        h('h2', null, L('Acerca de', 'About')),
        h('p', { class: 'muted small' }, L(
          'Preguntas y respuestas oficiales del examen de cívica 2025 de USCIS (formulario M-1778). Esta app no es de USCIS ni del gobierno. Funciona sin internet y no recoge datos.',
          'Official 2025 USCIS civics test questions (form M-1778). This app is not affiliated with USCIS or the government. Works offline; collects no data.')),
        h('button', { class: 'btn bad', onclick: async () => { if (confirm(L('¿Borrar TODO tu progreso, estrellas y stickers? No se puede deshacer.', 'Erase ALL progress, stars and stickers? This cannot be undone.'))) { await Store.reset(); go('home'); } } }, L('Borrar progreso', 'Reset progress')),
      ),
    ),
  );
}

function importDialog(root: HTMLElement, go: Go) {
  const ta = h('textarea', { class: 'answer-input', rows: 6, placeholder: L('Pega aquí el texto copiado', 'Paste the copied text here') });
  const close = modal(h('div', { class: 'stack' }, h('p', { class: 'muted' }, L('Esto reemplaza el progreso de este teléfono.', 'This replaces the progress on this device.')), ta,
    h('button', { class: 'btn primary', onclick: async () => { const ok = await Store.importJson(ta.value); toast(ok ? L('Progreso recuperado ✓', 'Progress restored ✓') : L('Ese texto no es un progreso válido.', 'That text is not valid progress.')); if (ok) { close(); settingsScreen(root, go); } } }, L('Recuperar', 'Restore'))), { title: L('📥 Pegar progreso', '📥 Paste progress') });
}

/** Ventana con la versión nueva de la app y el botón para descargarla. */
export function showAppUpdate(rel: Release): void {
  const notes = rel.notes
    .split('\n')
    .map((l) => l.replace(/^#+\s*/, '').trim())
    .filter(Boolean);
  modal(
    h('div', { class: 'stack' },
      h('div', { class: 'big-emoji center' }, '⬇️'),
      h('h2', { class: 'center' }, L(`Nueva versión ${rel.version}`, `New version ${rel.version}`)),
      h('p', { class: 'muted center small' }, L(`Tienes la ${APP_VERSION}. Tu progreso, estrellas y stickers se conservan.`, `You have ${APP_VERSION}. Your progress is kept.`)),
      notes.length ? h('ul', { class: 'welcome-list' }, notes.map((n) => h('li', null, n.replace(/^[-*]\s*/, '')))) : null,
      h('ol', { class: 'welcome-list small' },
        h('li', null, L('Toca "Descargar". Se abre el navegador y baja el archivo.', 'Tap "Download". The browser downloads the file.')),
        h('li', null, L('Ábrelo y toca "Instalar" (o "Actualizar").', 'Open it and tap "Install" (or "Update").')),
        h('li', null, L('Si Android lo pide, permite "Instalar apps desconocidas" para tu navegador (solo la primera vez).', 'If asked, allow "Install unknown apps" for your browser (first time only).')),
      ),
      h('button', { class: 'link', onclick: () => openDownload(RELEASES_URL) }, L('Ver en GitHub', 'View on GitHub')),
    ),
    { title: L('Actualización', 'Update'), footer: h('button', { class: 'btn primary big', onclick: () => openDownload(rel.apkUrl) }, L('⬇️ Descargar e instalar', '⬇️ Download and install')) },
  );
}
