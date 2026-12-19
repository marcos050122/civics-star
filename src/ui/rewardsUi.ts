import {
  MEDALS, MEDAL_COLORS, MEDAL_STARS, buySticker, claimMedal, isGold, isOpen, makeGold, medalTier, openGift, ownedIn, owns,
  type StickerGain,
} from '../core/rewards';
import { Sfx } from '../core/sfx';
import { speak, speakLetters, speakWord, speakWords, stopSpeech, words } from '../core/speech';
import { stickerEn } from '../data/stickersEn';
import { Store } from '../core/store';
import { ALL_COLLECTIONS, COLLECTIONS, GOLD_COST, LEGENDARIES, RARITY_INFO, type Collection, type Sticker } from '../data/stickers';
import { bar, clear, confetti, h, L, modal, toast } from './dom';
import { stickerEl } from './sticker';

// Álbum, regalos y medallas. Los stickers, sus nombres y sus datos son los de
// Star Boy, a propósito: para que papá e hijo hablen de los mismos stickers.

/** Cómo se escribe y cómo suena la palabra del sticker, con su deletreo. */
function englishWord(s: Sticker): HTMLElement | null {
  const en = stickerEn(s.id);
  if (!en) return null;
  const letters = en.word.replace(/[^A-Za-z]/g, '').toUpperCase().split('');
  const letterEls = letters.map((c) => h('span', { class: 'letter' }, c));
  return h('div', { class: 'en-card' },
    h('div', { class: 'en-top' },
      h('button', { class: 'en-word', lang: 'en', onclick: () => void speakWord(en.word), 'aria-label': L('Escuchar', 'Listen') }, en.word, h('span', { class: 'en-play' }, '🔊')),
      h('p', { class: 'en-say' }, L('se dice ', 'sounds like '), h('b', null, en.say)),
    ),
    h('div', { class: 'en-spell' },
      h('div', { class: 'letters', 'aria-label': L('Deletreo', 'Spelling') }, letterEls),
      h('button', { class: 'pill-btn', onclick: () => void speakLetters(letters, (i) => letterEls.forEach((el, j) => el.classList.toggle('on', j === i))) }, L('🔤 Deletrear', '🔤 Spell')),
    ),
  );
}

/** El dato del sticker: en español y una frase corta en inglés (nivel A1) para tocar palabra por palabra. */
function factCard(s: Sticker): HTMLElement {
  const en = stickerEn(s.id);
  const lineWords = en ? words(en.line) : [];
  const chips = lineWords.map((w) => h('button', { class: 'word', lang: 'en', onclick: () => void speakWord(w) }, w));
  return h('div', { class: 'fact-card' },
    h('div', { class: 'fact-row' },
      h('p', { class: 'fact' }, s.fact),
      h('button', { class: 'icon-btn small', 'aria-label': L('Escuchar el dato', 'Hear the fact'), onclick: () => void speak(`${s.name}. ${s.fact}`, 'es-US') }, '🔊'),
    ),
    en ? h('div', { class: 'fact-en' },
      h('p', { class: 'fact-label' }, L('🗣️ En inglés fácil', '🗣️ Easy English')),
      h('div', { class: 'words' }, chips),
      h('div', { class: 'row say-btns' },
        h('button', { class: 'pill-btn', onclick: () => void speak(en.line, 'en-US', 'a1') }, L('🐢 Despacio', '🐢 Slow')),
        h('button', { class: 'pill-btn', onclick: () => void speakWords(lineWords, (i) => chips.forEach((c, j) => c.classList.toggle('on', j === i))) }, L('👆 Palabra por palabra', '👆 Word by word')),
      ),
    ) : null,
  );
}

/** Celebra un sticker nuevo (y los legendarios o páginas que trajo). */
export function celebrate(gain: StickerGain, after?: () => void): void {
  Sfx.fanfare();
  confetti();
  const s = gain.sticker;
  const close = modal(
    h(
      'div',
      { class: 'center celebrate' },
      stickerEl(s, { size: 140 }),
      h('h2', null, s.name),
      h('span', { class: 'rarity-chip', style: `--r:${RARITY_INFO[s.rarity].css}` }, RARITY_INFO[s.rarity].name),
      englishWord(s),
      h('p', { class: 'fact' }, s.fact),
      h('p', { class: 'talk' }, L('💬 Pregúntale a tu hijo: ¿ya tiene este sticker en Star Boy?', '💬 Ask your child: do they have this sticker in Star Boy?')),
      gain.opened.map((c) => h('p', { class: 'opened' }, L(`📖 ¡Se abrió la página "${c.name}"!`, `📖 New page unlocked: "${c.name}"!`))),
    ),
    {
      title: L('¡Sticker nuevo!', 'New sticker!'),
      footer: h('button', { class: 'btn primary big', onclick: () => close() }, L('¡Genial!', 'Awesome!')),
      onClose: () => {
        stopSpeech();
        const [leg, ...rest] = gain.legendaries;
        if (leg) setTimeout(() => celebrate({ sticker: leg, legendaries: rest, opened: [] }, after), 250);
        else after?.();
      },
    },
  );
  // dice el nombre en español y después en inglés, despacio
  void speak(s.name, 'es-US').then(() => { const en = stickerEn(s.id); if (en) setTimeout(() => void speakWord(en.word), 350); });
}

