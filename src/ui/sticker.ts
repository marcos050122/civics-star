import { stickerArt } from '../data/stickerArt';
import type { Sticker } from '../data/stickers';
import { h } from './dom';

// Un sticker "vivo" como en Star Boy: emoji o dibujo SVG que se mueve según su
// carácter (los peces nadan, las banderas ondean...).

const artCache = new Map<string, string>();

function artUrl(art: string): string {
  let url = artCache.get(art);
  if (!url) {
    url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(stickerArt(art).svg)}`;
    artCache.set(art, url);
  }
  return url;
}

export function stickerEl(s: Sticker, opts: { size?: number; hidden?: boolean; gold?: boolean; still?: boolean } = {}): HTMLElement {
  const size = opts.size ?? 64;
  const inner = s.art
    ? h('img', { src: artUrl(s.art), alt: '', draggable: false, style: `max-width:${size * (s.art.startsWith('bandera') ? 1.25 : 1)}px;max-height:${size}px` })
    : h('span', { class: 'emoji', style: `font-size:${size * 0.82}px` }, s.emoji ?? '⭐');
  const cls = ['sticker', opts.hidden ? 'hidden' : '', opts.gold ? 'gold' : '', opts.hidden || opts.still ? '' : `m-${s.motion}`, `r-${s.rarity}`];
  return h('div', { class: cls.filter(Boolean).join(' '), style: `--s:${size}px`, 'aria-label': opts.hidden ? '?' : s.name }, h('div', { class: 'inner' }, inner));
}
