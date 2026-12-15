// Replace {token} placeholders. Unknown tokens are left as-is so mistakes are visible.
export function formatText(text, vars = {}) {
  return String(text).replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) && vars[key] != null ? String(vars[key]) : match,
  );
}