/** Abre el regalo de cada 5 sesiones. */
export function showGift(after?: () => void): void {
  const box = h('div', { class: 'gift-box', role: 'button', tabindex: 0 }, '🎁');
  const close = modal(
    h('div', { class: 'center' }, h('p', null, L('Por estudiar 5 sesiones. Tócalo para abrirlo.', 'For studying 5 sessions. Tap to open.')), box),
    { title: L('🎁 ¡Un regalo!', '🎁 A gift!') },
  );
  const open = () => {
    box.classList.add('open');
    setTimeout(() => {
      close();
      const r = openGift();
      if (r.gain) celebrate(r.gain, after);
      else {
        Sfx.coin();
        toast(L(`¡Ya tienes todos los stickers abiertos! +${r.stars} ⭐`, `You already have every open sticker! +${r.stars} ⭐`));
        after?.();
      }
    }, 550);
  };
  box.addEventListener('click', open);
  box.addEventListener('keydown', (e) => e.key === 'Enter' && open());
}

function stickerDetail(list: Sticker[], start: number, refresh: () => void) {
  let i = start;
  const body = h('div', { class: 'sticker-detail' });
  const foot = h('div', { class: 'foot-inner' });
  const title = h('span', null);
  const prev = h('button', { class: 'nav-btn', 'aria-label': L('Anterior', 'Previous'), onclick: () => move(-1) }, '‹');
  const next = h('button', { class: 'nav-btn', 'aria-label': L('Siguiente', 'Next'), onclick: () => move(1) }, '›');
  let close = () => {};

  const draw = () => {
    stopSpeech();
    const s = list[i];
    const have = owns(s.id);
    const stars = Store.get().stars;
    const gold = isGold(s.id);
    const rar = RARITY_INFO[s.rarity];
    title.textContent = `${i + 1} / ${list.length}`;
    prev.disabled = i === 0;
    next.disabled = i === list.length - 1;
    clear(body);
    body.append(h('div', { class: 'sd-wrap' },
      h('div', { class: 'sd-hero' },
        stickerEl(s, { size: 120, hidden: !have, gold }),
        h('div', { class: 'sd-name' },
          h('h2', null, have ? s.name : '???'),
          h('span', { class: 'rarity-chip', style: `--r:${rar.css}` }, rar.name, gold ? ' · ✨ ' + L('Dorado', 'Golden') : ''),
        ),
      ),
      have ? englishWord(s) : null,
      have ? factCard(s) : null,
      !have ? h('p', { class: 'muted center sd-locked' },
        s.rarity === 'legendario'
          ? L('🌟 Se gana al completar una página del álbum.', '🌟 Earned by completing an album page.')
          : L('Consíguelo con tus estrellas para ver su nombre, cómo se dice en inglés y su dato curioso.', 'Get it with your stars to see its name, English word and fun fact.')) : null,
    ));
    clear(foot);
    if (!have && s.rarity !== 'legendario')
      foot.append(h('button', {
        class: 'btn primary big', disabled: stars < s.cost,
        onclick: () => { const gain = buySticker(s); close(); if (gain) celebrate(gain, refresh); },
      }, stars >= s.cost ? L(`Conseguir por ${s.cost} ⭐`, `Get it for ${s.cost} ⭐`) : L(`Te faltan ${s.cost - stars} ⭐ (tienes ${stars})`, `${s.cost - stars} ⭐ to go (you have ${stars})`)));
    else if (have && !gold)
      foot.append(h('button', {
        class: 'btn gold', disabled: stars < GOLD_COST[s.rarity],
        onclick: () => {
          if (!makeGold(s)) return;
          Sfx.fanfare();
          confetti(40);
          refresh();
          toast(L(`✨ ¡${s.name} ahora es dorado!`, `✨ ${s.name} is now golden!`));
          draw();
        },
      }, stars >= GOLD_COST[s.rarity]
        ? L(`✨ Hacerlo dorado (${GOLD_COST[s.rarity]} ⭐)`, `✨ Make it golden (${GOLD_COST[s.rarity]} ⭐)`)
        : L(`✨ Dorado: te faltan ${GOLD_COST[s.rarity] - stars} ⭐`, `✨ Golden: ${GOLD_COST[s.rarity] - stars} ⭐ to go`)));
    foot.parentElement?.classList.toggle('empty', !foot.childElementCount);
    body.parentElement?.scrollTo?.(0, 0);
  };
  const move = (d: number) => {
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    i = j;
    body.classList.remove('slide-l', 'slide-r');
    void body.offsetWidth;
    body.classList.add(d > 0 ? 'slide-l' : 'slide-r');
    draw();
  };
  // deslizar a los lados pasa de sticker
  let x0 = -1, yS = 0;
  body.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; yS = e.touches[0].clientY; }, { passive: true });
  body.addEventListener('touchend', (e) => {
    if (x0 < 0) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - yS;
    x0 = -1;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) move(dx < 0 ? 1 : -1);
  });
  const onKey = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft') move(-1); if (e.key === 'ArrowRight') move(1); };
  window.addEventListener('keydown', onKey);

  close = modal(body, {
    title: h('div', { class: 'sd-nav' }, prev, title, next),
    footer: foot,
    onClose: () => { stopSpeech(); window.removeEventListener('keydown', onKey); },
  });
  draw();
}

