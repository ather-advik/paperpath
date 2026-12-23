import { describe, expect, it } from 'vitest'
import { correctEntity, exportGraph, fields, relink, reviewEntity } from '../src/evidence'
import type { Entity, Graph } from '../src/types'

function graphFixture(): Graph {
  const base = { boxes: [{ x: 1, y: 2, width: 12, height: 4 }], confidence: 0.9, score: 0.95, reviewed: false }
  const items: Array<Pick<Entity, 'id' | 'text' | 'type'>> = [
    { id: 'l1', text: 'Room', type: 'label' },
    { id: 'v1', text: 'Annex', type: 'value' },
    { id: 'v2', text: 'Loft & mezzanine', type: 'value' },
    { id: 'l2', text: 'Notes', type: 'label' },
  ]
  return {
    name: 'Fictional record',
    width: 100, height: 100,
    entities: items.map((item, order) => ({ ...base, ...item, order })),
    links: [
      { labelId: 'l1', valueId: 'v1', score: 0.95, uncertain: false, reviewed: false },
      { labelId: 'l1', valueId: 'v2', score: 0.59, uncertain: true, reviewed: false },
    ],
  }
}

describe('evidence graph', () => {
  it('retains repeated values and never adds a missing answer', () => {
    const fieldsFound = fields(graphFixture())
    expect(fieldsFound).toMatchObject([
      { label: { id: 'l1' }, values: [{ id: 'v1' }, { id: 'v2' }], uncertain: true },
      { label: { id: 'l2' }, values: [] },
    ])
  })

  it('preserves source text and model output after a user correction and relink', () => {
    const initial = graphFixture()
    const corrected = correctEntity(initial, 'v2', 'Mezzanine', 'value')
    const relinked = relink(corrected, 'v2', 'l2')
    const reviewed = reviewEntity(relinked, 'v2')
    expect(reviewed.entities[2]).toMatchObject({
      id: 'v2', text: 'Loft & mezzanine', correctedText: 'Mezzanine', reviewed: true,
      boxes: initial.entities[2].boxes, confidence: initial.entities[2].confidence,
    })
    expect(reviewed.links).toContainEqual({
      labelId: 'l2', valueId: 'v2', score: null, uncertain: false, reviewed: true,
    })
    expect(reviewed.originalLinks).toEqual(initial.links)
    expect(initial.entities[2].correctedText).toBeUndefined()
    expect(initial.links[1].labelId).toBe('l1')
  })

  it('escapes untrusted labels and values in standalone HTML', () => {
    let graph = correctEntity(graphFixture(), 'l1', '<entity-label> & notes', 'label')
    graph = correctEntity(graph, 'v2', '<script type="text/plain">Text marker</script>', 'value')
    const html = exportGraph(graph, 'html').content
    expect(html).toContain('&lt;entity-label&gt; &amp; notes')
    expect(html).toContain('&lt;script')
    expect(html).not.toContain('<script')
    expect(html).not.toContain('<entity-label>')
    expect(JSON.parse(exportGraph(graph, 'json').content)).toMatchObject({
      schemaVersion: 1,
      entities: expect.arrayContaining([expect.objectContaining({
        text: 'Room',
        correctedText: '<entity-label> & notes',
        boxes: [{ x: 1, y: 2, width: 12, height: 4 }],
      })]),
    })
  })
})