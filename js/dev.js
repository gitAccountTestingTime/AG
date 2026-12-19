// Developer panel, loaded only when the URL has ?dev=1. Lets you test time-gated content,
// points, and quest states without waiting. Never linked from the normal UI.

import { h, modal, toast } from './ui.js';
import { QUESTS } from '../data/quests.js';
import { validateQuests } from './quests.js';
import { SHOP } from '../data/shop.js';
import { validateShop } from './shop.js';
import { addLedger } from './ledger.js';
import { setOverride, getOverride } from './clock.js';

function pad(n) { return String(n).padStart(2, '0'); }
function toLocalInput(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function initDev(app, { rerender }) {
  const { store } = app;

  const apply = (date) => {
    setOverride(date);
    toast(date ? `Date set to ${date.toLocaleString()}` : 'Date override cleared');
    rerender();
  };

  const forceComplete = (id) => {
    const quest = QUESTS.find((q) => q.id === id);
    const save = structuredClone(store.save);
    const iso = store.clock().toISOString();
    save.quests[id] = { status: 'completed', acceptedAt: iso, completions: [iso] };
    addLedger(save, { type: 'earn', amount: quest.reward.points, source: `quest:${id}`, at: iso });
    store.replace(save);
    toast(`Completed ${id}`);
  };

  const resetQuest = (id) => {
    const save = structuredClone(store.save);
    delete save.quests[id];
    save.ledger = save.ledger.filter((e) => !e.source.endsWith(`:${id}`));
    save.ledger.forEach((e, i) => { e.id = `L${i + 1}`; });
    store.replace(save);
    toast(`Reset ${id}`);
  };

  const open = () => {
    const dateInput = h('input', { type: 'datetime-local', value: toLocalInput(getOverride() ?? store.clock()) });
    const points = h('input', { type: 'number', value: '5', min: '0', step: '1' });
    const select = h('select', {}, QUESTS.map((q) => h('option', { value: q.id, text: `${q.id} - ${q.title}` })));
    const report = h('pre', { class: 'dev-report' });
    const body = h('div', { class: 'dev-panel' },
      h('h3', { text: 'App date' }),
      dateInput,
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn', text: 'Set', onclick: () => dateInput.value && apply(new Date(dateInput.value)) }),
        h('button', { type: 'button', class: 'btn', text: 'Dec 24 2026', onclick: () => apply(new Date(2026, 11, 24, 9, 0)) }),
        h('button', { type: 'button', class: 'btn', text: 'Jan 10 2027', onclick: () => apply(new Date(2027, 0, 10, 9, 0)) }),
        h('button', { type: 'button', class: 'btn btn-ghost', text: 'Real time', onclick: () => apply(null) }),
      ),
      h('h3', { text: 'Points' }),
      h('div', { class: 'row' },
        points,
        h('button', { type: 'button', class: 'btn', text: 'Grant', onclick: () => { store.dispatch({ type: 'devGrant', amount: Number(points.value) || 0 }); toast('Points granted'); rerender(); } }),
      ),
      h('h3', { text: 'Quest' }),
      select,
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn', text: 'Force complete', onclick: () => forceComplete(select.value) }),
        h('button', { type: 'button', class: 'btn', text: 'Reset quest', onclick: () => resetQuest(select.value) }),
      ),
      h('h3', { text: 'Content' }),
      h('button', {
        type: 'button',
        class: 'btn',
        text: 'Validate quests',
        onclick: () => {
          const { errors, warnings } = validateQuests(QUESTS, SHOP.trackers);
          errors.push(...validateShop(SHOP).map((e) => `shop: ${e}`));
          report.textContent = `Errors (${errors.length}):\n${errors.join('\n') || '  none'}\n\nPlaceholders (${warnings.length}):\n${warnings.join('\n')}`;
        },
      }),
      report,
      h('h3', { text: 'Save' }),
      h('button', { type: 'button', class: 'btn btn-danger', text: 'Reset save (reload after)', onclick: () => { store.reset(); toast('Save reset'); } }),
    );
    modal({ title: 'Dev Panel', body, buttons: [{ label: 'Close', value: true, variant: 'primary' }] });
  };

  document.body.append(h('button', { type: 'button', class: 'dev-btn', text: 'DEV', onclick: open }));
}
