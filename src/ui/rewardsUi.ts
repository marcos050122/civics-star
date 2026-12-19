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

/** El sticker en inglés: cómo se escribe, cómo suena y una frase corta (nivel A1). */
function englishBlock(s: Sticker): HTMLElement | null {
  const en = stickerEn(s.id);
  if (!en) return null;
  const letters = en.word.replace(/[^A-Za-z]/g, '').toUpperCase().split('');
  const letterEls = letters.map((c) => h('span', { class: 'letter' }, c));
  const lineWords = words(en.line);
  const chips = lineWords.map((w) => h('button', { class: 'word', lang: 'en', onclick: () => void speakWord(w) }, w));
  return h('div', { class: 'en-block' },
    h('p', { class: 'en-head' }, L('🔤 En inglés', '🔤 In English')),
    h('button', { class: 'en-word', lang: 'en', onclick: () => void speakWord(en.word) }, en.word, h('span', null, ' 🔊')),
    h('p', { class: 'en-say' }, L('Se dice: ', 'Sounds like: '), h('b', null, en.say)),
    h('div', { class: 'letters', 'aria-label': L('Deletreo', 'Spelling') }, letterEls),
    h('div', { class: 'row en-btns' },
      h('button', { class: 'btn ghost small', onclick: () => void speakWord(en.word) }, L('🐢 Escuchar', '🐢 Listen')),
      h('button', { class: 'btn ghost small', onclick: () => void speakLetters(letters, (i) => letterEls.forEach((el, j) => el.classList.toggle('on', j === i))) }, L('🔤 Deletrear', '🔤 Spell it')),
    ),
    h('div', { class: 'say-line' },
      h('div', { class: 'words' }, chips),
      h('p', { class: 'a-es' }, s.fact),
      h('div', { class: 'row say-btns' },
        h('button', { class: 'btn ghost small', onclick: () => void speak(en.line, 'en-US', 'a1') }, L('🐢 Frase despacio', '🐢 Slow sentence')),
        h('button', { class: 'btn ghost small', onclick: () => void speakWords(lineWords, (i) => chips.forEach((c, j) => c.classList.toggle('on', j === i))) }, L('👆 Palabra por palabra', '👆 Word by word')),
      ),
    ),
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
      h('p', { class: 'eyebrow' }, L('¡Sticker nuevo!', 'New sticker!')),
      stickerEl(s, { size: 150 }),
      h('h2', null, s.name),
      h('p', { class: 'rarity', style: `color:${RARITY_INFO[s.rarity].css}` }, RARITY_INFO[s.rarity].name),
      h('p', { class: 'fact' }, s.fact),
      stickerEn(s.id) ? h('p', { class: 'en-mini', lang: 'en' }, L('🔤 En inglés: ', '🔤 In English: '), h('b', null, stickerEn(s.id)!.word), h('span', { class: 'muted' }, ` · ${L('se dice', 'sounds like')} ${stickerEn(s.id)!.say}`)) : null,
      h('p', { class: 'talk' }, L('💬 Pregúntale a tu hijo: ¿ya tiene este sticker en Star Boy?', '💬 Ask your child: do they have this sticker in Star Boy?')),
      gain.opened.map((c) => h('p', { class: 'opened' }, L(`📖 ¡Se abrió la página "${c.name}"!`, `📖 New page unlocked: "${c.name}"!`))),
      h('button', { class: 'btn primary big', onclick: () => close() }, L('¡Genial!', 'Awesome!')),
    ),
    {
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
    h('div', { class: 'center' }, h('h2', null, L('¡Un regalo!', 'A gift!')), h('p', null, L('Por estudiar 5 sesiones. Tócalo para abrirlo.', 'For studying 5 sessions. Tap to open.')), box),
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

function stickerDetail(s: Sticker, refresh: () => void) {
  const have = owns(s.id);
  const stars = Store.get().stars;
  const gold = isGold(s.id);
  let close = () => {};
  const content = h(
    'div',
    { class: 'center' },
    stickerEl(s, { size: 150, hidden: !have, gold }),
    h('h2', null, have ? s.name : '???'),
    h('p', { class: 'rarity', style: `color:${RARITY_INFO[s.rarity].css}` }, RARITY_INFO[s.rarity].name, gold ? ' · ✨ ' + L('Dorado', 'Golden') : ''),
    have ? h('p', { class: 'fact' }, s.fact) : null,
    have ? h('button', { class: 'btn ghost', onclick: () => void speak(`${s.name}. ${s.fact}`, 'es-US') }, L('🔊 Escuchar el dato', '🔊 Hear the fact')) : null,
    have ? englishBlock(s) : null,
    !have && s.rarity === 'legendario'
      ? h('p', { class: 'muted' }, L('Se gana al completar una página del álbum.', 'Earned by completing an album page.'))
      : null,
    !have && s.rarity !== 'legendario'
      ? h('button', {
          class: 'btn primary big', disabled: stars < s.cost,
          onclick: () => {
            const gain = buySticker(s);
            close();
            if (gain) celebrate(gain, refresh);
          },
        }, stars >= s.cost ? L(`Conseguir por ${s.cost} ⭐`, `Get it for ${s.cost} ⭐`) : L(`Faltan ${s.cost - stars} ⭐`, `${s.cost - stars} ⭐ to go`))
      : null,
    have && !gold
      ? h('button', {
          class: 'btn gold', disabled: stars < GOLD_COST[s.rarity],
          onclick: () => {
            if (makeGold(s)) {
              Sfx.fanfare();
              confetti(40);
              close();
              refresh();
              toast(L(`✨ ¡${s.name} ahora es dorado!`, `✨ ${s.name} is now golden!`));
            }
          },
        }, L(`✨ Hacerlo dorado (${GOLD_COST[s.rarity]} ⭐)`, `✨ Make it golden (${GOLD_COST[s.rarity]} ⭐)`))
      : null,
  );
  close = modal(content, { onClose: stopSpeech });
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
        h('button', { class: `slot${owns(s.id) ? ' have' : ''}`, onclick: () => stickerDetail(s, render) },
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
        h('p', { class: 'muted center' }, L(`Los mismos stickers de Star Boy · ${total} conseguidos`, `Same stickers as Star Boy · ${total} collected`)),
        h('p', { class: 'muted center small' }, L('🔤 Toca un sticker para aprender cómo se dice y se escribe en inglés.', '🔤 Tap a sticker to learn it in English.')),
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
