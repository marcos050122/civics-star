import { Store } from './store';

// Sonidos cortos hechos con el sintetizador del navegador (cero archivos).
let ctx: AudioContext | undefined;

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.18) {
  ctx ??= new AudioContext();
  const t = ctx.currentTime + start;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

const on = () => Store.get().settings.sound;

export const Sfx = {
  right() {
    if (!on()) return;
    tone(660, 0, 0.12);
    tone(990, 0.09, 0.18);
  },
  wrong() {
    if (!on()) return;
    tone(220, 0, 0.2, 'triangle', 0.15);
  },
  coin() {
    if (!on()) return;
    tone(988, 0, 0.08, 'square', 0.08);
    tone(1319, 0.07, 0.22, 'square', 0.08);
  },
  fanfare() {
    if (!on()) return;
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.3, 'triangle', 0.14));
  },
};
