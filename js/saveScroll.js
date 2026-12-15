// Save Scroll: portable text form of a save ("SQS1:<base64 json>:<checksum>").
// Not secure (anyone can edit it); the checksum only catches accidental corruption.

import { migrate, validateSave } from './state.js';
import { totals } from './ledger.js';

const PREFIX = 'SQS1';

function checksum(text) {
  // FNV-1a 32-bit
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

function toBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function fromBase64(b64) {
  const binary = atob(b64);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

export function encodeSave(save) {
  const json = JSON.stringify(save);
  return `${PREFIX}:${toBase64(json)}:${checksum(json)}`;
}

// Returns { ok: true, save } or { ok: false, error }.
export function decodeSave(input) {
  const text = String(input ?? '').replace(/\s+/g, '');
  const parts = text.split(':');
  if (parts.length !== 3 || parts[0] !== PREFIX) return { ok: false, error: 'This does not look like a Save Scroll.' };
  let json;
  try {
    json = fromBase64(parts[1]);
  } catch {
    return { ok: false, error: 'The scroll is damaged (could not be read).' };
  }
  if (checksum(json) !== parts[2]) return { ok: false, error: 'The scroll is damaged (checksum mismatch). Make sure it was copied completely.' };
  let parsed;
  try {
    parsed = JSON.parse(json);
  } catch {
    return { ok: false, error: 'The scroll is damaged (invalid data).' };
  }
  const check = validateSave(parsed);
  if (!check.ok) return { ok: false, error: `The scroll is not valid: ${check.error}.` };
  return { ok: true, save: migrate(parsed) };
}

// Short description for the import preview.
export function summarizeSave(save, ranks) {
  const { earned } = totals(save);
  const completed = Object.values(save.quests).filter((q) => q.status === 'completed').length;
  let rank = '';
  if (ranks) {
    rank = ranks[0].name;
    for (const r of ranks) if (earned >= r.min) rank = r.name;
  }
  return {
    name: save.adventurer?.name ?? '(unregistered)',
    party: save.adventurer?.party ?? '',
    rank,
    earned,
    completed,
  };
}
