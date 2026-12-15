// Visual-novel style dialogue overlay.
// playDialogue(lines, vars, { settings }) resolves with the value of a chosen option (or null).
// Tap the box to finish typing, then tap again to advance. "Skip" jumps to the next choice or the end.

import { h, overlayRoot, wait } from './ui.js';
import { formatText } from './text.js';
import { CHARACTERS } from '../data/characters.js';
import { navigate } from './router.js';
import { prefersReducedMotion } from './effects.js';

const SPEED_MS = { slow: 45, normal: 22, fast: 8, instant: 0 };

export function charDelay(settings) {
  if (prefersReducedMotion(settings)) return 0;
  return SPEED_MS[settings?.textSpeed] ?? SPEED_MS.normal;
}

function portrait(who, mood) {
  const char = CHARACTERS[who] ?? CHARACTERS.narrator;
  const src = char.images?.[mood];
  if (src) return h('img', { class: 'portrait-img', src, alt: '' });
  return h('span', { class: 'portrait-emoji', 'aria-hidden': 'true', text: char.emoji?.[mood] ?? char.emoji?.neutral ?? '🙂' });
}

export async function playDialogue(lines, vars = {}, { settings } = {}) {
  const delay = charDelay(settings);
  const backdrop = h('div', { class: 'dialog-backdrop' });
  const spotlight = h('div', { class: 'spotlight', hidden: true });
  const portraitBox = h('div', { class: 'dialog-portrait' });
  const nameEl = h('div', { class: 'dialog-name' });
  const textEl = h('p', { class: 'dialog-text', 'aria-live': 'polite' });
  const choicesEl = h('div', { class: 'dialog-choices' });
  const hint = h('span', { class: 'dialog-hint', text: '▼' });
  const skipBtn = h('button', { type: 'button', class: 'dialog-skip', text: 'Skip' });
  const box = h('div', { class: 'dialog-box', role: 'dialog', 'aria-label': 'Dialogue', tabindex: '0' }, nameEl, skipBtn, textEl, choicesEl, hint);
  const stage = h('div', { class: 'dialog-stage' }, portraitBox, box);
  backdrop.append(spotlight, stage);
  overlayRoot().append(backdrop);
  const previous = document.activeElement;
  box.focus();

  let finishTyping = null; // set while a line is typing
  let advance = null; // set while waiting for a tap
  let skipping = false;

  const onSkip = () => {
    skipping = true;
    finishTyping?.();
    advance?.();
  };
  skipBtn.addEventListener('click', (e) => { e.stopPropagation(); onSkip(); });
  const onBoxActivate = () => {
    if (finishTyping) finishTyping();
    else advance?.();
  };
  // Tap anywhere on the overlay to advance. The Skip button and choice buttons stop propagation.
  backdrop.addEventListener('click', onBoxActivate);
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onBoxActivate();
    } else if (e.key === 'Escape') onSkip();
  });

  const place = async (selector) => {
    spotlight.hidden = true;
    stage.classList.remove('dialog-top');
    if (!selector) return;
    const target = document.querySelector(selector);
    if (!target) return;
    const rect = target.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const pad = 6;
    spotlight.style.setProperty('top', `${rect.top - pad}px`);
    spotlight.style.setProperty('left', `${rect.left - pad}px`);
    spotlight.style.setProperty('width', `${rect.width + pad * 2}px`);
    spotlight.style.setProperty('height', `${rect.height + pad * 2}px`);
    spotlight.hidden = false;
    if (rect.top + rect.height / 2 > window.innerHeight * 0.5) stage.classList.add('dialog-top');
  };

  let result = null;
  try {
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const char = CHARACTERS[line.who] ?? CHARACTERS.narrator;
      if (line.go) {
        navigate(line.go);
        await wait(80);
      }
      await place(line.highlight);
      portraitBox.replaceChildren(portrait(line.who, line.mood));
      portraitBox.classList.toggle('hidden', line.who === 'narrator');
      nameEl.textContent = char.short;
      nameEl.hidden = line.who === 'narrator';
      choicesEl.replaceChildren();
      hint.hidden = true;
      const full = formatText(line.text, { ...vars, ...(line.vars ?? {}) });

      // Type the line.
      textEl.textContent = '';
      if (delay === 0 || skipping) {
        textEl.textContent = full;
      } else {
        await new Promise((resolve) => {
          let shown = 0;
          const chars = Array.from(full);
          const timer = setInterval(() => {
            shown += 1;
            textEl.textContent = chars.slice(0, shown).join('');
            if (shown >= chars.length) done();
          }, delay);
          const done = () => {
            clearInterval(timer);
            finishTyping = null;
            textEl.textContent = full;
            resolve();
          };
          finishTyping = done;
        });
      }

      if (line.choices) {
        skipping = false; // never skip past a choice
        result = await new Promise((resolve) => {
          line.choices.forEach((choice, index) => {
            const btn = h('button', { type: 'button', class: 'btn btn-primary', text: choice.label, onclick: (e) => { e.stopPropagation(); resolve(choice.value); } });
            choicesEl.append(btn);
            if (index === 0) btn.focus();
          });
        });
        choicesEl.replaceChildren();
        continue;
      }

      if (skipping) continue;
      hint.hidden = false;
      await new Promise((resolve) => { advance = () => { advance = null; resolve(); }; });
    }
  } finally {
    backdrop.remove();
    if (previous instanceof HTMLElement) previous.focus();
  }
  return result;
}
