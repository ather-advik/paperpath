import type { Box, Graph } from '../src/types'

export type GroundTruth = {
  entities: Pick<Graph['entities'][number], 'id' | 'text' | 'type' | 'order' | 'boxes'>[]
  links: Pick<Graph['links'][number], 'labelId' | 'valueId'>[]
  transcript: string
  width: number
  height: number
}

export function editDistance<T>(left: readonly T[], right: readonly T[]): number {
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index)
  for (const [row, item] of left.entries()) {
    const next = [row + 1]
    for (const [column, comparison] of right.entries()) {
      next.push(Math.min(
        next[column] + 1,
        previous[column + 1] + 1,
        previous[column] + Number(item !== comparison),
      ))
    }
    previous = next
  }
  return previous[right.length]
}

function intersectionOverUnion(a: Box, b: Box): number {
  const width = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x))
  const height = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y))
  const intersection = width * height
  return intersection / (a.width * a.height + b.width * b.height - intersection || 1)
}

function normalizedEnvelope(boxes: Box[], width: number, height: number): Box {
  const left = Math.min(...boxes.map(box => box.x)) / width
  const top = Math.min(...boxes.map(box => box.y)) / height
  const right = Math.max(...boxes.map(box => box.x + box.width)) / width
  const bottom = Math.max(...boxes.map(box => box.y + box.height)) / height
  return { x: left, y: top, width: right - left, height: bottom - top }
}

function scores(correct: number, predicted: number, truth: number) {
  const precision = predicted ? correct / predicted : 0
  const recall = truth ? correct / truth : 0
  return { precision, recall, f1: precision + recall ? 2 * precision * recall / (precision + recall) : 0 }
}

function normalize(text: string) {
  return text.toLowerCase().replace(/\s+/g, ' ').trim()
}

export function evaluateOcr(graph: Graph, truth: GroundTruth, latencyMs: number) {
  const recognizedText = [...graph.entities].sort((a, b) => a.order - b.order).map(entity => entity.text).join(' ')
  const raw = normalize(recognizedText)
  const reference = normalize(truth.transcript)
  const words = reference.split(' ')
  const candidates = graph.entities.flatMap(prediction => truth.entities.map(annotation => ({
    prediction,
    annotation,
    iou: intersectionOverUnion(
      normalizedEnvelope(prediction.boxes, graph.width, graph.height),
      normalizedEnvelope(annotation.boxes, truth.width, truth.height),
    ),
  }))).filter(pair => pair.iou >= 0.5).sort((a, b) => b.iou - a.iou)

  const matched = new Map<string, string>()
  const used = new Set<string>()
  let correctEntities = 0
  for (const { prediction, annotation } of candidates) {
    if (matched.has(prediction.id) || used.has(annotation.id)) continue
    matched.set(prediction.id, annotation.id)
    used.add(annotation.id)
    correctEntities += Number(prediction.type === annotation.type)
  }

  const linkKey = (label: string | undefined, value: string | undefined) => JSON.stringify([label, value])
  const truthLinks = new Set(truth.links.map(link => linkKey(link.labelId, link.valueId)))
  const acceptedLinks = graph.links.filter(link => !link.uncertain)
  const correctLinks = acceptedLinks.filter(link => truthLinks.has(linkKey(
    matched.get(link.labelId),
    matched.get(link.valueId),
  ))).length

  return {
    protocol: 'Single held-out original synthetic PNG in desktop Chromium. Elapsed time from upload to accessible export availability includes initial OCR worker startup. WER and CER lowercase and collapse whitespace. Entity metrics use greedy one-to-one normalized bounding-box IoU ≥ 0.50 and exact semantic type. Relationship metrics exclude tentative links and require matching ground-truth endpoints.',
    fixture: 'unseen.png',
    words: words.length,
    wordErrorRate: editDistance(raw.split(' ').filter(Boolean), words) / words.length,
    characters: [...reference].length,
    characterErrorRate: editDistance([...raw], [...reference]) / [...reference].length,
    latencyMs: Math.round(latencyMs),
    entity: scores(correctEntities, graph.entities.length, truth.entities.length),
    relationship: scores(correctLinks, acceptedLinks.length, truth.links.length),
    acceptedLinks: acceptedLinks.length,
    tentativeLinks: graph.links.length - acceptedLinks.length,
  }
}