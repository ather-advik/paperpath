export const MAX_FILE_BYTES = 12 * 1024 * 1024
const MAX_EDGE = 5000
const MAX_PIXELS = 12_000_000

export type DocumentKind = 'png' | 'jpeg' | 'pdf'
type RasterKind = Exclude<DocumentKind, 'pdf'>

export function assertDimensions(width: number, height: number) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new Error('The document has invalid dimensions.')
  }
  if (width > MAX_EDGE || height > MAX_EDGE || width * height > MAX_PIXELS) {
    throw new Error('The page exceeds the 5,000-pixel edge or 12-megapixel limit.')
  }
}

const mime: Record<DocumentKind, string> = { png: 'image/png', jpeg: 'image/jpeg', pdf: 'application/pdf' }
const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10]
const jpegSignature = [255, 216, 255]
const pdfSignature = [37, 80, 68, 70, 45]

export async function validateFile(file: File): Promise<DocumentKind> {
  if (!file.size || file.size > MAX_FILE_BYTES) {
    throw new Error('Choose a nonempty document up to 12 MB.')
  }
  const extension = file.name.toLowerCase().split('.').pop()
  const kind = extension === 'jpg' ? 'jpeg' : extension
  if (kind !== 'png' && kind !== 'jpeg' && kind !== 'pdf') {
    throw new Error('Choose a JPG, PNG, or single-page PDF.')
  }
  const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer())
  const signature = { png: pngSignature, jpeg: jpegSignature, pdf: pdfSignature }[kind]
  if ((file.type && file.type !== 'application/octet-stream' && file.type !== mime[kind])
    || !signature.every((byte, index) => bytes[index] === byte)) {
    throw new Error('The file does not match its stated document format.')
  }
  return kind
}

const jpegFrameMarkers = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf])

export function readRasterDimensions(data: ArrayBuffer, kind: RasterKind) {
  const view = new DataView(data)
  if (kind === 'png' && view.byteLength >= 33 && view.getUint32(8) === 13 && view.getUint32(12) === 0x49484452) {
    const width = view.getUint32(16)
    const height = view.getUint32(20)
    assertDimensions(width, height)
    return { width, height }
  }
  if (kind === 'jpeg') {
    let index = 2
    while (index + 4 <= view.byteLength && view.getUint8(index) === 255) {
      do { index++ } while (index < view.byteLength && view.getUint8(index) === 255)
      if (index + 3 > view.byteLength) break
      const marker = view.getUint8(index++)
      if (marker === 0xda || marker === 0xd9) break
      const length = view.getUint16(index)
      if (length < 2 || index + length > view.byteLength) break
      if (jpegFrameMarkers.has(marker) && length >= 8) {
        const width = view.getUint16(index + 5)
        const height = view.getUint16(index + 3)
        assertDimensions(width, height)
        return { width, height }
      }
      index += length
    }
  }
  throw new Error('The image header is incomplete or malformed.')
}

export function assertStaticPng(data: ArrayBuffer): void {
  const view = new DataView(data)
  // A valid APNG declares animation before the first image-data chunk.
  let offset = 33
  while (offset + 12 <= view.byteLength) {
    const length = view.getUint32(offset)
    const type = view.getUint32(offset + 4)
    if (length > view.byteLength - offset - 12) break
    if (type === 0x6163544c) throw new Error('Choose a still PNG rather than an animated PNG.')
    if (type === 0x49444154) return
    offset += length + 12
  }
  throw new Error('The PNG has no complete image-data chunk.')
}
