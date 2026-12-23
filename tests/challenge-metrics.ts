import type { Box, EntityType, Graph } from '../src/types'
import type { ChallengeTruth } from './challenge-fixtures'

type Counts = { tp: number; fp: number; fn: number }
type ErrorCounts = { edits: number; total: number }
const classes: EntityType[] = ['header', 'label', 'value', 'other']
const empty = (): Counts => ({ tp: 0, fp: 0, fn: 0 })

function enclosing(boxes: Box[]): Box {
  const x = Math.min(...boxes.map(box => box.x))
  const y = Math.min(...boxes.map(box => box.y))
  const width = Math.max(...boxes.map(box => box.x + box.width)) - x
  const height = Math.max(...boxes.map(box => box.y + box.height)) - y
  return { x, y, width, height }
}

function iou(a: Box, b: Box): number {
  const width = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x))
  const height = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y))
  const intersection = width * height
  const union = a.width * a.height + b.width * b.height - intersection
  return union > 0 ? intersection / union : 0
}

function normalize(text: string): string {
  return text.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim()
}

function editDistance(gold: string[], prediction: string[]): number {
  let previous = Array.from({ length: prediction.length + 1 }, (_, index) => index)
  for (const [index, expected] of gold.entries()) {
    const next = [index + 1]
    for (const [column, actual] of prediction.entries()) {
      next.push(Math.min(
        next[column] + 1,
        previous[column + 1] + 1,
        previous[column] + Number(expected !== actual),
      ))
    }
    previous = next
  }
  return previous[prediction.length]
}

const ratio = (a: number, b: number) => b ? a / b : 0

export function rates({ tp, fp, fn }: Counts) {
  return { tp, fp, fn, precision: ratio(tp, tp + fp), recall: ratio(tp, tp + fn), f1: ratio(2 * tp, 2 * tp + fp + fn) }
}

function readings(nodes: { text: string; boxes: Box[] }[]): string {
  // Match the geometry-based application reading order on multi-column forms.
  // Similar baselines share a left-to-right reading group.
  const entries = nodes.map(node => ({ ...node, box: enclosing(node.boxes) }))
    .sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x)
  const groups: typeof entries[] = []
  for (const entry of entries) {
    const group = groups.at(-1)
    if (group && Math.abs(entry.box.y - group[0].box.y) <= Math.min(group[0].box.height, entry.box.height) * .56) group.push(entry)
    else groups.push([entry])
  }
  return normalize(groups.flatMap(group => group.sort((a, b) => a.box.x - b.box.x)).map(node => node.text).join(' '))
}

