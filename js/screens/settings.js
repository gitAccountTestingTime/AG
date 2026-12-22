import { h, toast, confirmModal, modal } from '../ui.js';
import { navigate } from '../router.js';
import { encodeSave, decodeSave, summarizeSave } from '../saveScroll.js';
import { RANKS } from '../../data/ranks.js';
import { GUILD } from '../../data/guild.js';
import { awardPoints } from '../flows.js';

export const APP_VERSION = '1.0.0-mvp';

function downloadScroll(store) {
  const text = encodeSave(store.save);
  const blob = new Blob([text], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: `side-quest-society-${new Date().toISOString().slice(0, 10)}.txt` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Paste-a-scroll importer. Used in Settings and on the damaged-save screen.
export function importPanel(store, { onImported } = {}) {
  const input = h('textarea', { class: 'scroll-box', rows: '4', placeholder: 'Paste a Save Scroll here (starts with SQS1:)', 'aria-label': 'Save Scroll to import' });
  const message = h('p', { class: 'muted', role: 'status' });
  const read = async () => {
    const result = decodeSave(input.value);
    if (!result.ok) {
      message.textContent = result.error;
      message.classList.add('error');
      return;
    }
    message.classList.remove('error');
    message.textContent = '';
    const s = summarizeSave(result.save, RANKS);
    const ok = await confirmModal(
      'Load this scroll?',
      `${s.name}${s.party ? ` of ${s.party}` : ''} · ${s.rank} rank · ${s.earned} points earned · ${s.completed} quests completed.\n\nThis will replace the progress on this device.`,
      { yes: 'Load it', danger: true },
    );
    if (!ok) return;
    store.replace(result.save);
    input.value = '';
    toast('Save Scroll loaded.');
    onImported?.();
  };
  return h('div', { class: 'import-panel' }, input, h('button', { type: 'button', class: 'btn', text: 'Read scroll', onclick: read }), message);
}

export function renderSettings(app) {
  const { store } = app;
  const s = store.save.settings;
  const set = (key, value) => store.dispatch({ type: 'setSetting', key, value });

  const speeds = [['slow', 'Slow'], ['normal', 'Normal'], ['fast', 'Fast'], ['instant', 'Instant']];
  const speedGroup = h('div', { class: 'chips', role: 'radiogroup', 'aria-label': 'Text speed' }, speeds.map(([value, label]) =>
    h('button', {
      type: 'button',
      role: 'radio',
      class: `chip ${s.textSpeed === value ? 'chip-on' : ''}`,
      'aria-checked': String(s.textSpeed === value),
      text: label,
      onclick: () => { set('textSpeed', value); navigate('#/settings'); },
    })));

  const motion = h('input', { type: 'checkbox', id: 'opt-motion', checked: s.reducedMotion ? true : null });
  motion.addEventListener('change', () => { set('reducedMotion', motion.checked); document.documentElement.classList.toggle('reduce-motion', motion.checked); });

  const scrollOut = h('textarea', { class: 'scroll-box', rows: '3', readonly: true, 'aria-label': 'Your Save Scroll' });
  scrollOut.value = encodeSave(store.save);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(scrollOut.value);
      toast('Save Scroll copied.');
    } catch {
      scrollOut.focus();
      scrollOut.select();
      toast('Select and copy the text manually.');
    }
  };

  const retire = async () => {
    const choice = await modal({
      title: 'Retire from the Guild?',
      body: 'This erases all progress on this device. Save a Save Scroll first if you might want it back.',
      buttons: [
        { label: 'Cancel', value: 'cancel', variant: 'ghost' },
        { label: 'Download scroll first', value: 'download' },
        { label: 'Retire', value: 'retire', variant: 'danger' },
      ],
    });
    if (choice === 'download') {
      downloadScroll(store);
      toast('Scroll downloaded. Retire again when ready.');
      return;
    }
    if (choice !== 'retire') return;
    if (!(await confirmModal('Are you really sure?', 'There is no undo. Your adventurer will be erased.', { yes: 'Yes, retire', danger: true }))) return;
    app.onReset();
  };

  return h('section', { class: 'screen-settings' },
    h('h1', { class: 'screen-title', text: 'Settings' }),
    store.storageOk ? null : h('p', { class: 'warning', text: 'Progress cannot be saved in this browser right now (private mode or full storage). Use the Save Scroll below to keep your progress.' }),
    h('h2', { class: 'section-title', text: 'Dialogue' }),
    h('p', { class: 'muted', text: 'Text speed' }),
    speedGroup,
    h('label', { class: 'check', for: 'opt-motion' }, motion, ' Reduce motion (no confetti or shaking)'),
    h('h2', { class: 'section-title', text: 'Save Scroll' }),
    h('p', { class: 'muted', text: 'A Save Scroll is a backup of your progress. Keep one somewhere safe, and use it to move to another device.' }),
    scrollOut,
    h('div', { class: 'row' },
      h('button', { type: 'button', class: 'btn', text: 'Copy', onclick: copy }),
      h('button', { type: 'button', class: 'btn', text: 'Download', onclick: () => downloadScroll(store) }),
    ),
    h('h3', { class: 'section-title', text: 'Load a scroll' }),
    importPanel(store, { onImported: () => navigate('#/board') }),
    h('h2', { class: 'section-title', text: 'Guild Office' }),
    h('div', { class: 'row' },
      h('button', { type: 'button', class: 'btn', text: 'Replay tutorial', onclick: () => app.replayTutorial() }),
      h('button', { type: 'button', class: 'btn', text: 'Award bonus points', onclick: () => awardPoints(store) }),
      h('button', { type: 'button', class: 'btn btn-danger', text: 'Retire from the Guild', onclick: retire }),
    ),
    h('p', { class: 'muted small', text: `${GUILD.name} · version ${APP_VERSION}` }),
  );
}
