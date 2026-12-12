export function readGraphValue(entry: string): number | undefined {
  const value = entry.trim().replace('−', '-').replace(',', '.');
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

// iOS decimal keyboards do not always offer a minus key.
export function toggleSign(entry: string) {
  const clean = entry.trim();
  return /^[-−]/.test(clean) ? clean.slice(1) : '-' + clean.replace(/^\+/, '');
}
