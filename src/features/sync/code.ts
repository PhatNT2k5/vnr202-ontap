// Crockford base32 without I, L, O, U.
export const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
export const CODE_LENGTH = 8

export function generateCode(random: (n: number) => Uint8Array = defaultRandom): string {
  const bytes = random(CODE_LENGTH)
  let out = ''
  for (let i = 0; i < CODE_LENGTH; i++) out += ALPHABET[bytes[i] % 32]
  return out
}

function defaultRandom(n: number): Uint8Array {
  const arr = new Uint8Array(n)
  crypto.getRandomValues(arr)
  return arr
}

/** Normalise user input: uppercase, strip separators, map look-alikes (O→0, I/L→1). */
export function normalizeCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/[\s-]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')
}

export function isValidCode(input: string): boolean {
  const c = normalizeCode(input)
  return c.length === CODE_LENGTH && [...c].every((ch) => ALPHABET.includes(ch))
}

export function formatCode(code: string): string {
  const c = normalizeCode(code)
  return c.length === CODE_LENGTH ? `${c.slice(0, 4)}-${c.slice(4)}` : c
}
