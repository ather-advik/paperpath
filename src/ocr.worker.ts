import { createWorker, OEM, PSM } from 'tesseract.js'
import { normalizeOcr } from './normalize'

type Input = { image: Blob; width: number; height: number; runtime: string }

self.onmessage = async ({ data }: MessageEvent<Input>) => {
  const { image, width, height, runtime } = data
  let worker: Awaited<ReturnType<typeof createWorker>> | undefined
  let failed = false
  function fail() {
    if (failed) return
    failed = true
    self.postMessage({ type: 'error' })
  }
  try {
    worker = await createWorker('eng', OEM.LSTM_ONLY, {
      workerPath: `${runtime}/worker.min.js`,
      corePath: runtime,
      langPath: runtime,
      workerBlobURL: false,
      cacheMethod: 'none',
      errorHandler: fail,
      logger: ({ status, progress }) => {
        if (status === 'recognizing text') self.postMessage({ type: 'progress', progress })
      },
    })
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT })
    const result = await worker.recognize(image, {}, { blocks: true, text: false })
    self.postMessage({ type: 'done', entities: normalizeOcr(result.data.blocks, width, height) })
  } catch {
    fail()
  } finally {
    await worker?.terminate()
  }
}
