// Tiny DOM helpers. All text goes through textContent/text nodes (never innerHTML),
// and styles are set through the CSSOM, so the strict CSP and XSS safety both hold.

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value == null || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'text') el.textContent = value;
    else if (key === 'style') for (const [name, val] of Object.entries(value)) el.style.setProperty(name, String(val));
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2).toLowerCase(), value);
    else el.setAttribute(key, value === true ? '' : String(value));
  }
  append(el, children);
  return el;
}

export function append(parent, children) {
  for (const child of children.flat(Infinity)) {
    if (child == null || child === false) continue;
    parent.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return parent;
}

export function clear(el) {
  el.replaceChildren();
  return el;
}

export function overlayRoot() {
  return document.getElementById('overlay-root');
}

export function toast(message, ms = 2600) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = h('div', { class: 'toast', role: 'status', text: message });
  root.append(el);
  setTimeout(() => el.remove(), ms);
}

/**
 * Modal dialog. Resolves with the value of the clicked button, or null when dismissed.
 * buttons: [{ label, value, variant?: 'primary'|'danger'|'ghost' }]
 */
export function modal({ title, body, buttons = [{ label: 'OK', value: true, variant: 'primary' }], dismissable = true }) {
  return new Promise((resolve) => {
    const previous = document.activeElement;
    const close = (value) => {
      backdrop.remove();
      document.removeEventListener('keydown', onKey, true);
      if (previous instanceof HTMLElement) previous.focus();
      resolve(value);
    };
    const onKey = (event) => {
      if (event.key === 'Escape' && dismissable) {
        event.stopPropagation();
        close(null);
      }
    };
    const content = typeof body === 'string' ? h('p', { text: body }) : body;
    const buttonEls = buttons.map((b) =>
      h('button', { type: 'button', class: `btn ${b.variant ? `btn-${b.variant}` : ''}`, text: b.label, onclick: () => close(b.value) }),
    );
    const panel = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': title ?? 'Notice' },
      title ? h('h2', { class: 'modal-title', text: title }) : null,
      h('div', { class: 'modal-body' }, content),
      h('div', { class: 'modal-actions' }, buttonEls),
    );
    const backdrop = h('div', { class: 'modal-backdrop', onclick: (e) => { if (e.target === backdrop && dismissable) close(null); } }, panel);
    overlayRoot().append(backdrop);
    document.addEventListener('keydown', onKey, true);
    (buttonEls.find((b) => b.classList.contains('btn-primary')) ?? buttonEls[0])?.focus();
  });
}

export async function confirmModal(title, message, { yes = 'Yes', no = 'Cancel', danger = false } = {}) {
  const result = await modal({
    title,
    body: message,
    buttons: [
      { label: no, value: false, variant: 'ghost' },
      { label: yes, value: true, variant: danger ? 'danger' : 'primary' },
    ],
  });
  return result === true;
}

export function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function formatDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}
