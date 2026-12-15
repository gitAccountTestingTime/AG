import { h, formatDate } from '../ui.js';
import { RANKS } from '../../data/ranks.js';
import { GUILD } from '../../data/guild.js';
import { rankProgress } from '../ranks.js';

export function renderCard(app) {
  const { store } = app;
  const save = store.save;
  const a = save.adventurer;
  const t = store.totals;
  const prog = rankProgress(t.earned, RANKS);
  const completed = Object.values(save.quests).filter((q) => q.status === 'completed').length;

  const flip = h('button', { type: 'button', class: 'card-flip', 'aria-pressed': 'false', 'aria-label': 'Flip the card' });
  const front = h('div', { class: 'card-face card-front' },
    h('div', { class: 'card-guild', text: GUILD.name }),
    h('div', { class: 'card-avatar', 'aria-hidden': 'true', text: a.avatar || '🧙' }),
    h('div', { class: 'card-name', text: a.name }),
    h('div', { class: 'card-party', text: `Party: ${a.party}` }),
    a.cls ? h('div', { class: 'card-class', text: a.cls }) : null,
    h('div', { class: 'card-rank', style: { '--rank-color': prog.current.color } }, `${prog.current.emoji} ${prog.current.name} · ${prog.current.title}`),
    h('div', { class: 'card-earned' }, h('span', { class: 'card-label', text: 'Total Earned' }), h('strong', { text: String(t.earned) })),
    h('div', { class: 'card-tap', text: 'tap to flip' }),
  );
  const back = h('div', { class: 'card-face card-back' },
    h('div', { class: 'card-guild', text: 'Guild Record' }),
    a.motto ? h('p', { class: 'card-motto', text: `“${a.motto}”` }) : null,
    h('dl', { class: 'card-stats' },
      h('dt', { text: 'Registered' }), h('dd', { text: formatDate(a.registeredAt) }),
      h('dt', { text: 'Quests completed' }), h('dd', { text: String(completed) }),
      h('dt', { text: 'Total Earned' }), h('dd', { text: String(t.earned) }),
      h('dt', { text: 'Available' }), h('dd', { text: `${t.available} (shop coming soon)` }),
    ),
    h('div', { class: 'card-tap', text: 'tap to flip' }),
  );
  const inner = h('div', { class: 'card-inner' }, front, back);
  flip.append(inner);
  flip.addEventListener('click', () => {
    const on = flip.classList.toggle('flipped');
    flip.setAttribute('aria-pressed', String(on));
  });

  const bar = h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(prog.fraction * 100)) },
    h('div', { class: 'progress-fill', style: { width: `${prog.fraction * 100}%` } }));

  return h('section', { class: 'screen-card' },
    h('h1', { class: 'screen-title', text: 'Registration Card' }),
    flip,
    h('div', { class: 'rank-panel' },
      prog.next
        ? h('p', { text: `Next rank: ${prog.next.emoji} ${prog.next.name} at ${prog.next.min} points (${Math.max(0, prog.next.min - t.earned)} to go)` })
        : h('p', { text: 'You have reached the highest rank. The realm is yours.' }),
      bar,
    ),
    h('h2', { class: 'section-title', text: 'Ranks of the Guild' }),
    h('ol', { class: 'rank-list' }, RANKS.map((r) =>
      h('li', { class: t.earned >= r.min ? 'rank-reached' : 'rank-locked' }, `${r.emoji} ${r.name} · ${r.title} (${r.min}+)`))),
  );
}
