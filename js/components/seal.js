// Press-and-hold wax seal. Used for Guild Master verification when turning in a quest.
// Honor system: the point is the ritual, not security. Works with pointer and keyboard.

import { h } from '../ui.js';

export function createSeal({ onComplete, holdMs = 1500, label = 'Press and hold' } = {}) {
  const ring = h('div', { class: 'seal-ring' });
  const face = h('div', { class: 'seal-face', 'aria-hidden': 'true', text: '⚜' });
  const seal = h('button', { type: 'button', class: 'seal', 'aria-label': `${label} the seal` }, ring, face);
  const wrap = h('div', { class: 'seal-wrap' }, seal, h('p', { class: 'seal-label', text: label }));

  let startedAt = null;
  let raf = 0;
  let done = false;

  const setProgress = (p) => ring.style.setProperty('--p', String(p));

  const cancel = () => {
    if (done) return;
    startedAt = null;
    cancelAnimationFrame(raf);
    setProgress(0);
    seal.classList.remove('holding');
  };

  const tick = (ts) => {
    if (startedAt == null || done) return;
    const p = Math.min(1, (ts - startedAt) / holdMs);
    setProgress(p);
    if (p >= 1) {
      done = true;
      seal.classList.remove('holding');
      seal.classList.add('sealed');
      seal.disabled = true;
      navigator.vibrate?.(40);
      onComplete?.();
      return;
    }
    raf = requestAnimationFrame(tick);
  };

  const start = () => {
    if (done || startedAt != null) return;
    startedAt = performance.now();
    seal.classList.add('holding');
    raf = requestAnimationFrame(tick);
  };

  seal.addEventListener('pointerdown', (e) => {
    try {
      seal.setPointerCapture(e.pointerId);
    } catch {
      // Not every pointer can be captured; holding still works without it.
    }
    start();
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) seal.addEventListener(type, cancel);
  // Android long-press opens a context menu; also block text selection / drag.
  seal.addEventListener('contextmenu', (e) => e.preventDefault());
  seal.addEventListener('dragstart', (e) => e.preventDefault());
  seal.addEventListener('keydown', (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      e.preventDefault();
      start();
    }
  });
  seal.addEventListener('keyup', (e) => {
    if (e.key === ' ' || e.key === 'Enter') cancel();
  });
  seal.addEventListener('blur', cancel);

  return wrap;
}
