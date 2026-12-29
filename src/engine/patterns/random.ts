// FNV-1a over stable UTF-16 code units, with the seed folded into the offset.
export function stream(seed: number, id: string) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new RangeError('Invalid seed')
  let state = 0x811c9dc5 ^ seed
  for (let i = 0; i < id.length; i++) state = Math.imul(state ^ id.charCodeAt(i), 0x01000193)
  return state >>> 0
}

// Mulberry32. Each decision starts from and returns explicit stream state.
export class Random {
  constructor(public state: number) {}

  next() {
    this.state = (this.state + 0x6d2b79f5) >>> 0
    let t = Math.imul(this.state ^ (this.state >>> 15), this.state | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return (t ^ (t >>> 14)) >>> 0
  }

  pick<T>(values: readonly T[]): T {
    const value = values[Math.floor(this.next() / 4294967296 * values.length)]
    if (value === undefined) throw new RangeError('Empty choice')
    return value
  }
}
