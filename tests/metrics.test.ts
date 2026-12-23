import { describe, expect, it } from 'vitest'
import { editDistance } from './metrics'

describe('benchmark edit distance', () => {
  it('counts insertions, deletions and substitutions', () => {
    expect(editDistance([...('kitten')], [...('sitting')])).toBe(3)
    expect(editDistance([], ['one', 'two'])).toBe(2)
    expect(editDistance(['one', 'two'], [])).toBe(2)
    expect(editDistance(['one', 'two'], ['one', 'two'])).toBe(0)
  })
})