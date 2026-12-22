// End-to-end smoke test using Edge/Chrome headless over the DevTools protocol (no extra packages).
// Usage: start a static server (python -m http.server 8123), then: node scripts/e2e-smoke.mjs
// Writes screenshots to scripts/shots/. Exits non-zero on failed checks or console/CSP errors.

import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = process.env.BASE_URL ?? 'http://localhost:8123/index.html';
const PORT = 9333;
const BROWSER = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].find(existsSync);
if (!BROWSER) throw new Error('No Edge/Chrome found');

const profile = join(tmpdir(), `sqs-e2e-${Date.now()}`);
const shots = new URL('./shots/', import.meta.url);
mkdirSync(shots, { recursive: true });

const proc = spawn(BROWSER, [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--window-size=390,844', '--no-first-run', '--disable-gpu', 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  ${extra}`}`);
  if (!ok) failures++;
};

async function connect() {
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json`);
      const targets = await res.json();
      const page = targets.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* browser still starting */ }
    await sleep(200);
  }
  throw new Error('Could not connect to the browser');
}

const ws = new WebSocket(await connect());
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let nextId = 1;
const pending = new Map();
const problems = [];
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  } else if (msg.method === 'Runtime.exceptionThrown') {
    problems.push(`exception: ${msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text}`);
  } else if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'assert'].includes(msg.params.type)) {
    problems.push(`console.${msg.params.type}: ${msg.params.args.map((a) => a.value ?? a.description).join(' ')}`);
  } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
    // Synthetic events have no user activation, so Chrome blocks vibrate(); real taps are fine.
    if (!msg.params.entry.text.includes('navigator.vibrate')) problems.push(`log: ${msg.params.entry.text} ${msg.params.entry.url ?? ''}`);
  }
});
const send = (method, params = {}) => new Promise((resolve) => {
  const id = nextId++;
  pending.set(id, resolve);
  ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? 'evaluate failed');
  return r.result.result.value;
};
const shot = async (name) => {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(new URL(`${name}.png`, shots), Buffer.from(r.result.data, 'base64'));
};
const waitFor = async (selector, ms = 5000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await evaluate(`!!document.querySelector(${JSON.stringify(selector)})`)) return true;
    await sleep(100);
  }
  return false;
};
const click = (selector) => evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; el.click(); return true; })()`);
const text = (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)})?.textContent ?? null`);

// Taps through dialogue until none is open. Picks the first choice unless `choose` matches a label.
async function finishDialogue(choose) {
  for (let guard = 0; guard < 80; guard++) {
    const open = await evaluate(`!!document.querySelector('.dialog-backdrop')`);
    if (!open) return true;
    const clicked = await evaluate(`(() => {
      const choice = [...document.querySelectorAll('.dialog-choices button')];
      const want = ${JSON.stringify(choose ?? null)};
      if (choice.length) { (choice.find((b) => want && b.textContent === want) ?? choice[0]).click(); return 'choice'; }
      document.querySelector('.dialog-backdrop')?.click(); return 'box';
    })()`);
    await sleep(clicked === 'choice' ? 150 : 60);
  }
  return false;
}

async function holdSeal(ms = 1800) {
  await evaluate(`document.querySelector('.seal').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, isPrimary: true }))`);
  await sleep(ms);
  await evaluate(`document.querySelector('.seal')?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }))`);
}

try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await send('Page.navigate', { url: `${BASE}?dev=1` });

  // Onboarding
  check('letter appears', await waitFor('.letter-seal'));
  await shot('01-letter');
  await click('.letter-seal');
  check('letter text revealed', await waitFor('.letter-body button'));
  await click('.letter-body button');
  check('registration intro dialogue', await waitFor('.dialog-box'));
  await evaluate(`(() => { const t = document.querySelector('.dialog-box'); return true; })()`);
  await finishDialogue();
  check('registration form appears', await waitFor('.reg-form'));
  await click('.reg-form button[type=submit]');
  check('empty name rejected', (await text('.reg-form .error'))?.includes('name'));
  await evaluate(`(() => { const set = (id, v) => { const el = document.getElementById(id); el.value = v; }; set('reg-name', 'Zoe'); set('reg-party', 'The Duo'); set('reg-motto', 'Snacks first'); })()`);
  await shot('02-register');
  await click('.reg-form button[type=submit]');
  check('registered, tutorial dialogue starts', await waitFor('.dialog-box'));
  // Speed through the tutorial; check a spotlight appears at some point.
  let sawSpotlight = false;
  for (let i = 0; i < 80 && (await evaluate(`!!document.querySelector('.dialog-backdrop')`)); i++) {
    if (await evaluate(`!!document.querySelector('.spotlight:not([hidden])')`)) sawSpotlight = true;
    if (i === 6) await shot('03-tutorial');
    await evaluate(`document.querySelector('.dialog-backdrop')?.click()`);
    await sleep(70);
  }
  check('tutorial highlighted something', sawSpotlight);
  await finishDialogue();
  check('board shows intro quest', await waitFor('.note'));
  check('only one starter quest', (await evaluate(`document.querySelectorAll('.note').length`)) === 1);
  check('NEW ribbon on unseen quest', await waitFor('.ribbon'));
  await shot('04-board');

  // Quest flow
  await click('.note');
  check('quest detail opens', await waitFor('.parchment'));
  await shot('05-detail');
  await click('.detail-actions .btn-primary');
  check('accept moves to Active', await waitFor('.screen-active .slip'));
  await shot('06-active');
  await click('.slip-actions .btn-primary');
  check('turn-in ask dialogue', await waitFor('.dialog-choices button'));
  await finishDialogue('Yes!');
  check('seal verification appears', await waitFor('.seal'));
  await shot('07-seal');
  await holdSeal(300);
  check('releasing early does not complete', !(await evaluate(`!!document.querySelector('.seal.sealed')`)));
  await holdSeal(1800);
  check('hand-back confirmation appears after full hold', await waitFor('.seal-done', 4000));
  check('no points awarded before the device is handed back', (await text('#earned-chip')) === '⭐ 0', await text('#earned-chip'));
  await shot('07b-handback');
  await evaluate(`document.querySelector('.seal-stage .btn-primary').click()`);
  check('celebration appears after hand-back', await waitFor('.celebration', 4000));
  await sleep(1200);
  await shot('08-celebration');
  check('points shown', (await text('.cele-points-num')) === '3', await text('.cele-points-num'));
  await click('.celebration .btn-primary');
  await finishDialogue();
  check('chip shows 3 points', (await text('#earned-chip')) === '⭐ 3', await text('#earned-chip'));
  check('completed list has the quest', await waitFor('.screen-completed .slip'));
  await shot('09-completed');

  await evaluate(`location.hash = '#/board'`);
  await waitFor('.note');
  const unlocked = await evaluate(`document.querySelectorAll('.note').length`);
  check('new quests unlocked on board (staggered, 6 total)', unlocked === 6, String(unlocked));
  await shot('10-board-unlocked');

  // Card and settings
  await evaluate(`location.hash = '#/card'`);
  check('card renders', await waitFor('.card-flip'));
  await click('.card-flip');
  await sleep(700);
  await shot('11-card-back');
  await evaluate(`location.hash = '#/settings'`);
  check('settings renders', await waitFor('.screen-settings'));
  const scroll = await evaluate(`document.querySelector('textarea[readonly]').value`);
  check('save scroll generated', scroll.startsWith('SQS1:'));
  await shot('12-settings');

  // Persistence across reload
  await send('Page.navigate', { url: `${BASE}?dev=1` });
  await waitFor('#earned-chip');
  await sleep(600);
  await finishDialogue();
  check('progress persisted after reload', (await text('#earned-chip')) === '⭐ 3', await text('#earned-chip'));

  // Shop: grant points with the dev panel, buy wares (one tracked, one for the Vault), pull from the bag, redeem from the Vault.
  await click('.dev-btn');
  await waitFor('.dev-panel');
  await evaluate(`(() => { document.querySelector('.dev-panel input[type=number]').value = '100'; [...document.querySelectorAll('.dev-panel button')].find((b) => b.textContent === 'Grant').click(); })()`);
  await click('.modal-actions .btn-primary');
  await evaluate(`location.hash = '#/shop'`);
  check('shop intro dialogue plays on first visit', await waitFor('.dialog-box'));
  await finishDialogue();
  check('shop shows wares', await waitFor('.ware'));
  check('shop shows available points', (await text('.shop-balance strong'))?.includes('103'), await text('.shop-balance strong'));
  await shot('14-shop');
  await evaluate(`[...document.querySelectorAll('.ware')].find((w) => w.textContent.includes('$5 in Art')).querySelector('.btn').click()`);
  check('buy asks for confirmation', await waitFor('.modal'));
  await click('.modal-actions .btn-primary');
  await finishDialogue();
  check('purchase spent points', (await text('.shop-balance strong'))?.includes('95'), await text('.shop-balance strong'));
  check('earned unchanged by spending', (await text('#earned-chip')) === '⭐ 103', await text('#earned-chip'));
  check('tracked purchase does not count toward the Vault badge', (await evaluate(`document.getElementById('badge-rewards').hidden`)) === true);
  await evaluate(`location.hash = '#/rewards'`);
  check('rewards tab opens on the tracker', await waitFor('.screen-rewards'));
  check('tracker shows the art balance', await waitFor('.tracker-card'));
  check('art balance is $5', (await text('.tracker-balance'))?.includes('$5'), await text('.tracker-balance'));
  await shot('18-tracker');
  await click('.tracker-card .btn-primary');
  check('using dollars asks for an amount', await waitFor('.amount-input'));
  await evaluate(`(() => { const i = document.querySelector('.amount-input'); i.value = '2.5'; })()`);
  await click('.modal-actions .btn-primary');
  check('balance drops by the amount used', await waitFor('.tracker-balance'));
  check('art balance is $2.50', (await text('.tracker-balance'))?.includes('$2.50'), await text('.tracker-balance'));
  check('activity log lists an undo', (await evaluate(`document.querySelectorAll('.tracker-log .btn').length`)) === 1);
  await evaluate(`location.hash = '#/shop'`);
  await waitFor('.ware');
  await evaluate(`[...document.querySelectorAll('.screen-shop .chip')].find((c) => c.textContent.includes('Wares')).click()`);
  await evaluate(`[...document.querySelectorAll('.ware')].find((w) => w.textContent.includes('A Nice Dinner Out')).querySelector('.btn').click()`);
  await click('.modal-actions .btn-primary');
  await finishDialogue();
  check('vault purchase spent points', (await text('.shop-balance strong'))?.includes('45'), await text('.shop-balance strong'));
  check('shop tab badge counts the Vault', (await text('#badge-rewards')) === '1', await text('#badge-rewards'));
  await evaluate(`[...document.querySelectorAll('.screen-shop .chip')].find((c) => c.textContent.includes('Grab Bag')).click()`);
  check('bag panel renders', await waitFor('.bag-panel'));
  await shot('15-bag');
  await click('.bag-panel .btn-primary');
  check('draw asks for confirmation', await waitFor('.modal'));
  await click('.modal-actions .btn-primary');
  check('prize is revealed', await waitFor('.prize-card', 4000));
  await shot('16-prize');
  await evaluate(`[...document.querySelectorAll('.prize-actions button')].find((b) => b.textContent === 'Done').click()`);
  check('draw spent points', (await text('.shop-balance strong'))?.includes('35'), await text('.shop-balance strong'));
  await evaluate(`location.hash = '#/rewards'`);
  await waitFor('.screen-rewards');
  await evaluate(`[...document.querySelectorAll('.screen-rewards .chip')].find((c) => c.textContent.includes('Vault')).click()`);
  check('vault lists the dinner', (await evaluate(`[...document.querySelectorAll('.screen-rewards .slip')].some((s) => s.textContent.includes('A Nice Dinner Out'))`)));
  await evaluate(`[...document.querySelectorAll('.screen-rewards .slip')].find((s) => s.textContent.includes('A Nice Dinner Out')).querySelector('.btn-primary').click()`);
  await finishDialogue();
  check('redeem seal appears', await waitFor('.seal'));
  await holdSeal(1800);
  check('redeem hand-back appears', await waitFor('.seal-done', 4000));
  await evaluate(`document.querySelector('.seal-stage .btn-primary').click()`);
  await finishDialogue();
  check('redeemed item moves to Redeemed', (await evaluate(`document.querySelectorAll('.screen-rewards .slip-done').length`)) === 1);
  await shot('17-vault');

  // Guild Master awards bonus points from Settings
  await evaluate(`location.hash = '#/settings'`);
  await waitFor('.screen-settings');
  await evaluate(`[...document.querySelectorAll('.screen-settings button')].find((b) => b.textContent === 'Award bonus points').click()`);
  check('award form opens', await waitFor('.amount-input'));
  await click('.modal-actions .btn-primary');
  check('empty award is rejected and the form stays', await waitFor('.toast') && (await evaluate(`!!document.querySelector('.amount-input')`)));
  await evaluate(`(() => { const [amount, note] = document.querySelectorAll('.modal .amount-input'); amount.value = '10'; note.value = 'Fixed the shelf'; })()`);
  await click('.modal-actions .btn-primary');
  await finishDialogue();
  check('award needs the seal', await waitFor('.seal'));
  await holdSeal(1800);
  check('award hand-back appears', await waitFor('.seal-done', 4000));
  await evaluate(`document.querySelector('.seal-stage .btn-primary').click()`);
  check('award celebration appears', await waitFor('.celebration', 4000));
  await sleep(1200);
  check('award shows the note', (await text('.cele-title')) === 'Fixed the shelf', await text('.cele-title'));
  await click('.celebration .btn-primary');
  await finishDialogue();
  check('award raised earned points', (await text('#earned-chip')) === '⭐ 113', await text('#earned-chip'));

  // Seasonal: use the dev panel date override (module state, so set it after load) and check the xmas quest
  await send('Page.navigate', { url: `${BASE}?dev=1` });
  await waitFor('#earned-chip');
  await sleep(400);
  await click('.dev-btn');
  await waitFor('.dev-panel');
  await evaluate(`[...document.querySelectorAll('.dev-panel button')].find((b) => b.textContent === 'Dec 24 2026').click()`);
  await sleep(300);
  await click('.modal-actions .btn-primary');
  await evaluate(`location.hash = '#/board'`);
  await sleep(300);
  const titles = await evaluate(`[...document.querySelectorAll('.note-title')].map((n) => n.textContent)`);
  check('xmas quest appears on Dec 24', titles.some((t) => t.includes('Gingerbread')), titles.join('|'));
  await shot('13-xmas-board');

  // Retire flow ends back at the letter
  await evaluate(`location.hash = '#/settings'`);
  await waitFor('.screen-settings');
  await evaluate(`[...document.querySelectorAll('.screen-settings button')].find((b) => b.textContent === 'Retire from the Guild').click()`);
  await waitFor('.modal');
  await evaluate(`[...document.querySelectorAll('.modal button')].find((b) => b.textContent === 'Retire').click()`);
  await sleep(200);
  await evaluate(`[...document.querySelectorAll('.modal button')].find((b) => b.textContent === 'Yes, retire').click()`);
  check('retire returns to the invitation letter', await waitFor('.letter-seal'));

  check('no console errors or CSP violations', problems.length === 0, problems.join('\n'));
} catch (error) {
  failures++;
  console.error('Script error:', error.message);
  try { await shot('zz-failure'); } catch { /* ignore */ }
} finally {
  ws.close();
  proc.kill();
  await sleep(300);
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
}

if (problems.length) console.log('Problems:\n' + problems.join('\n'));
console.log(failures === 0 ? '\nAll smoke checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
