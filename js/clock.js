// App clock. The dev panel (?dev=1) can override the date to test seasonal and time-gated content.

let override = null;

export function now() {
  return override ? new Date(override.getTime()) : new Date();
}

export function setOverride(date) {
  override = date ? new Date(date.getTime()) : null;
}

export function getOverride() {
  return override;
}
