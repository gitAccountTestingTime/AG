import { h, formatDate } from '../ui.js';
import { SHOP_ITEMS, TIERS, RARITIES, SHOP_RULES } from '../../data/shop.js';
import { QUIPS } from '../../data/dialogue.js';
import { formatText } from '../text.js';
import { baseVars } from '../flows.js';
import { buyItem, drawFromBag, redeemPurchase, useTracker, undoTrackerUse } from '../shopFlows.js';
import { itemInfo, drawInfo, trackerBalances, formatAmount } from '../shop.js';
import { speakerLine, pick } from './common.js';

let view = 'wares';

export function renderShop(app) {
  const { store } = app;
  const t = store.totals;
  const pending = store.save.purchases.filter((p) => p.status === 'purchased');
  const body = h('div', { class: 'shop-body' });
  const tabs = h('div', { class: 'chips', role: 'group', 'aria-label': 'Shop sections' });
  const quip = pick(QUIPS.shopVisit, (store.save.purchases.length * 0.37 + 0.11) % 1);
  const root = h('section', { class: 'screen-shop' },
    h('h1', { class: 'screen-title', text: "Dolgrim's Shop" }),
    h('div', { class: 'shop-balance' },
      h('span', {}, 'Available ', h('strong', { text: `⭐ ${t.available}` })),
      h('span', { class: 'muted small', text: `Total Earned ${t.earned}. Spending never lowers your rank.` }),
    ),
    speakerLine('dolgrim', quip.mood, formatText(quip.text, baseVars(store))),
    tabs,
    body,
  );

  const sections = [
    ['wares', '🏷️ Wares'],
    ['bag', '🎒 Grab Bag'],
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
    body.replaceChildren(view === 'bag' ? bagView(store) : view === 'vault' ? vaultView(store) : view === 'tracker' ? trackerView(store) : waresView(store));
  };
  fill();
  return root;
}

function waresView(store) {
  const available = store.totals.available;
  const wrap = h('div', {});
  for (const tier of TIERS) {
    const items = SHOP_ITEMS.filter((i) => i.tier === tier.id);
    if (items.length === 0) continue;
    wrap.append(h('h2', { class: 'section-title', text: tier.label }));
    for (const item of items) {
      const info = itemInfo(item, store.save, available);
      const label = info.soldOut ? 'Sold out' : info.affordable ? 'Buy' : `Need ${item.cost - available} more`;
      wrap.append(h('article', { class: 'slip ware' },
        h('div', { class: 'ware-icon', 'aria-hidden': 'true', text: item.icon ?? '🎁' }),
        h('div', { class: 'ware-main' },
          h('h3', { class: 'slip-title', text: item.title }),
          h('p', { class: 'slip-meta', text: item.description }),
          h('div', { class: 'slip-badges' },
            h('span', { class: 'badge badge-points', text: `⭐ ${item.cost}` }),
            info.remaining != null ? h('span', { class: 'badge badge-rank', text: `${info.remaining} left` }) : null,
          ),
        ),
        h('button', { type: 'button', class: 'btn btn-primary', text: label, disabled: !info.canBuy, onclick: () => buyItem(store, item) }),
      ));
    }
  }
  return wrap;
}

function bagView(store) {
  const rules = store.shop?.rules ?? SHOP_RULES;
  const info = drawInfo(store.save, rules, store.clock(), store.totals.available);
  const totalWeight = RARITIES.reduce((sum, r) => sum + r.weight, 0);
  const label = info.reason === 'limit'
    ? "That's all for today"
    : info.reason === 'insufficient' ? `Need ${rules.drawCost - store.totals.available} more` : `Draw for ${rules.drawCost}`;
  return h('div', { class: 'slip bag-panel' },
    h('div', { class: 'bag-art', 'aria-hidden': 'true', text: '🎒' }),
    h('h2', { class: 'slip-title', text: 'The Grab Bag' }),
    h('p', { text: `Pay ${rules.drawCost} Available points and pull a random prize. On average the bag is a better deal than the wares, but luck decides.` }),
    h('ul', { class: 'odds' }, RARITIES.map((r) =>
      h('li', { style: { '--rarity-color': r.color }, text: `${r.emoji} ${r.label}: ${Math.round((r.weight / totalWeight) * 100)}%` }))),
    h('p', { class: 'muted small', text: `A Rare or better is guaranteed after ${rules.pityAfter} pulls without one (${info.pityLeft} to go).` }),
    rules.dailyDrawLimit > 0 ? h('p', { class: 'muted small', text: `Pulls today: ${info.todayCount} of ${rules.dailyDrawLimit}` }) : null,
    h('button', { type: 'button', class: 'btn btn-primary', text: label, disabled: info.reason === 'insufficient', onclick: () => drawFromBag(store) }),
  );
}

function trackerView(store) {
  const trackers = store.shop?.trackers ?? [];
  const balances = trackerBalances(store.save, trackers);
  const active = trackers.filter((t) => balances[t.id].added > 0);
  if (active.length === 0) {
    return h('div', { class: 'empty' }, speakerLine('dolgrim', 'neutral', 'Nothing on your Tracker yet. Art supplies, snacks, massage time and the like land here when you buy or pull them.'));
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
    ...store.save.purchases.filter((p) => p.credit && byId.has(p.credit.tracker)).map((p) => ({ kind: 'add', at: p.at, tracker: byId.get(p.credit.tracker), amount: p.credit.amount, title: p.title })),
    ...(store.save.uses ?? []).filter((u) => byId.has(u.tracker)).map((u) => ({ kind: 'use', at: u.at, tracker: byId.get(u.tracker), amount: u.amount, use: u })),
  ].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)).slice(0, 8);
  const rows = log.map((e) => h('li', { class: 'tracker-log-row' },
    h('span', { class: 'tracker-log-text', text: e.kind === 'add'
      ? `+ ${formatAmount(e.tracker, e.amount)} ${e.tracker.label} · ${formatDate(e.at)}`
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
    return h('div', { class: 'empty' }, speakerLine('dolgrim', 'neutral', 'Your Vault is empty. Rewards that need a seal from the Guild Master will wait here.'));
  }
  const entry = (p) => h('article', { class: `slip ${p.status === 'redeemed' ? 'slip-done' : ''}` },
    h('h3', { class: 'slip-title', text: p.title }),
    h('p', { class: 'slip-meta', text: p.description }),
    h('p', { class: 'slip-meta', text: `${p.source === 'draw' ? '🎒 Grab Bag' : '🏷️ Wares'} · ${formatDate(p.at)}${p.redeemedAt ? ` · Redeemed ${formatDate(p.redeemedAt)}` : ''}` }),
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
