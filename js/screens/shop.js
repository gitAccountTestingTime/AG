import { h } from '../ui.js';
import { SHOP_ITEMS, TIERS, RARITIES, SHOP_RULES } from '../../data/shop.js';
import { QUIPS } from '../../data/dialogue.js';
import { formatText } from '../text.js';
import { baseVars } from '../flows.js';
import { buyItem, drawFromBag } from '../shopFlows.js';
import { itemInfo, drawInfo } from '../shop.js';
import { speakerLine, pick } from './common.js';

let view = 'wares';

export function renderShop(app) {
  const { store } = app;
  const t = store.totals;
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
  ];
  const fill = () => {
    tabs.replaceChildren(...sections.map(([key, label]) => h('button', {
      type: 'button',
      class: `chip ${view === key ? 'chip-on' : ''}`,
      'aria-pressed': String(view === key),
      text: label,
      onclick: () => { view = key; fill(); },
    })));
    body.replaceChildren(view === 'bag' ? bagView(store) : waresView(store));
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