export function measureChallenge(truth: ChallengeTruth, graph: Graph | null, latencyMs: number, error?: string) {
  const results = graph?.entities ?? []
  const candidateMatches = truth.entities.flatMap((expected, expectedIndex) => results.map((actual, actualIndex) => ({
    expectedIndex, actualIndex, overlap: iou(enclosing(expected.boxes), enclosing(actual.boxes)),
  }))).filter(match => match.overlap >= .5).sort((a, b) =>
    b.overlap - a.overlap || a.expectedIndex - b.expectedIndex || a.actualIndex - b.actualIndex,
  )
  const usedTruth = new Set<number>()
  const usedPredictions = new Set<number>()
  const validIds = new Map<string, string>()
  const entity = Object.fromEntries(classes.map(type => [type, empty()])) as Record<EntityType, Counts>
  const failureCases: { issue: string; expected?: string; predicted?: string }[] = []
  for (const { expectedIndex, actualIndex } of candidateMatches) {
    if (usedTruth.has(expectedIndex) || usedPredictions.has(actualIndex)) continue
    usedTruth.add(expectedIndex)
    usedPredictions.add(actualIndex)
    const expected = truth.entities[expectedIndex]
    const actual = results[actualIndex]
    if (expected.type === actual.type) {
      entity[expected.type].tp++
      validIds.set(actual.id, expected.id)
    } else {
      entity[expected.type].fn++
      entity[actual.type].fp++
      failureCases.push({ issue: 'wrong entity type', expected: expected.text + ' [' + expected.type + ']', predicted: actual.text + ' [' + actual.type + ']' })
    }
  }
  truth.entities.forEach((expected, index) => {
    if (!usedTruth.has(index)) entity[expected.type].fn++
  })
  results.forEach((actual, index) => {
    if (!usedPredictions.has(index)) entity[actual.type].fp++
  })

  const relationshipTruth = new Set(truth.links.map(([label, value]) => label + '/' + value))
  const links = graph?.links ?? []
  function countLinks(includeTentative: boolean): Counts {
    const matched = new Set<string>()
    let fp = 0
    for (const link of links) {
      if (link.uncertain && !includeTentative) continue
      const key = validIds.get(link.labelId) + '/' + validIds.get(link.valueId)
      if (relationshipTruth.has(key) && !matched.has(key)) matched.add(key)
      else fp++
    }
    if (!includeTentative) {
      for (const [label, value] of truth.links) {
        if (matched.has(label + '/' + value)) continue
        const pair = [label, value].map(id => truth.entities.find(node => node.id === id)?.text)
        failureCases.push({ issue: 'missed accepted link', expected: pair.join(' → ') })
      }
    }
    return { tp: matched.size, fp, fn: relationshipTruth.size - matched.size }
  }

  const expectedReading = readings(truth.entities)
  const actualReading = normalize([...results].sort((a, b) => a.order - b.order).map(node => node.text).join(' '))
  const tokens = (value: string) => value ? value.split(' ') : []
  const words = tokens(expectedReading)
  const chars = [...expectedReading]
  return {
    id: truth.id, style: truth.style, scan: truth.scan, success: graph !== null, error, latencyMs,
    word: { edits: editDistance(words, tokens(actualReading)), total: words.length },
    character: { edits: editDistance(chars, [...actualReading]), total: chars.length },
    entity,
    acceptedLinks: countLinks(false),
    allLinks: countLinks(true),
    failureCases: failureCases.slice(0, 6),
  }
}

export type ChallengeResult = ReturnType<typeof measureChallenge>

function addCounts(a: Counts, b: Counts): Counts {
  return { tp: a.tp + b.tp, fp: a.fp + b.fp, fn: a.fn + b.fn }
}

function errorRate(list: ErrorCounts[]) {
  const edits = list.reduce((sum, record) => sum + record.edits, 0)
  const total = list.reduce((sum, record) => sum + record.total, 0)
  return { edits, total, rate: ratio(edits, total) }
}

export function aggregateChallenge(docs: ChallengeResult[]) {
  const byType = Object.fromEntries(classes.map(type => [type, rates(docs.map(doc => doc.entity[type]).reduce(addCounts, empty()))]))
  const totals = Object.values(byType).reduce(addCounts, empty())
  const latency = docs.map(doc => doc.latencyMs).sort((a, b) => a - b)
  const quantile = (p: number) => latency[Math.max(0, Math.ceil(p * latency.length) - 1)] ?? null
  return {
    documents: docs.length,
    successfulImports: docs.filter(doc => doc.success).length,
    failedImports: docs.filter(doc => !doc.success).length,
    wordErrorRate: errorRate(docs.map(doc => doc.word)),
    characterErrorRate: errorRate(docs.map(doc => doc.character)),
    entities: {
      micro: rates(totals), byType,
      macro: {
        precision: Object.values(byType).reduce((sum, rate) => sum + rate.precision, 0) / classes.length,
        recall: Object.values(byType).reduce((sum, rate) => sum + rate.recall, 0) / classes.length,
        f1: Object.values(byType).reduce((sum, rate) => sum + rate.f1, 0) / classes.length,
      },
    },
    acceptedLinks: rates(docs.map(doc => doc.acceptedLinks).reduce(addCounts, empty())),
    allLinks: rates(docs.map(doc => doc.allLinks).reduce(addCounts, empty())),
    latencyMs: { median: quantile(.5), p95: quantile(.95) },
  }
}
