// Date-triggered greetings. Each fires once per year and is remembered in flags.seasonalSeen.

export function getSeasonalEvent(now, flags = {}) {
  const month = now.getMonth() + 1;
  const day = now.getDate();
  const year = now.getFullYear();
  let event = null;
  if (month === 12 && (day === 24 || day === 25)) event = 'xmas';
  else if (month === 1 && day === 10) event = 'birthday';
  if (!event) return null;
  const key = `${event}-${year}`;
  if (flags.seasonalSeen && flags.seasonalSeen[key]) return null;
  return { event, key };
}
