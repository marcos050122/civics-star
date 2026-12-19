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
export function modal(content: Node, opts: { onClose?: () => void; wide?: boolean } = {}): () => void {
  const close = () => {
    back.classList.add('out');
    setTimeout(() => back.remove(), 180);
    window.removeEventListener('keydown', onKey);
    opts.onClose?.();
  };
  const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
  const box = h('div', { class: `modal${opts.wide ? ' wide' : ''}`, role: 'dialog', 'aria-modal': 'true' }, content);
  const back = h('div', { class: 'modal-back', onclick: (e: Event) => e.target === back && close() }, box);
  document.body.appendChild(back);
  window.addEventListener('keydown', onKey);
  return close;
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
