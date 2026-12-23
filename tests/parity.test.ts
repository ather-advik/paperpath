import { readFileSync } from 'node:fs'
import { describe, expect, it, test } from 'vitest'
import historicalModel from '../src/ml/historical-model.json'
import auditedModel from '../src/ml/audited-model.json'
import { entityFeatures, predict, predictWithModel } from '../src/ml/inference'
import type { OcrEntity } from '../src/types'

describe('exported model inference', () => {
  it.each(['parity', 'audit-parity', 'competition-parity'])('matches Python classifications and links in %s', fixture => {
    const vector = JSON.parse(readFileSync('public/research/' + fixture + '.json', 'utf8')) as {
      entities: OcrEntity[]
      width: number
      height: number
      expected: ReturnType<typeof predict>
    }
    const pastModel = fixture === 'parity' ? historicalModel : fixture === 'audit-parity' ? auditedModel : undefined
    const actual = pastModel
      ? predictWithModel(pastModel, vector.entities, vector.width, vector.height)
      : predict(vector.entities, vector.width, vector.height)
    expect(actual.classes.length).toBeGreaterThan(0)
    expect(actual.links.length).toBeGreaterThan(0)
    expect(actual.classes).toHaveLength(vector.expected.classes.length)
    expect(actual.links).toHaveLength(vector.expected.links.length)
    actual.classes.forEach((result, index) => {
      const reference = vector.expected.classes[index]
      expect(result.type).toBe(reference.type)
      expect(result.score).toBeCloseTo(reference.score, 8)
    })
    actual.links.forEach((result, index) => {
      const reference = vector.expected.links[index]
      expect(result).toMatchObject({
        labelId: reference.labelId, valueId: reference.valueId, uncertain: reference.uncertain,
      })
      expect(result.score).toBeCloseTo(reference.score, 8)
    })
  })
})
test('entity features combine lexical cues with normalized layout and order', () => {
  const box = { x: 0.1, y: 0.15, width: 0.2, height: 0.03 }
  const features = entityFeatures({ id: '1', boxes: [box], confidence: 1, order: 2, text: 'Room 42:' }, box, 5)
  expect(features).toEqual([0.1, 0.15, 0.2, 0.03, 0.08, 2 / 15, 0.25, 0.125, 1, 1, 0, 1, 0.5])
})