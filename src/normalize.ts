import type { Block, Bbox, Word } from 'tesseract.js'
import type { Box, OcrEntity } from './types'

type ScannedWord = Pick<Word, 'text' | 'confidence' | 'bbox'>

function clipBox(bbox: Bbox, pageWidth: number, pageHeight: number): Box {
  const x = Math.max(0, bbox.x0)
  const y = Math.max(0, bbox.y0)
  return { x, y, width: Math.min(pageWidth, bbox.x1) - x, height: Math.min(pageHeight, bbox.y1) - y }
}

export function normalizeOcr(blocks: Block[] | null, width: number, height: number): OcrEntity[] {
  const segments: { words: ScannedWord[]; boxes: Box[]; y: number; x: number; height: number }[] = []
  for (const block of blocks ?? []) {
    for (const paragraph of block.paragraphs) {
      for (const line of paragraph.lines) {
        const words: ScannedWord[] = []
        const boxes: Box[] = []
        function flush() {
          if (!words.length) return
          const y = Math.min(...boxes.map(box => box.y))
          const bottom = Math.max(...boxes.map(box => box.y + box.height))
          const x = boxes[0].x
          segments.push({ words: words.splice(0), boxes: boxes.splice(0), y, x, height: bottom - y })
        }
        for (const word of line.words) {
          const text = word.text.trim()
          const box = clipBox(word.bbox, width, height)
          if (!text || !(box.width > 0 && box.height > 0)) continue
          const previous = boxes.at(-1)
          const endsLabel = /[A-Za-z]:$/.test(words.at(-1)?.text ?? '') && words.length <= 7
          if (previous && (endsLabel || box.x - previous.x - previous.width > Math.max(width * .018, box.height * 1.05))) {
            flush()
          }
          words.push({ text, bbox: word.bbox, confidence: word.confidence })
          boxes.push(box)
        }
        flush()
      }
    }
  }

  segments.sort((a, b) => a.y - b.y || a.x - b.x)
  const readingOrder: typeof segments = []
  let row: typeof segments = []
  for (const segment of segments) {
    const anchor = row[0]
    if (anchor && segment.y - anchor.y > Math.min(anchor.height, segment.height) * .6) {
      readingOrder.push(...row.sort((a, b) => a.x - b.x))
      row = []
    }
    row.push(segment)
  }
  readingOrder.push(...row.sort((a, b) => a.x - b.x))
  return readingOrder.map(({ words, boxes }, order) => ({
    id: `source-${order + 1}`,
    text: words.map(word => word.text).join(' '),
    boxes,
    confidence: words.reduce((sum, word) => sum + (
      Number.isFinite(word.confidence) ? Math.max(0, Math.min(word.confidence, 100)) / 100 : 0
    ), 0) / words.length,
    order,
  }))
}
