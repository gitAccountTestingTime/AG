// First-run flow: invitation letter -> registration -> tutorial -> install tip.
// Also used to replay the tutorial from Settings.

import { h, overlayRoot } from '../ui.js';
import { navigate } from '../router.js';
import { say } from '../flows.js';
import { isRegistered, NAME_MAX } from '../state.js';
import { INVITATION, DIALOGUE } from '../../data/dialogue.js';
import { GUILD } from '../../data/guild.js';

const AVATARS = ['🧙', '🧝', '🧚', '🦸', '🧛', '🐉', '🦊', '🐱', '🦉', '🌟'];
const CLASSES = ['Adventurer', 'Bard', 'Mage', 'Rogue', 'Ranger', 'Cleric', 'Artisan', 'Warrior'];

function showLetter() {
  return new Promise((resolve) => {
    const body = h('div', { class: 'letter-body', hidden: true },
      h('h2', { text: INVITATION.heading }),
      INVITATION.paragraphs.map((p) => h('p', { text: p })),
      h('p', { class: 'letter-sign', text: INVITATION.signature }),
      h('button', { type: 'button', class: 'btn btn-primary', text: INVITATION.button, onclick: () => { backdrop.remove(); resolve(); } }),
    );
    const sealBtn = h('button', {
      type: 'button',
      class: 'letter-seal',
      'aria-label': INVITATION.seal,
      onclick: () => {
        sealBtn.hidden = true;
        hint.hidden = true;
        body.hidden = false;
        body.querySelector('button').focus();
      },
    }, h('span', { 'aria-hidden': 'true', text: '⚜' }));
    const hint = h('p', { class: 'muted', text: INVITATION.seal });
    const letter = h('div', { class: 'letter' },
      h('div', { class: 'letter-guild', text: GUILD.name }),
      h('div', { class: 'letter-tagline', text: GUILD.tagline }),
      sealBtn, hint, body);
    const backdrop = h('div', { class: 'modal-backdrop letter-backdrop' }, letter);
    overlayRoot().append(backdrop);
    sealBtn.focus();
  });
}

function registrationForm(store) {
  return new Promise((resolve) => {
    const error = h('p', { class: 'error', role: 'alert' });
    const name = h('input', { id: 'reg-name', type: 'text', maxlength: String(NAME_MAX), required: true, autocomplete: 'off' });
    const party = h('input', { id: 'reg-party', type: 'text', maxlength: String(NAME_MAX), required: true, autocomplete: 'off', placeholder: 'e.g. The Dynamic Duo' });
    const cls = h('select', { id: 'reg-class' }, CLASSES.map((c) => h('option', { value: c, text: c })));
    const motto = h('input', { id: 'reg-motto', type: 'text', maxlength: '80', autocomplete: 'off', placeholder: 'Optional' });
    let avatar = AVATARS[0];
    const avatarBtns = AVATARS.map((a, i) => h('button', {
      type: 'button',
      class: `avatar-opt ${i === 0 ? 'avatar-on' : ''}`,
      'aria-pressed': String(i === 0),
      text: a,
      onclick: () => {
        avatar = a;
        avatarBtns.forEach((b) => { const on = b.textContent === a; b.classList.toggle('avatar-on', on); b.setAttribute('aria-pressed', String(on)); });
      },
    }));
    const form = h('form', { class: 'reg-form', novalidate: true },
      h('h2', { text: 'Adventurer Registration' }),
      h('label', { for: 'reg-name', text: 'Adventurer name' }), name,
      h('label', { for: 'reg-party', text: 'Party name' }), party,
      h('label', { for: 'reg-class', text: 'Class' }), cls,
      h('span', { class: 'label', text: 'Portrait' }), h('div', { class: 'avatar-grid' }, avatarBtns),
      h('label', { for: 'reg-motto', text: 'Motto' }), motto,
      error,
      h('button', { type: 'submit', class: 'btn btn-primary', text: 'Register' }),
    );
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const result = store.dispatch({ type: 'register', name: name.value, party: party.value, cls: cls.value, avatar, motto: motto.value });
      if (!result.ok) {
        error.textContent = result.message;
        return;
      }
      backdrop.remove();
      resolve();
    });
    const backdrop = h('div', { class: 'modal-backdrop reg-backdrop' }, form);
    overlayRoot().append(backdrop);
    name.focus();
  });
}

export async function playTutorial(app) {
  const { store } = app;
  await say(store, DIALOGUE.tutorial);
  navigate('#/board');
  if (!store.save.flags.introCompleted) store.dispatch({ type: 'setFlag', key: 'introCompleted', value: true });
}

export async function runOnboarding(app) {
  const { store } = app;
  document.body.classList.add('onboarding');
  if (!isRegistered(store.save)) {
    await showLetter();
    await say(store, DIALOGUE.registrationIntro);
    await registrationForm(store);
    document.body.classList.remove('onboarding');
    navigate('#/board');
    await say(store, DIALOGUE.registrationDone);
  } else {
    document.body.classList.remove('onboarding');
  }
  await playTutorial(app);
  if (!store.save.flags.installTipSeen) {
    await say(store, DIALOGUE.installTip);
    store.dispatch({ type: 'setFlag', key: 'installTipSeen', value: true });
  }
}
