import type { Box, Entity, EntityType, Graph } from './types'

export interface Field {
  id: string
  label: Entity
  values: Entity[]
  uncertain: boolean
}

export function displayText(entity: Entity): string {
  return entity.correctedText ?? entity.text
}

export function entityNeedsReview(entity: Entity): boolean {
  return !entity.reviewed && ((entity.confidence !== null && entity.confidence < .75) || (entity.score !== null && entity.score < .70))
}

export function fields(graph: Graph): Field[] {
  const entities = new Map(graph.entities.map(entity => [entity.id, entity]))
  const valueLinks = new Map<string, Graph['links']>()
  for (const link of graph.links) {
    const entries = valueLinks.get(link.labelId) ?? []
    entries.push(link)
    valueLinks.set(link.labelId, entries)
  }
  return graph.entities.filter(entity => entity.type === 'label').map(label => {
    const links = valueLinks.get(label.id) ?? []
    const values = links.map(link => entities.get(link.valueId)).filter((entity): entity is Entity => entity?.type === 'value')
      .sort((a, b) => a.order - b.order)
    const missing = !values.some(value => displayText(value).trim())
    return {
      id: label.id,
      label,
      values,
      uncertain: missing || entityNeedsReview(label) || values.some(entityNeedsReview)
        || links.some(link => link.uncertain && !link.reviewed),
    }
  }).sort((a, b) => a.label.order - b.label.order)
}

export function correctEntity(graph: Graph, id: string, text: string, type: EntityType): Graph {
  const target = graph.entities.find(entity => entity.id === id)
  if (!target) return graph
  const entities = graph.entities.map(entity => entity.id === id ? {
    ...entity,
    correctedText: text.trim(),
    originalType: entity.originalType ?? entity.type,
    type,
    reviewed: true,
  } : entity)
  const links = graph.links.filter(link => (link.labelId !== id || type === 'label') && (link.valueId !== id || type === 'value'))
  return { ...graph, entities, links, originalLinks: graph.originalLinks ?? graph.links }
}

export function relink(graph: Graph, valueId: string, labelId: string | null): Graph {
  const value = graph.entities.find(entity => entity.id === valueId)
  const label = graph.entities.find(entity => entity.id === labelId)
  if (value?.type !== 'value' || (labelId !== null && label?.type !== 'label')) return graph
  const links = graph.links.filter(link => link.valueId !== valueId)
  if (labelId !== null) {
    const original = (graph.originalLinks ?? graph.links).find(link => link.labelId === labelId && link.valueId === valueId)
    links.push({ labelId, valueId, score: original?.score ?? null, uncertain: original?.uncertain ?? false, reviewed: true })
  }
  return { ...graph, links, originalLinks: graph.originalLinks ?? graph.links }
}

export function reviewEntity(graph: Graph, id: string): Graph {
  if (!graph.entities.some(entity => entity.id === id)) return graph
  return {
    ...graph,
    entities: graph.entities.map(entity => entity.id === id ? { ...entity, reviewed: true } : entity),
  }
}


export function addManualEntity(graph: Graph, input: {
  text: string
  type: EntityType
  box: Box
  relatedId?: string
}): { graph: Graph; entity: Entity } {
  const text = input.text.trim()
  const { x, y, width, height } = input.box
  if (!text || text.length > 1000) throw new Error('Enter between 1 and 1,000 characters.')
  if (![x, y, width, height].every(Number.isInteger) || x < 0 || y < 0 || width < 1 || height < 1
    || x + width > graph.width || y + height > graph.height) {
    throw new Error('Choose a region entirely inside the page using whole pixels.')
  }
  if (!['header', 'label', 'value', 'other'].includes(input.type)) throw new Error('Choose an entity type.')
  const related = graph.entities.find(entity => entity.id === input.relatedId)
  if (input.relatedId && !(input.type === 'label' && related?.type === 'value'
    || input.type === 'value' && related?.type === 'label')) {
    throw new Error('A link requires a label and a value.')
  }

  const ids = new Set(graph.entities.map(entity => entity.id))
  let suffix = graph.entities.length + 1
  while (ids.has(`manual-${suffix}`)) suffix++
  const ordered = [...graph.entities].sort((a, b) => a.order - b.order)
  const followsBox = (entity: Entity) => {
    const first = entity.boxes[0]
    if (!first) return false
    const rowTolerance = Math.min(height, first.height) * .6
    return first.y > y + rowTolerance || (Math.abs(first.y - y) <= rowTolerance && first.x > x)
  }
  const later = ordered.findIndex(followsBox)
  const index = later < 0 ? ordered.length : later
  const previousOrder = ordered[index - 1]?.order
  const nextOrder = ordered[index]?.order
  const order = previousOrder === undefined ? (nextOrder ?? 1) - 1
    : nextOrder === undefined ? previousOrder + 1 : (previousOrder + nextOrder) / 2
  const entity: Entity = {
    id: `manual-${suffix}`,
    text: '',
    correctedText: text,
    boxes: [{ x, y, width, height }],
    order,
    type: input.type,
    provenance: 'manual',
    confidence: null,
    score: null,
    reviewed: true,
  }
  ordered.splice(index, 0, entity)
  const next = { ...graph, entities: ordered, originalLinks: graph.originalLinks ?? graph.links }
  if (!related) return { graph: next, entity }
  const labelId = entity.type === 'label' ? entity.id : related.id
  const valueId = entity.type === 'value' ? entity.id : related.id
  return { graph: relink(next, valueId, labelId), entity }
}

