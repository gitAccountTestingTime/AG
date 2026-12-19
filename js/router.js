// Hash router: #/board, #/active, #/completed, #/card, #/shop, #/rewards, #/settings, #/quest/<id>

export function parseHash(hash = window.location.hash) {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  return { name: parts[0] ?? 'board', param: parts[1] ?? null };
}

export function navigate(path) {
  const target = path.startsWith('#') ? path : `#/${path}`;
  if (window.location.hash === target) {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    window.location.hash = target;
  }
}

export function currentRoute() {
  return parseHash();
}

export function startRouter(onRoute) {
  const handle = () => onRoute(parseHash());
  window.addEventListener('hashchange', handle);
  handle();
}
