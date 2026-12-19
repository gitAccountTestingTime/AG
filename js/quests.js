// Pure quest rules: availability, prereqs, repeats, time gating, validation.
// No DOM or storage access so everything here can be unit tested in Node.

import { totals } from './ledger.js';

export const DAY_MS = 86400000;
export const PATHS = ['cooking', 'art', 'journey', 'content', 'side'];

// 'YYYY-MM-DD' or 'YYYY-MM-DDTHH:mm' (local time). Date-only values can resolve to end of day.
export function parseLocalDate(str, { endOfDay = false } = {}) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(str ?? '');
  if (!m) return null;
  const [, y, mo, d, hh, mm] = m;
  let date;
  if (hh !== undefined) date = new Date(+y, +mo - 1, +d, +hh, +mm, 0, 0);
  else if (endOfDay) date = new Date(+y, +mo - 1, +d, 23, 59, 59, 999);
  else date = new Date(+y, +mo - 1, +d, 0, 0, 0, 0);
  if (date.getMonth() !== +mo - 1 || date.getDate() !== +d) return null;
  return date;
}

export function findQuest(quests, id) {
  return quests.find((q) => q.id === id) ?? null;
}

export function getContext(save) {
  const completed = new Set();
  for (const [id, entry] of Object.entries(save.quests)) {
    if (entry.completions && entry.completions.length > 0) completed.add(id);
  }
  return { completed, totalEarned: totals(save).earned };
}

export function prereqsMet(quest, ctx) {
  const pre = quest.prereqs;
  if (!pre) return true;
  if (pre.quests && !pre.quests.every((id) => ctx.completed.has(id))) return false;
  if (pre.points != null && ctx.totalEarned < pre.points) return false;
  return true;
}

export function isDateOpen(quest, now) {
  if (!quest.availableFrom) return true;
  const from = parseLocalDate(quest.availableFrom);
  return !from || now >= from;
}

export function isExpired(quest, now) {
  if (!quest.expiresAt) return false;
  const until = parseLocalDate(quest.expiresAt, { endOfDay: true });
  return !!until && now > until;
}

// A quest is shown on the board only if it has not been accepted/completed and all gates are open.
export function isVisibleOnBoard(quest, save, now, ctx = getContext(save)) {
  if (save.quests[quest.id]) return false;
  return prereqsMet(quest, ctx) && isDateOpen(quest, now) && !isExpired(quest, now);
}

export function getBoardQuests(quests, save, now) {
  const ctx = getContext(save);
  return quests.filter((q) => isVisibleOnBoard(q, save, now, ctx));
}

export function getActiveQuests(quests, save) {
  return quests
    .filter((q) => save.quests[q.id]?.status === 'active')
    .sort((a, b) => save.quests[a.id].acceptedAt.localeCompare(save.quests[b.id].acceptedAt));
}

export function getCompletedQuests(quests, save) {
  const last = (q) => {
    const c = save.quests[q.id].completions;
    return c[c.length - 1];
  };
  return quests
    .filter((q) => save.quests[q.id]?.status === 'completed')
    .sort((a, b) => last(b).localeCompare(last(a)));
}

// Quests visible after a save change that were not visible before it.
export function newlyUnlocked(quests, saveBefore, saveAfter, now) {
  const before = new Set(getBoardQuests(quests, saveBefore, now).map((q) => q.id));
  return getBoardQuests(quests, saveAfter, now).filter((q) => !before.has(q.id));
}

// Returns null when the quest can be turned in, otherwise { reason, readyAt, remainingMs }.
export function turnInBlock(quest, entry, now) {
  if (!quest.duration || !quest.duration.enforce) return null;
  const readyAt = new Date(new Date(entry.acceptedAt).getTime() + quest.duration.days * DAY_MS);
  if (now >= readyAt) return null;
  return { reason: 'duration', readyAt, remainingMs: readyAt.getTime() - now.getTime() };
}

// "Day 2 of 3" style counter for duration quests; null otherwise.
export function dayProgress(quest, entry, now) {
  if (!quest.duration) return null;
  const elapsed = Math.floor((now.getTime() - new Date(entry.acceptedAt).getTime()) / DAY_MS);
  return { day: Math.min(quest.duration.days, Math.max(1, elapsed + 1)), days: quest.duration.days };
}

