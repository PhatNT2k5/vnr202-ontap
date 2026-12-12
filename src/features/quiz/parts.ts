export const PART_SIZE = 20

/** Split a list into balanced parts of at most PART_SIZE items (45 → 15/15/15). */
export function splitParts<T>(items: readonly T[], size = PART_SIZE): T[][] {
  if (items.length <= size) return [items.slice()]
  const count = Math.ceil(items.length / size)
  const per = Math.ceil(items.length / count)
  const out: T[][] = []
  for (let i = 0; i < items.length; i += per) out.push(items.slice(i, i + per))
  return out
}

export function partCount(n: number, size = PART_SIZE): number {
  return n <= size ? 1 : Math.ceil(n / size)
}

export function partOf<T>(items: readonly T[], part: number | undefined, size = PART_SIZE): T[] {
  if (!part) return items.slice()
  const parts = splitParts(items, size)
  return parts[part - 1] ?? []
}
