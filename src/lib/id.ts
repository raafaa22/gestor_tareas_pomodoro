export function newId(prefix = ''): string {
  const rnd = crypto.randomUUID().replace(/-/g, '').slice(0, 16)
  return prefix ? `${prefix}-${rnd}` : rnd
}
