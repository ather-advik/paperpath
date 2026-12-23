import { copyFile, cp, mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'

const assets = {
  'licenses/react.txt': 'node_modules/react/LICENSE',
  'licenses/react-dom.txt': 'node_modules/react-dom/LICENSE',
  'ocr/worker.min.js': 'node_modules/tesseract.js/dist/worker.min.js',
  'ocr/eng.traineddata.gz': 'node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
  'pdf/LICENSE': 'node_modules/pdfjs-dist/LICENSE',
  'ocr/LICENSE-tesseract': 'node_modules/tesseract.js/LICENSE.md',
  'ocr/LICENSE-core': 'node_modules/tesseract.js-core/LICENSE',
}

for (const variant of ['lstm', 'simd-lstm', 'relaxedsimd-lstm']) {
  for (const extension of ['wasm', 'wasm.js']) {
    const name = `tesseract-core-${variant}.${extension}`
    assets[`ocr/${name}`] = `node_modules/tesseract.js-core/${name}`
  }
}

for (const [target, source] of Object.entries(assets)) {
  const path = `public/runtime/${target}`
  await mkdir(dirname(path), { recursive: true })
  await copyFile(source, path)
}

for (const folder of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
  await cp(`node_modules/pdfjs-dist/${folder}`, `public/runtime/pdf/${folder}`, { recursive: true })
}
