// Points ledger helpers. Points are always derived from the ledger, never stored as counters.

export function totals(save) {
  let earned = 0;
  let spent = 0;
  for (const entry of save.ledger) {
    if (entry.type === 'earn') earned += entry.amount;
    else if (entry.type === 'spend') spent += entry.amount;
  }
  return { earned, spent, available: earned - spent };
}

export function addLedger(save, { type, amount, source, at, note }) {
  save.ledger.push({
    id: `L${save.ledger.length + 1}`,
    at,
    type,
    amount,
    source,
    ...(note ? { note } : {}),
  });
}
