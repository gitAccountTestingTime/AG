import { h, formatDate } from '../ui.js';
import { redeemPurchase, useTracker, undoTrackerUse } from '../shopFlows.js';
import { trackerBalances, formatAmount } from '../shop.js';

const SOURCES = { shop: '🏷️ Wares', draw: '🎒 Grab Bag', quest: '📜 Quest' };

let view = 'tracker';

// Everything the adventurer has earned, bought or pulled: running Tracker balances and the Vault.
export function renderRewards(app) {
  const { store } = app;
  const pending = store.save.purchases.filter((p) => p.status === 'purchased');
  const body = h('div', { class: 'rewards-body' });
  const tabs = h('div', { class: 'chips', role: 'group', 'aria-label': 'Reward sections' });
  const root = h('section', { class: 'screen-rewards' },
    h('h1', { class: 'screen-title', text: 'Your Rewards' }),
    tabs,
    body,
  );
  const sections = [
    ['tracker', '📒 Tracker'],
    ['vault', `📦 Vault${pending.length > 0 ? ` (${pending.length})` : ''}`],
  ];
  const fill = () => {
    tabs.replaceChildren(...sections.map(([key, label]) => h('button', {
      type: 'button',
      class: `chip ${view === key ? 'chip-on' : ''}`,
      'aria-pressed': String(view === key),
      text: label,
      onclick: () => { view = key; fill(); },
    })));
    body.replaceChildren(view === 'vault' ? vaultView(store) : trackerView(store));
  };
  fill();
  return root;
}

function emptyNote(text) {
  return h('div', { class: 'empty' }, h('p', { text }));
}

function trackerView(store) {
  const trackers = store.shop?.trackers ?? [];
  const balances = trackerBalances(store.save, trackers);
  const active = trackers.filter((t) => balances[t.id].added > 0);
  if (active.length === 0) {
    return emptyNote('Nothing on your Tracker yet. Art supplies, snacks, massage time and the like land here when you complete quests, buy them, or pull them from the Grab Bag.');
  }
  const byId = new Map(trackers.map((t) => [t.id, t]));
  const cards = active.map((t) => {
    const b = balances[t.id];
    return h('article', { class: 'slip tracker-card' },
      h('div', { class: 'ware-icon', 'aria-hidden': 'true', text: t.icon ?? '🎁' }),
      h('div', { class: 'ware-main' },
        h('h3', { class: 'slip-title', text: t.label }),
        h('p', { class: 'tracker-balance', text: t.unit === 'count' ? `${b.balance} left` : `${formatAmount(t, b.balance)} left` }),
        h('p', { class: 'slip-meta', text: `Earned ${formatAmount(t, b.added)} · Used ${formatAmount(t, b.used)}` }),
      ),
      h('button', { type: 'button', class: 'btn btn-primary', text: t.unit === 'count' ? 'Use one' : 'Use', disabled: b.balance <= 0, onclick: () => useTracker(store, t) }),
    );
  });

  // Recent activity: credits added and amounts used, newest first.
  const log = [
    ...store.save.purchases.filter((p) => p.credit && byId.has(p.credit.tracker)).map((p) => ({ kind: 'add', at: p.at, tracker: byId.get(p.credit.tracker), amount: p.credit.amount, source: p.source })),
    ...(store.save.uses ?? []).filter((u) => byId.has(u.tracker)).map((u) => ({ kind: 'use', at: u.at, tracker: byId.get(u.tracker), amount: u.amount, use: u })),
  ].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)).slice(0, 8);
  const rows = log.map((e) => h('li', { class: 'tracker-log-row' },
    h('span', { class: 'tracker-log-text', text: e.kind === 'add'
      ? `+ ${formatAmount(e.tracker, e.amount)} ${e.tracker.label} · ${SOURCES[e.source] ?? 'Reward'} · ${formatDate(e.at)}`
      : `\u2212 ${formatAmount(e.tracker, e.amount)} ${e.tracker.label} used · ${formatDate(e.at)}` }),
    e.kind === 'use'
      ? h('button', { type: 'button', class: 'btn btn-ghost btn-small', text: 'Undo', onclick: () => undoTrackerUse(store, e.tracker, e.use) })
      : null));
  return h('div', {},
    h('p', { class: 'muted small', text: 'Take from a balance whenever you use it. This is all on the honor system.' }),
    ...cards,
    h('h2', { class: 'section-title', text: 'Recent activity' }),
    h('ul', { class: 'tracker-log' }, rows),
  );
}

function vaultView(store) {
  const all = store.save.purchases.filter((p) => p.status !== 'banked').reverse();
  const ready = all.filter((p) => p.status === 'purchased');
  const used = all.filter((p) => p.status === 'redeemed');
  if (all.length === 0) {
    return emptyNote('Your Vault is empty. Bigger rewards that need a seal from the Guild Master will wait here.');
  }
  const entry = (p) => h('article', { class: `slip ${p.status === 'redeemed' ? 'slip-done' : ''}` },
    h('h3', { class: 'slip-title', text: p.title }),
    h('p', { class: 'slip-meta', text: p.description }),
    h('p', { class: 'slip-meta', text: `${SOURCES[p.source] ?? 'Reward'} · ${formatDate(p.at)}${p.redeemedAt ? ` · Redeemed ${formatDate(p.redeemedAt)}` : ''}` }),
    p.status === 'purchased'
      ? h('div', { class: 'slip-actions' }, h('button', { type: 'button', class: 'btn btn-primary', text: 'Redeem', onclick: () => redeemPurchase(store, p) }))
      : null);
  return h('div', {},
    ready.length > 0 ? h('h2', { class: 'section-title', text: 'Ready to redeem' }) : null,
    ...ready.map(entry),
    used.length > 0 ? h('h2', { class: 'section-title', text: 'Redeemed' }) : null,
    ...used.map(entry),
  );
}
