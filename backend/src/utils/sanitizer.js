/**
 * Recursively strips MongoDB operator keys (`$`-prefixed or dotted keys) from untrusted objects.
 */
export function sanitizeNoSqlInput(value) {
  if (Array.isArray(value)) {
    return value.map(sanitizeNoSqlInput);
  }
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const clean = {};
    for (const [key, nested] of Object.entries(value)) {
      if (key.startsWith('$') || key.includes('.')) {
        continue;
      }
      clean[key] = sanitizeNoSqlInput(nested);
    }
    return clean;
  }
  return value;
}
