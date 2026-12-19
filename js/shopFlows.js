// Shop interactions: buying wares, pulling from the Grab Bag, redeeming Vault items, and using Tracker balances.

import { h, confirmModal, modal, overlayRoot, toast, wait } from './ui.js';
import { confetti, prefersReducedMotion, shake } from './effects.js';
import { say, baseVars, verifySeal } from './flows.js';
import { DIALOGUE, QUIPS } from '../data/dialogue.js';
import { formatText } from './text.js';
import { drawInfo, trackerBalances, formatAmount } from './shop.js';
import { pick, speakerLine } from './screens/common.js';

export async function buyItem(store, item) {
  const available = store.totals.available;
  const ok = await confirmModal(
    `Buy ${item.title}?`,
    `This costs ${item.cost} Available points. You will have ${available - item.cost} left.`,
    { yes: `Buy for ${item.cost}`, no: 'Not now' },
  );
  if (!ok) return false;
  const result = store.dispatch({ type: 'buy', id: item.id });
  if (!result.ok) {
    toast(result.message);
    return false;
  }
  await say(store, [pick(QUIPS.shopBought)]);
  return true;
}

function trackerNote(store, credit) {
  const tracker = store.shop.trackers.find((t) => t.id === credit.tracker);
  return tracker ? `Added to your Tracker: ${tracker.label} +${formatAmount(tracker, credit.amount)}.` : 'Added to your Tracker.';
}

// Shows the pull animation and the prize. Resolves 'again' or 'done'.
function revealPrize(store, event) {
  return new Promise((resolve) => {
    const settings = store.save.settings;
    const { purchase, rarity } = event;
    const stage = h('div', { class: 'draw-stage', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Grab Bag pull' },
      h('div', { class: 'draw-bag', 'aria-hidden': 'true', text: '🎒' }),
      h('p', { class: 'draw-hint', text: 'Dolgrim rummages in the bag...' }),
    );
    const backdrop = h('div', { class: 'modal-backdrop seal-backdrop' }, stage);
    overlayRoot().append(backdrop);
    shake(stage, settings);

    const finish = (value) => { backdrop.remove(); resolve(value); };
    const show = () => {
      const line = pick(QUIPS.drawReaction[rarity.id] ?? QUIPS.drawReaction.common);
      const info = drawInfo(store.save, store.shop.rules, store.clock(), store.totals.available);
      const again = h('button', {
        type: 'button',
        class: 'btn btn-primary',
        text: info.canDraw ? `Draw again (${store.shop.rules.drawCost})` : 'Draw again',
        disabled: !info.canDraw,
        onclick: () => finish('again'),
      });
      const done = h('button', { type: 'button', class: 'btn btn-ghost', text: 'Done', onclick: () => finish('done') });
      stage.replaceChildren(
        h('div', { class: 'prize-card', style: { '--rarity-color': rarity.color } },
          h('div', { class: 'prize-rarity', text: `${rarity.emoji} ${rarity.label}${event.pity ? ' (guaranteed)' : ''}` }),
          h('h2', { class: 'prize-title', text: purchase.title }),
          h('p', { text: purchase.description }),
          h('p', { class: 'muted small', text: purchase.credit ? trackerNote(store, purchase.credit) : 'Added to your Vault.' }),
        ),
        speakerLine('dolgrim', line.mood, formatText(line.text, baseVars(store))),
        h('div', { class: 'row prize-actions' }, again, done),
        ...(!info.canDraw && info.reason === 'limit' ? [h('p', { class: 'muted small', text: 'That is all the pulls for today.' })] : []),
      );
      if (rarity.id === 'rare' || rarity.id === 'legendary') confetti(settings, { count: rarity.id === 'legendary' ? 160 : 70 });
      (info.canDraw ? again : done).focus();
    };
    wait(prefersReducedMotion(settings) ? 300 : 1300).then(show);
  });
}

export async function drawFromBag(store) {
  const { rules } = store.shop;
  const first = drawInfo(store.save, rules, store.clock(), store.totals.available);
  if (first.reason === 'limit') {
    await say(store, DIALOGUE.drawLimit);
    return;
  }
  if (first.reason === 'insufficient') {
    toast(`A pull costs ${rules.drawCost} Available points.`);
    return;
  }
  const ok = await confirmModal(
    'Reach into the Grab Bag?',
    `A pull costs ${rules.drawCost} Available points. You will have ${store.totals.available - rules.drawCost} left.`,
    { yes: `Draw for ${rules.drawCost}`, no: 'Not now' },
  );
  if (!ok) return;

  for (;;) {
    const result = store.dispatch({ type: 'draw' });
    if (!result.ok) {
      toast(result.message);
      return;
    }
    const event = result.events.find((e) => e.type === 'draw');
    const next = await revealPrize(store, event);
    if (next !== 'again') return;
  }
}

export async function redeemPurchase(store, purchase) {
  await say(store, DIALOGUE.redeemVerify);
  const verified = await verifySeal(store, purchase.title, {
    doneText: 'The Guild Master has sealed the reward. The device is back in your hands, adventurer.',
    doneButton: 'Reward Claimed!',
  });
  if (!verified) {
    await say(store, DIALOGUE.redeemCancelled);
    return false;
  }
  const result = store.dispatch({ type: 'redeem', id: purchase.id });
  if (!result.ok) {
    toast(result.message);
    return false;
  }
  await say(store, DIALOGUE.redeemDone);
  return true;
}

// Honor system: no seal. Counts use a simple confirm; dollars and minutes ask how much.
export async function useTracker(store, tracker) {
  const balance = trackerBalances(store.save, store.shop.trackers)[tracker.id].balance;
  let amount = 1;
  if (tracker.unit === 'count') {
    const ok = await confirmModal(
      `Use one?`,
      `Mark one of "${tracker.label}" as used. You will have ${balance - 1} left.`,
      { yes: 'Use one', no: 'Not yet' },
    );
    if (!ok) return false;
  } else {
    const input = h('input', {
      type: 'number', class: 'amount-input', inputmode: tracker.unit === 'dollars' ? 'decimal' : 'numeric',
      min: '0', step: tracker.unit === 'dollars' ? '0.01' : '1', 'aria-label': `Amount of ${tracker.label} to use`,
    });
    const asking = modal({
      title: `Use ${tracker.label}`,
      body: h('div', {},
        h('p', { text: `You have ${formatAmount(tracker, balance)} left. How much are you using? This one is on your honor.` }),
        input,
      ),
      buttons: [
        { label: 'Not yet', value: false, variant: 'ghost' },
        { label: 'Use it', value: true, variant: 'primary' },
      ],
    });
    input.focus();
    if ((await asking) !== true) return false;
    amount = Number(input.value);
  }
  const result = store.dispatch({ type: 'useCredit', tracker: tracker.id, amount });
  if (!result.ok) {
    toast(result.message);
    return false;
  }
  toast(`Used ${formatAmount(tracker, amount)}. ${formatAmount(tracker, Math.round((balance - amount) * 100) / 100)} left.`);
  return true;
}

export async function undoTrackerUse(store, tracker, use) {
  const ok = await confirmModal(
    'Put it back?',
    `This adds ${formatAmount(tracker, use.amount)} back to "${tracker.label}".`,
    { yes: 'Put it back', no: 'Keep it used' },
  );
  if (!ok) return false;
  const result = store.dispatch({ type: 'undoUse', id: use.id });
  if (!result.ok) toast(result.message);
  return result.ok;
}
