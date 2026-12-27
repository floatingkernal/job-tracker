// Imported leads are untrusted, so only https links are made clickable.
export function safeLink(url) {
  try {
    return new URL(url).protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}
