import { Store, isRegistered } from './state.js';
import { QUESTS } from '../data/quests.js';
import { RANKS } from '../data/ranks.js';
import { DIALOGUE, QUIPS } from '../data/dialogue.js';
import { SHOP } from '../data/shop.js';
import { now } from './clock.js';
import { startRouter, currentRoute, navigate } from './router.js';
import { h, clear, toast, overlayRoot } from './ui.js';
import { getBoardQuests, getActiveQuests } from './quests.js';
import { getSeasonalEvent } from './seasonal.js';
import { say } from './flows.js';
import { pick } from './screens/common.js';
import { renderBoard } from './screens/board.js';
import { renderActive } from './screens/active.js';
import { renderCompleted } from './screens/completed.js';
import { renderCard } from './screens/card.js';
import { renderShop } from './screens/shop.js';
import { renderRewards } from './screens/rewards.js';
import { renderQuestDetail } from './screens/questDetail.js';
import { renderSettings, importPanel } from './screens/settings.js';
import { runOnboarding, playTutorial } from './screens/onboarding.js';

const WELCOME_BACK_AFTER_MS = 6 * 3600 * 1000;

function safeStorage() {
  try {
    const s = window.localStorage;
    s.setItem('__sqs_probe', '1');
    s.removeItem('__sqs_probe');
    return s;
  } catch {
    return null;
  }
}

const store = new Store({ storage: safeStorage(), quests: QUESTS, ranks: RANKS, shop: SHOP, now });
const screen = document.getElementById('screen');
const banner = document.getElementById('banner');

const app = {
  store,
  async replayTutorial() {
    navigate('#/board');
    await playTutorial(app);
  },
  async onReset() {
    store.reset();
    navigate('#/board');
    await runOnboarding(app);
  },
};

function applyMotionSetting() {
  document.documentElement.classList.toggle('reduce-motion', !!store.save.settings.reducedMotion);
}

function updateChrome() {
  const chip = document.getElementById('earned-chip');
  if (chip) chip.textContent = `⭐ ${store.totals.earned}`;
  const route = currentRoute().name;
  for (const tab of document.querySelectorAll('.tab')) {
    const on = tab.dataset.route === route || (route === 'quest' && tab.dataset.route === 'board');
    tab.classList.toggle('tab-on', on);
    if (on) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
  if (isRegistered(store.save)) {
    const seen = new Set(store.save.flags.seenQuestIds);
    const unseen = getBoardQuests(QUESTS, store.save, store.clock()).filter((q) => !seen.has(q.id)).length;
    setBadge('board', unseen);
    setBadge('active', getActiveQuests(QUESTS, store.save).length);
    setBadge('rewards', store.save.purchases.filter((p) => p.status === 'purchased').length);
  }
  const problem = !store.storageOk
    ? 'Progress cannot be saved in this browser. Open Settings and keep a Save Scroll.'
    : '';
  banner.textContent = problem;
  banner.hidden = !problem;
}

function setBadge(route, count) {
  const el = document.getElementById(`badge-${route}`);
  if (!el) return;
  el.textContent = String(count);
  el.hidden = count === 0;
}

function render({ scrollTop = false } = {}) {
  updateChrome();
  if (!isRegistered(store.save)) {
    clear(screen);
    return;
  }
  const route = currentRoute();
  let node;
  try {
    switch (route.name) {
      case 'active': node = renderActive(app); break;
      case 'completed': node = renderCompleted(app); break;
      case 'card': node = renderCard(app); break;
      case 'shop': node = renderShop(app); break;
      case 'rewards': node = renderRewards(app); break;
      case 'settings': node = renderSettings(app); break;
      case 'quest': node = renderQuestDetail(app, route.param); break;
      default: node = renderBoard(app);
    }
  } catch (error) {
    console.error(error);
    node = h('section', null, h('h1', { class: 'screen-title', text: 'The ink has smudged' }), h('p', { text: 'Something went wrong drawing this page. Try another tab.' }));
  }
  clear(screen).append(node);
  if (scrollTop) window.scrollTo(0, 0);
  updateChrome();
}

function handleCorruptSave() {
  return new Promise((resolve) => {
    const finish = () => { backdrop.remove(); resolve(); };
    const raw = h('textarea', { class: 'scroll-box', rows: '4', readonly: true, 'aria-label': 'Damaged save data' });
    raw.value = store.corruptRaw ?? '';
    const panel = h('div', { class: 'modal', role: 'alertdialog', 'aria-modal': 'true' },
      h('h2', { class: 'modal-title', text: 'The save scroll is smudged' }),
      h('div', { class: 'modal-body' },
        h('p', { text: 'The saved progress on this device could not be read. Nothing has been erased yet. You can load a Save Scroll backup, or start fresh.' }),
        importPanel(store, { onImported: finish }),
        h('p', { class: 'muted small', text: 'Damaged data (copy this if you want to keep it):' }),
        raw,
      ),
      h('div', { class: 'modal-actions' },
        h('button', { type: 'button', class: 'btn btn-danger', text: 'Start fresh', onclick: () => { store.reset(); finish(); } }),
      ),
    );
    const backdrop = h('div', { class: 'modal-backdrop' }, panel);
    overlayRoot().append(backdrop);
  });
}

async function greet() {
  const flags = store.save.flags;
  const seasonal = getSeasonalEvent(store.clock(), flags);
  const last = flags.lastVisitAt ? new Date(flags.lastVisitAt).getTime() : null;
  if (seasonal) {
    store.dispatch({ type: 'markSeasonalSeen', key: seasonal.key });
    store.dispatch({ type: 'setFlag', key: 'lastVisitAt', value: store.clock().toISOString() });
    await say(store, DIALOGUE[seasonal.event]);
    return;
  }
  const away = last != null && store.clock().getTime() - last > WELCOME_BACK_AFTER_MS;
  store.dispatch({ type: 'setFlag', key: 'lastVisitAt', value: store.clock().toISOString() });
  if (away) await say(store, [pick(QUIPS.welcomeBack)]);
}

async function maybeShopIntro() {
  const flags = store.save.flags;
  if (currentRoute().name !== 'shop' || !isRegistered(store.save) || !flags.introCompleted || flags.shopIntroSeen) return;
  if (overlayRoot().firstElementChild) return;
  store.dispatch({ type: 'setFlag', key: 'shopIntroSeen', value: true });
  await say(store, DIALOGUE.shopIntro);
}

async function boot() {
  const status = store.load();
  applyMotionSetting();
  store.subscribe((events) => {
    applyMotionSetting();
    if (events.length > 0) render();
    else updateChrome();
  });
  startRouter(() => {
    render({ scrollTop: true });
    maybeShopIntro();
  });

  if (new URLSearchParams(window.location.search).get('dev') === '1') {
    const { initDev } = await import('./dev.js');
    initDev(app, { rerender: () => render() });
  }

  if (status === 'corrupt') await handleCorruptSave();
  else if (status === 'unavailable') toast('This browser is not saving progress.', 5000);

  if (!isRegistered(store.save) || !store.save.flags.introCompleted) await runOnboarding(app);
  else await greet();

  setInterval(() => {
    if (!overlayRoot().firstElementChild) render();
  }, 60000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !overlayRoot().firstElementChild) render();
  });
}

boot();