/** Pantalla del álbum. */
export function albumScreen(root: HTMLElement, onBack: () => void): void {
  let current: Collection = COLLECTIONS.find((c) => isOpen(c) && ownedIn(c) < c.stickers.length) ?? COLLECTIONS[0];
  const render = () => {
    clear(root);
    const total = Store.get().stickersOwned.length;
    const tabs = h(
      'div',
      { class: 'tabs', role: 'tablist' },
      ALL_COLLECTIONS.map((c) => {
        const open = c === LEGENDARIES || isOpen(c);
        return h('button', {
          class: `tab${c === current ? ' active' : ''}${open ? '' : ' locked'}`, role: 'tab',
          style: `--c:#${c.color.toString(16).padStart(6, '0')}`,
          onclick: () => {
            if (!open) return toast(L(`Se abre al juntar ${c.unlockAt} stickers (tienes ${total}).`, `Unlocks at ${c.unlockAt} stickers (you have ${total}).`));
            current = c;
            render();
          },
        }, open ? c.icon : '🔒', h('span', null, ` ${c.name}`));
      }),
    );
    const grid = h(
      'div',
      { class: 'sticker-grid' },
      current.stickers.map((s) =>
        h('button', { class: `slot${owns(s.id) ? ' have' : ''}`, onclick: () => stickerDetail(current.stickers, current.stickers.indexOf(s), render) },
          stickerEl(s, { size: 70, hidden: !owns(s.id), gold: isGold(s.id) }),
          h('span', { class: 'slot-name' }, owns(s.id) ? s.name : s.rarity === 'legendario' ? '🌟' : `${s.cost} ⭐`),
          owns(s.id) && stickerEn(s.id) ? h('span', { class: 'slot-en', lang: 'en' }, stickerEn(s.id)!.word) : null,
        ),
      ),
    );
    root.appendChild(
      h(
        'div',
        { class: 'screen' },
        topBar(L('Mi álbum', 'My album'), onBack),
        h('p', { class: 'album-sub' }, L(`${total} stickers · los mismos de Star Boy. Toca uno para aprenderlo en inglés.`, `${total} stickers · same as Star Boy. Tap one to learn it in English.`)),
        tabs,
        h('div', { class: 'page-head' }, h('h2', null, `${current.icon} ${current.name}`), current === LEGENDARIES ? null : h('span', null, `${ownedIn(current)}/${current.stickers.length}`)),
        current === LEGENDARIES ? null : bar(ownedIn(current), current.stickers.length),
        grid,
      ),
    );
  };
  render();
}

/** Pantalla de medallas. */
export function medalsScreen(root: HTMLElement, onBack: () => void): void {
  const lang = Store.get().settings.lang;
  const render = () => {
    clear(root);
    root.appendChild(
      h(
        'div',
        { class: 'screen' },
        topBar(L('Medallas', 'Medals'), onBack),
        h('div', { class: 'medal-list' },
          MEDALS.map((m) => {
            const tier = medalTier(m);
            const claimed = Store.get().medals[m.id] ?? 0;
            const nextT = m.tiers[Math.min(tier, 2)];
            return h('div', { class: 'medal card' },
              h('div', { class: 'medal-icon', style: claimed ? `background:${MEDAL_COLORS[claimed - 1]}` : '' }, m.icon),
              h('div', { class: 'grow' },
                h('strong', null, m.name[lang]),
                h('p', { class: 'muted' }, `${m.goal[lang]}: ${m.value()} / ${nextT}`),
                bar(Math.min(m.value(), nextT), nextT),
                h('div', { class: 'tiers' }, [0, 1, 2].map((i) => h('span', { class: `tier${i < claimed ? ' got' : ''}`, style: i < claimed ? `background:${MEDAL_COLORS[i]}` : '' }, '●'))),
              ),
              tier > claimed
                ? h('button', { class: 'btn primary', onclick: () => { const s = claimMedal(m.id); Sfx.coin(); toast(`+${s} ⭐`); render(); } }, L(`Reclamar +${MEDAL_STARS[claimed]} ⭐`, `Claim +${MEDAL_STARS[claimed]} ⭐`))
                : null,
            );
          }),
        ),
      ),
    );
  };
  render();
}

export function topBar(title: string, onBack: () => void, extra?: Node): HTMLElement {
  return h('div', { class: 'topbar' },
    h('button', { class: 'icon-btn', 'data-back': '', 'aria-label': L('Atrás', 'Back'), onclick: onBack }, '←'),
    h('h1', null, title),
    extra ?? h('span', { class: 'star-pill' }, `⭐ ${Store.get().stars}`),
  );
}