export function removeManualEntity(graph: Graph, id: string): Graph {
  if (!graph.entities.some(entity => entity.id === id && entity.provenance === 'manual')) return graph
  return {
    ...graph,
    entities: graph.entities.filter(entity => entity.id !== id),
    links: graph.links.filter(link => link.labelId !== id && link.valueId !== id),
  }
}

type Format = 'html' | 'json' | 'txt' | 'report'

function escapeHtml(text: string): string {
  const escapes: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
  return text.replace(/[&<>"']/g, character => escapes[character])
}

export function exportGraph(graph: Graph, format: Format): { content: string; type: string; extension: string } {
  if (format === 'json') {
    return { content: JSON.stringify({ schemaVersion: 1, ...graph }, null, 2), type: 'application/json', extension: 'json' }
  }
  const structured = fields(graph)
  const listed = new Set(structured.flatMap(field => [field.label.id, ...field.values.map(value => value.id)]))
  const remaining = graph.entities.filter(entity => !listed.has(entity.id)).sort((a, b) => a.order - b.order)
  const status = (field: Field) => field.uncertain ? ' [Needs review]' : ''
  const source = (entity: Entity) => `[${entity.id}]`
  const valueText = (field: Field) => field.values.filter(value => displayText(value)).map(value => `${displayText(value)} ${source(value)}`).join(' | ') || 'No value identified'
  const fieldLines = structured.map(field => `${displayText(field.label)} ${source(field.label)}: ${valueText(field)}${status(field)}`)
  const otherLines = remaining.map(entity => `${displayText(entity)} ${source(entity)}${entityNeedsReview(entity) ? ' [Needs review]' : ''}`)
  if (format === 'html') {
    const positions = new Map([...graph.entities].sort((a, b) => a.order - b.order).map((entity, index) => [entity.id, index + 1]))
    const sourceRef = (entity: Entity) => `<a href="#${escapeHtml(entity.id)}">Evidence ${positions.get(entity.id)}</a>`
    const definitionList = structured.length ? `<h2>Fields</h2><dl>${structured.map(field => {
      const values = field.values.filter(value => displayText(value))
      const evidence = values.map(value => `${escapeHtml(displayText(value))} (${sourceRef(value)})`).join('; ')
      return `<dt>${escapeHtml(displayText(field.label))} (${sourceRef(field.label)})</dt><dd>${evidence || 'No value identified'}${status(field)}</dd>`
    }).join('\n')}</dl>` : ''
    const other = remaining.length ? `<h2>Additional text</h2><ul>${remaining.map(entity => (
      `<li>${escapeHtml(displayText(entity))} (${sourceRef(entity)})${entityNeedsReview(entity) ? ' [Needs review]' : ''}</li>`
    )).join('\n')}</ul>` : ''
    const evidence = [...graph.entities].sort((a, b) => a.order - b.order).map(entity => (
      `<li id="${escapeHtml(entity.id)}">${escapeHtml(entity.provenance === 'manual' ? 'Manual transcription: ' + displayText(entity) : entity.text)}. Source location: ${entity.boxes.map(box => (
        `${box.x}, ${box.y}, ${box.width}, ${box.height}`
      )).join('; ')}.</li>`
    )).join('\n')
    return {
      content: `<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(graph.name)} | PaperPath</title><main><h1>${escapeHtml(graph.name)}</h1><p>PaperPath extraction. Review against the source document.</p>${definitionList}${other}<h2>Source evidence</h2><p>Word boxes are listed as x, y, width, height in page pixels.</p><ol>${evidence}</ol></main></html>`,
      type: 'text/html;charset=utf-8',
      extension: 'html',
    }
  }
  if (format === 'report') {
    const report = [
      'PaperPath review report', graph.name, '',
      ...fieldLines, ...otherLines, '', 'Source text and review status',
      ...graph.entities.map(entity => `${source(entity)} ${entity.type} | ${entity.reviewed ? 'reviewed' : 'unreviewed'} | ${entity.provenance === 'manual' ? 'manual transcription' : `OCR ${Math.round((entity.confidence ?? 0) * 100)}% | model score ${entity.score?.toFixed(3) ?? 'unavailable'}`}
  OCR: ${entity.text}${entity.correctedText === undefined ? '' : `\n  Correction: ${entity.correctedText}`}`),
      '', 'Relationships',
      ...graph.links.map(link => `${link.labelId} → ${link.valueId} | ${link.reviewed ? 'reviewed' : link.uncertain ? 'uncertain' : 'unreviewed'} | ${link.score === null ? 'manual' : `model score ${link.score.toFixed(3)}`}`),
    ]
    return { content: report.join('\n'), type: 'text/plain;charset=utf-8', extension: 'review.txt' }
  }
  return {
    content: [graph.name, '', ...fieldLines, '', ...otherLines].join('\n'),
    type: 'text/plain;charset=utf-8',
    extension: 'txt',
  }
}
