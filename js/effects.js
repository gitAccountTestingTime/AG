// Visual effects. All of them respect the reduced-motion setting and the OS preference.

import { h, overlayRoot } from './ui.js';

export function prefersReducedMotion(settings) {
  if (settings?.reducedMotion) return true;
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function countUp(el, from, to, ms, settings) {
  const format = (n) => (Number.isInteger(to) && Number.isInteger(from) ? String(Math.round(n)) : n.toFixed(1));
  if (prefersReducedMotion(settings) || from === to) {
    el.textContent = format(to);
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const start = performance.now();
    const tick = (nowTs) => {
      const t = Math.min(1, (nowTs - start) / ms);
      el.textContent = format(from + (to - from) * (1 - (1 - t) ** 3));
      if (t < 1) requestAnimationFrame(tick);
      else resolve();
    };
    requestAnimationFrame(tick);
  });
}

export function shake(el, settings) {
  if (prefersReducedMotion(settings)) return;
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
}

const COLORS = ['#f0c040', '#e85d75', '#7fd6e8', '#9be37f', '#c77dff', '#ffffff'];

export function confetti(settings, { count = 90, ms = 2200 } = {}) {
  if (prefersReducedMotion(settings)) return;
  const canvas = h('canvas', { class: 'confetti' });
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  overlayRoot().append(canvas);
  const ctx = canvas.getContext('2d');
  const pieces = Array.from({ length: count }, () => ({
    x: canvas.width / 2 + (Math.random() - 0.5) * 120,
    y: canvas.height * 0.45,
    vx: (Math.random() - 0.5) * 12,
    vy: -Math.random() * 12 - 4,
    size: 5 + Math.random() * 6,
    rot: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.4,
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
  }));
  const start = performance.now();
  const frame = (nowTs) => {
    const elapsed = nowTs - start;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of pieces) {
      p.vy += 0.35;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.max(0, 1 - elapsed / ms);
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      ctx.restore();
    }
    if (elapsed < ms) requestAnimationFrame(frame);
    else canvas.remove();
  };
  requestAnimationFrame(frame);
}
