import { Store } from '../core/store';

/** Texto en el idioma elegido. */
export const L = (es: string, en: string): string => (Store.get().settings.lang === 'en' ? en : es);
export const isEn = () => Store.get().settings.lang === 'en';

type Child = Node | string | number | false | null | undefined | Child[];
type Attrs = Record<string, unknown> & { class?: string; style?: string };

/** Crea un elemento: h('button', { class: 'btn', onclick }, 'Hola'). */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs | null = null, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (attrs)
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
      else if (k === 'html') el.innerHTML = String(v);
      else if (k in el && typeof v !== 'string') (el as unknown as Record<string, unknown>)[k] = v;
      else el.setAttribute(k, v === true ? '' : String(v));
    }
  append(el, children);
  return el;
}

function append(el: Node, children: Child[]) {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

export function clear(el: Element): void {
  while (el.firstChild) el.removeChild(el.firstChild);
}

/** Ventana encima de todo. Devuelve una función para cerrarla. */
/** Ventanas abiertas (la última arriba): el botón atrás de Android cierra primero la de arriba. */
const openModals: (() => void)[] = [];

/** Cierra la ventana de arriba. false si no había ninguna abierta. */
export function closeTopModal(): boolean {
  const close = openModals[openModals.length - 1];
  if (!close) return false;
  close();
  return true;
}

/** Quita todas las ventanas al cambiar de pantalla (sin avisar a nadie). */
export function dropAllModals(): void {
  openModals.length = 0;
  document.querySelectorAll('.modal-back').forEach((m) => m.remove());
  document.body.classList.remove('modal-open');
}

export interface ModalOpts {
  onClose?: () => void;
  wide?: boolean;
  /** título en la barra de arriba (junto al ✕) */
  title?: string | Node;
  /** botones fijos abajo (siempre visibles, sin tener que bajar) */
  footer?: Node | null;
  /** algo a la izquierda del título (p. ej. flechas ‹ ›) */
  lead?: Node | null;
}

export function modal(content: Node, opts: ModalOpts = {}): () => void {
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    const i = openModals.indexOf(close);
    if (i >= 0) openModals.splice(i, 1);
    back.classList.add('out');
    setTimeout(() => back.remove(), 200);
    if (!openModals.length) document.body.classList.remove('modal-open');
    window.removeEventListener('keydown', onKey);
    opts.onClose?.();
  };
  const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
  const head = h('div', { class: 'modal-head' },
    opts.lead ?? null,
    h('div', { class: 'modal-title' }, opts.title ?? ''),
    h('button', { class: 'modal-x', 'aria-label': L('Cerrar', 'Close'), onclick: () => close() }, '✕'),
  );
  const body = h('div', { class: 'modal-body' }, content);
  const foot = opts.footer ? h('div', { class: 'modal-foot' }, opts.footer) : null;
  const box = h('div', { class: `modal${opts.wide ? ' wide' : ''}`, role: 'dialog', 'aria-modal': 'true' }, head, body, foot);
  const back = h('div', { class: 'modal-back', onclick: (e: Event) => e.target === back && close() }, box);
  // en el teléfono es una hoja que sube desde abajo: deslizarla hacia abajo la cierra
  let y0 = -1;
  head.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; }, { passive: true });
  head.addEventListener('touchmove', (e) => {
    if (y0 < 0) return;
    const dy = Math.max(0, e.touches[0].clientY - y0);
    box.style.transform = `translateY(${dy}px)`;
  }, { passive: true });
  head.addEventListener('touchend', (e) => {
    if (y0 < 0) return;
    const dy = e.changedTouches[0].clientY - y0;
    y0 = -1;
    box.style.transform = '';
    if (dy > 90) close();
  });
  document.body.appendChild(back);
  document.body.classList.add('modal-open');
  window.addEventListener('keydown', onKey);
  openModals.push(close);
  return close;
}

/** Vuelve al principio de la pantalla (al pasar a otra pregunta). */
export function toTop(): void {
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  document.scrollingElement?.scrollTo?.(0, 0);
}

export function toast(text: string, ms = 2400): void {
  const t = h('div', { class: 'toast', role: 'status' }, text);
  document.body.appendChild(t);
  setTimeout(() => t.classList.add('out'), ms);
  setTimeout(() => t.remove(), ms + 300);
}

/** Lluvia de confeti (CSS, sin librerías). */
export function confetti(n = 70): void {
  const layer = h('div', { class: 'confetti', 'aria-hidden': 'true' });
  const colors = ['#b31942', '#ffffff', '#0a3161', '#ffc72e', '#2bb673', '#5fb8f0'];
  for (let i = 0; i < n; i++) {
    const p = h('i', {
      style: `left:${Math.random() * 100}%;background:${colors[i % colors.length]};animation-delay:${Math.random() * 0.6}s;animation-duration:${1.8 + Math.random() * 1.4}s;transform:rotate(${Math.random() * 360}deg)`,
    });
    layer.appendChild(p);
  }
  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 3800);
}

/** Barra de progreso. */
export function bar(value: number, max: number, cls = ''): HTMLElement {
  const pct = max ? Math.min(100, (value / max) * 100) : 0;
  return h('div', { class: `bar ${cls}`, role: 'progressbar', 'aria-valuenow': value, 'aria-valuemax': max }, h('span', { style: `width:${pct}%` }));
}

export const pct = (x: number) => `${Math.round(x * 100)}%`;
