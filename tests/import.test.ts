import type { Block } from 'tesseract.js'
import { describe, expect, it } from 'vitest'
import { MAX_FILE_BYTES, readRasterDimensions, validateFile } from '../src/document'
import { normalizeOcr } from '../src/normalize'

function word(text: string, confidence: number, x0: number, y0: number, x1: number, y1: number) {
  return { text, confidence, bbox: { x0, y0, x1, y1 } }
}

describe('OCR normalization', () => {
  it('clips boxes, filters empty words and separates distant or colon-delimited regions', () => {
    const blocks = [{
      paragraphs: [{ lines: [
        { words: [word('Footer', 106, 2, 97, 40, 110)] },
        { words: [
          word(' Room: ', 80, -2, 20, 31, 30),
          word('Annex', 95, 33, 20, 61, 30),
          word(' ', 0, 62, 20, 63, 30),
          word('Floor', 90, 77, 20, 102, 30),
        ] },
      ] }],
    }] as unknown as Block[]
    const entities = normalizeOcr(blocks, 100, 100)
    expect(entities.map(entity => [entity.order, entity.text, entity.confidence])).toEqual([
      [0, 'Room:', 0.8],
      [1, 'Annex', 0.95],
      [2, 'Floor', 0.9],
      [3, 'Footer', 1],
    ])
    expect(entities[0].boxes[0]).toEqual({ x: 0, y: 20, width: 31, height: 10 })
    expect(entities[2].boxes[0].width).toBe(23)
    expect(entities[3].boxes[0].height).toBe(3)
    expect(normalizeOcr(null, 100, 100)).toEqual([])
  })
})

describe('local input validation', () => {
  it('checks the extension, MIME and leading signature', async () => {
    const pngSignature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])
    await expect(validateFile(new File([pngSignature], 'scan.PNG', { type: 'image/png' }))).resolves.toBe('png')
    await expect(validateFile(new File([pngSignature], 'scan.jpeg', { type: 'image/jpeg' }))).rejects.toThrow(/format/i)
    await expect(validateFile(new File([pngSignature], 'scan.png', { type: 'text/plain' }))).rejects.toThrow(/format/i)
    await expect(validateFile(new File([new Uint8Array(MAX_FILE_BYTES + 1)], 'scan.png'))).rejects.toThrow(/12 MB/)
  })

  it('enforces dimensions from the original header before raster decoding', () => {
    const header = new ArrayBuffer(33)
    const view = new DataView(header)
    view.setUint32(8, 13)
    view.setUint32(12, 0x49484452)
    view.setUint32(16, 5001)
    view.setUint32(20, 5)
    expect(() => readRasterDimensions(header, 'png')).toThrow(/pixel/i)
    view.setUint32(16, 5000)
    view.setUint32(20, 2401)
    expect(() => readRasterDimensions(header, 'png')).toThrow(/megapixel/i)
    view.setUint32(16, 1200)
    view.setUint32(20, 1600)
    expect(readRasterDimensions(header, 'png')).toEqual({ width: 1200, height: 1600 })
  })
})