// Repeat status for a completed quest: { available, reason, nextAt, repeatsDone, maxTimes }
export function repeatInfo(quest, entry, now) {
  const none = { available: false, reason: 'none', nextAt: null, repeatsDone: 0, maxTimes: null };
  if (!quest.repeat || !entry || entry.status !== 'completed' || entry.completions.length === 0) return none;
  const repeatsDone = entry.completions.length - 1;
  const maxTimes = quest.repeat.maxTimes ?? null;
  const info = { available: true, reason: null, nextAt: null, repeatsDone, maxTimes };
  if (maxTimes != null && repeatsDone >= maxTimes) return { ...info, available: false, reason: 'max' };
  if (quest.repeat.cooldownDays) {
    const lastAt = new Date(entry.completions[entry.completions.length - 1]);
    const nextAt = new Date(lastAt.getTime() + quest.repeat.cooldownDays * DAY_MS);
    if (now < nextAt) return { ...info, available: false, reason: 'cooldown', nextAt };
  }
  return info;
}

export function formatRemaining(ms) {
  const totalMinutes = Math.max(1, Math.ceil(ms / 60000));
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  if (hours > 0) return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  return `${minutes}m`;
}

// Checks quest definitions. Errors must be fixed; warnings are informational (placeholders, pacing).
export function validateQuests(quests, trackers = null) {
  const errors = [];
  const warnings = [];
  const ids = new Set();

  for (const q of quests) {
    const label = q?.id ?? '(missing id)';
    if (!q.id || typeof q.id !== 'string') errors.push(`${label}: missing id`);
    else if (ids.has(q.id)) errors.push(`${label}: duplicate id`);
    else ids.add(q.id);
    if (!q.title) errors.push(`${label}: missing title`);
    if (!q.description) errors.push(`${label}: missing description`);
    if (!q.reward || typeof q.reward.points !== 'number' || q.reward.points < 0) errors.push(`${label}: reward.points must be a non-negative number`);
    if (!q.reward || !q.reward.description) errors.push(`${label}: missing reward.description`);
    if (!PATHS.includes(q.path)) errors.push(`${label}: path must be one of ${PATHS.join(', ')}`);
    if (q.availableFrom && !parseLocalDate(q.availableFrom)) errors.push(`${label}: invalid availableFrom`);
    if (q.expiresAt && !parseLocalDate(q.expiresAt, { endOfDay: true })) errors.push(`${label}: invalid expiresAt`);
    if (q.repeat && (typeof q.repeat.points !== 'number' || q.repeat.points < 0)) errors.push(`${label}: repeat.points must be a non-negative number`);
    if (q.duration && !(q.duration.days > 0)) errors.push(`${label}: duration.days must be positive`);
    if (q.placeholder) warnings.push(`${label}: placeholder content needs real text`);
    if (q.reward?.description?.includes('[PLACEHOLDER]')) warnings.push(`${label}: reward description is still a placeholder`);
    const credit = q.reward?.credit;
    if (credit) {
      const tracker = trackers?.find((t) => t.id === credit.tracker);
      if (trackers && !tracker) errors.push(`${label}: reward credit uses unknown tracker "${credit.tracker}"`);
      if (!(credit.amount > 0)) errors.push(`${label}: reward credit amount must be positive`);
      else if (tracker && tracker.unit !== 'dollars' && !Number.isInteger(credit.amount)) errors.push(`${label}: ${tracker.unit} credits must be whole numbers`);
      if (q.reward.vault) errors.push(`${label}: a reward goes to a tracker or the Vault, not both`);
    }
  }

  const byId = new Map(quests.map((q) => [q.id, q]));
  for (const q of quests) {
    for (const dep of q.prereqs?.quests ?? []) {
      if (dep === q.id) errors.push(`${q.id}: requires itself`);
      else if (!byId.has(dep)) errors.push(`${q.id}: unknown prerequisite "${dep}"`);
    }
  }

  // Cycle detection (depth-first, three-colour).
  const state = new Map();
  const visit = (id, trail) => {
    if (state.get(id) === 2) return;
    if (state.get(id) === 1) {
      errors.push(`Circular prerequisites: ${[...trail, id].join(' -> ')}`);
      return;
    }
    state.set(id, 1);
    for (const dep of byId.get(id)?.prereqs?.quests ?? []) {
      if (byId.has(dep)) visit(dep, [...trail, id]);
    }
    state.set(id, 2);
  };
  for (const q of quests) visit(q.id, []);

  // Point prerequisites that can never be met even if every other quest were completed.
  const totalPoints = quests.reduce((sum, q) => sum + (q.reward?.points ?? 0), 0);
  for (const q of quests) {
    const needed = q.prereqs?.points;
    if (needed != null && needed > totalPoints - (q.reward?.points ?? 0)) {
      errors.push(`${q.id}: needs ${needed} points but only ${totalPoints} exist in total`);
    }
  }

  return { errors, warnings };
}
