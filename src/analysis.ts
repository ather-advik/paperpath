import { assertDimensions, assertStaticPng, readRasterDimensions, validateFile } from './document'
import { predict } from './ml/inference'
import { runtimeCacheReady } from './runtime-cache'
import type { Graph, OcrEntity } from './types'

type Progress = (message: string, fraction: number) => void

const runtime = new URL(`${import.meta.env.BASE_URL}runtime/`, document.baseURI)
const MAX_ENTITIES = 500

async function drawPdf(file: File, canvas: HTMLCanvasElement, signal: AbortSignal) {
  const [{ getDocument, GlobalWorkerOptions }, { default: workerUrl }] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  signal.throwIfAborted()
  GlobalWorkerOptions.workerSrc = workerUrl
  const data = new Uint8Array(await file.arrayBuffer())
  signal.throwIfAborted()
  const asset = new URL('pdf/', runtime)
  const loading = getDocument({
    data,
    stopAtErrors: true,
    maxImageSize: 12_000_000,
    canvasMaxAreaInBytes: 48_000_000,
    enableXfa: false,
    cMapUrl: new URL('cmaps/', asset).href,
    standardFontDataUrl: new URL('standard_fonts/', asset).href,
    wasmUrl: new URL('wasm/', asset).href,
    iccUrl: new URL('iccs/', asset).href,
  })
  let render: import('pdfjs-dist').RenderTask | undefined
  const cancel = () => {
    if (render) render.cancel()
    else void destroy()
  }
  let cleanup: Promise<void> | undefined
  const destroy = () => cleanup ??= loading.destroy().catch(() => {})
  signal.addEventListener('abort', cancel, { once: true })
  try {
    const pdf = await loading.promise
    signal.throwIfAborted()
    if (pdf.numPages !== 1) throw new Error('Choose a PDF containing exactly one page.')
    const page = await pdf.getPage(1)
    signal.throwIfAborted()
    const viewport = page.getViewport({ scale: 2 })
    const width = Math.ceil(viewport.width)
    const height = Math.ceil(viewport.height)
    assertDimensions(width, height)
    canvas.width = width
    canvas.height = height
    render = page.render({ canvas, viewport, annotationMode: 0, background: '#fff' })
    await render.promise
  } catch (error) {
    signal.throwIfAborted()
    if (error instanceof Error && (error.message.startsWith('Choose a PDF') || error.message.startsWith('The page exceeds')
      || error.message.startsWith('The document has invalid'))) throw error
    throw new Error('The PDF could not be rendered. Choose an unencrypted, valid single-page PDF.')
  } finally {
    signal.removeEventListener('abort', cancel)
    await destroy()
  }
}

async function drawImage(file: File, canvas: HTMLCanvasElement, kind: 'png' | 'jpeg', signal: AbortSignal) {
  const bytes = await file.arrayBuffer()
  readRasterDimensions(bytes, kind)
  if (kind === 'png') assertStaticPng(bytes)
  signal.throwIfAborted()
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error('The image could not be decoded.') })
  try {
    signal.throwIfAborted()
    assertDimensions(bitmap.width, bitmap.height)
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('This browser could not create a drawing surface.')
    context.fillStyle = 'white'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0)
  } finally {
    bitmap.close()
  }
}

function recognize(image: Blob, width: number, height: number, signal: AbortSignal, progress: Progress) {
  signal.throwIfAborted()
  const worker = new Worker(new URL('./ocr.worker.ts', import.meta.url), { type: 'module' })
  return new Promise<OcrEntity[]>((resolve, reject) => {
    const cleanup = () => {
      worker.terminate()
      signal.removeEventListener('abort', cancel)
    }
    const fail = () => {
      cleanup()
      reject(new Error('The local OCR engine could not complete. Check that the application runtime assets are available and retry.'))
    }
    const cancel = () => {
      cleanup()
      reject(signal.reason)
    }
    signal.addEventListener('abort', cancel, { once: true })
    worker.onerror = fail
    worker.onmessageerror = fail
    worker.onmessage = ({ data }) => {
      if (data.type === 'progress') {
        progress('Reading text on this device', .24 + .66 * Math.max(0, Math.min(1, data.progress)))
      } else if (data.type === 'done') {
        cleanup()
        resolve(data.entities)
      } else {
        fail()
      }
    }
    try {
      worker.postMessage({ image, width, height, runtime: new URL('ocr', runtime).href })
    } catch {
      fail()
    }
  })
}

export async function analyze(file: File, signal: AbortSignal, progress: Progress): Promise<{ graph: Graph; image: Blob }> {
  const timeout = new AbortController()
  const deadline = window.setTimeout(() => timeout.abort(new Error('Analysis exceeded two minutes. Try a smaller scan.')), 120_000)
  const work = AbortSignal.any([signal, timeout.signal])
  const canvas = document.createElement('canvas')
  try {
    work.throwIfAborted()
    progress('Checking document', .02)
    const kind = await validateFile(file)
    work.throwIfAborted()
    await runtimeCacheReady
    work.throwIfAborted()
    progress('Preparing page', .1)
    if (kind === 'pdf') await drawPdf(file, canvas, work)
    else await drawImage(file, canvas, kind, work)
    work.throwIfAborted()
    const width = canvas.width
    const height = canvas.height
    const image = await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => {
      if (blob) resolve(blob)
      else reject(new Error('The page could not be converted to a preview.'))
    }, 'image/png'))
    canvas.width = canvas.height = 0
    progress('Starting local OCR', .22)
    const source = await recognize(image, width, height, work, progress)
    work.throwIfAborted()

    if (source.length > MAX_ENTITIES) throw new Error('This page has too many text regions. Try a simpler single-page form.')
    progress('Reconstructing document structure', .94)
    const { classes, links } = predict(source, width, height)
    const graph: Graph = {
      name: file.name,
      width,
      height,
      entities: source.map((entity, index) => ({ ...entity, ...classes[index], reviewed: false })),
      links: links.map(link => ({ ...link, reviewed: false })),
    }
    progress('Analysis complete', 1)
    return { graph, image }
  } finally {
    canvas.width = canvas.height = 0
    window.clearTimeout(deadline)
  }
}
