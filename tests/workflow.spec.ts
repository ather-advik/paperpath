import { expect, test, type Page } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { performance } from 'node:perf_hooks'
import type { Graph } from '../src/types'
import { evaluateOcr, type GroundTruth } from './metrics'

const sample = 'public/samples/unseen.png'
const origin = 'http://127.0.0.1:' + Number(process.env.PAPERPATH_TEST_PORT || 4173)

async function openSample(page: Page) {
  await page.goto('/')
  await page.getByLabel('Choose document', { exact: true }).setInputFiles(sample)
  await expect(page.getByText('Analysis complete.', { exact: true })).toBeVisible({ timeout: 65_000 })
}

async function download(page: Page, format: 'json' | 'html') {
  await page.getByLabel('Export format').selectOption(format)
  const downloaded = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download export' }).click()
  const file = await downloaded
  return readFile((await file.path())!, 'utf8')
}

function parseGraph(content: string): Graph {
  const document = JSON.parse(content)
  return document.graph ?? document
}

test('local OCR of an unseen form reaches source-linked JSON export', async ({ page }, testInfo) => {
  const remoteRequests: string[] = []
  page.context().on('request', request => {
    const url = new URL(request.url())
    if (['http:', 'https:'].includes(url.protocol) && url.origin !== origin) remoteRequests.push(url.origin)
  })
  await page.goto('/')
  const start = performance.now()
  await page.getByLabel('Choose document', { exact: true }).setInputFiles(sample)
  await expect(page.getByText('Analysis complete.', { exact: true })).toBeVisible({ timeout: 65_000 })
  const latencyMs = performance.now() - start
  const graph = parseGraph(await download(page, 'json'))
  const truth: GroundTruth = JSON.parse(await readFile('public/samples/unseen.json', 'utf8'))
  expect(graph.entities.length).toBeGreaterThan(0)
  expect(graph.links.length).toBeGreaterThan(0)
  expect(remoteRequests).toEqual([])
  for (const entity of graph.entities) {
    expect(entity.boxes.length).toBeGreaterThan(0)
    for (const box of entity.boxes) {
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.y).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(graph.width)
      expect(box.y + box.height).toBeLessThanOrEqual(graph.height)
    }
  }
  const report = evaluateOcr(graph, truth, latencyMs)
  await testInfo.attach('OCR benchmark', {
    body: JSON.stringify(report, null, 2),
    contentType: 'application/json',
  })
  if (process.env.PAPERPATH_WRITE_BENCHMARK === '1') {
    await writeFile('public/research/ocr-audited.json', JSON.stringify(report, null, 2) + '\n')
  }
  await page.screenshot({ path: testInfo.outputPath('unseen-workspace.png'), fullPage: true })
})

test('OCR-selected source follows a keyboard activation and editor preserves evidence', async ({ page }) => {
  await openSample(page)
  const graph = parseGraph(await download(page, 'json'))
  const tentative = graph.links.find(link => link.uncertain)
  const subject = graph.entities.find(entity => entity.id === tentative?.valueId)
    ?? graph.entities.find(entity => entity.type === 'value')
  expect(subject).toBeDefined()
  const source = page.getByRole('button', { name: 'Source: ' + subject!.text, exact: true }).first()
  await source.focus()
  await page.keyboard.press('Enter')
  await expect(source).toBeFocused()
  await expect(source).toHaveAttribute('aria-pressed', 'true')
  const reconstructed = page.getByRole('button', { name: subject!.text, exact: true }).first()
  await expect(reconstructed).toHaveAttribute('aria-pressed', 'true')
  await reconstructed.click()
  await expect(source).toHaveAttribute('aria-pressed', 'true')

  await page.getByLabel('Zoom').selectOption('150')
  const overlay = (await source.boundingBox())!
  const document = (await page.getByRole('img', { name: /^Scanned page/ }).boundingBox())!
  const box = subject!.boxes[0]
  expect(Math.abs(overlay.x - document.x - document.width * box.x / graph.width)).toBeLessThan(2)
  expect(Math.abs(overlay.y - document.y - document.height * box.y / graph.height)).toBeLessThan(2)

  await page.getByRole('button', { name: 'Review queue', exact: true }).click()
  const original = graph.links.find(link => link.valueId === subject!.id)
  const alternative = graph.entities.find(entity => entity.type === 'label' && entity.id !== original?.labelId)
  expect(alternative).toBeDefined()
  await page.getByLabel('Linked label').selectOption(alternative!.id)
  const literalText = '<paperpath-marker> A & B'
  await page.getByLabel('Corrected text').fill(literalText)
  await page.getByRole('button', { name: 'Save correction' }).click()
  await page.getByRole('button', { name: 'Workspace', exact: true }).click()
  const amended = parseGraph(await download(page, 'json'))
  const changed = amended.entities.find(entity => entity.correctedText === literalText)
  expect(changed).toBeDefined()
  const before = graph.entities.find(entity => entity.id === changed?.id)
  expect(changed?.text).toEqual(before?.text)
  expect(changed?.boxes).toEqual(before?.boxes)
  expect(amended.links).toContainEqual(expect.objectContaining({
    valueId: subject!.id, labelId: alternative!.id, reviewed: true,
  }))
  await expect(page.locator('paperpath-marker')).toHaveCount(0)

  const html = await download(page, 'html')
  expect(html).toContain('&lt;paperpath-marker&gt; A &amp; B')
  expect(html).not.toContain(literalText)
})

test('invalid signatures and files over the import limit produce recoverable errors', async ({ page }) => {
  await page.goto('/')
  const picker = page.getByLabel('Choose document', { exact: true })
  await picker.setInputFiles({ name: 'wrong.png', mimeType: 'image/png', buffer: Buffer.from('Plain text only') })
  await expect(page.getByRole('alert')).toBeVisible()
  await picker.setInputFiles({ name: 'large.png', mimeType: 'image/png', buffer: Buffer.alloc(12 * 1024 * 1024 + 1) })
  await expect(page.getByRole('alert')).toContainText(/size|large|limit|MB/i, { timeout: 20_000 })
  await picker.setInputFiles(sample)
  await expect(page.getByText('Analysis complete.', { exact: true })).toBeVisible({ timeout: 65_000 })
})
test('drag and drop opens a scan and the research lab shows measured artifacts', async ({ page }) => {
  await page.goto('/')
  const data = Array.from(await readFile(sample))
  const transfer = await page.evaluateHandle(bytes => {
    const transport = new DataTransfer()
    transport.items.add(new File([new Uint8Array(bytes)], 'dropped-form.png', { type: 'image/png' }))
    return transport
  }, data)
  await page.getByRole('region', { name: 'Open a document', exact: true }).dispatchEvent('drop', { dataTransfer: transfer })
  await expect(page.getByText('Analysis complete.', { exact: true })).toBeVisible({ timeout: 65_000 })
  await page.getByRole('button', { name: 'Research lab', exact: true }).click()
  await expect(page.getByRole('table', { name: 'F1 by model and task' })).toBeVisible()
  const link = page.getByRole('link', { name: 'Download benchmark JSON', exact: true }).filter({ visible: true })
  await expect(link).toHaveCount(2)
  const report = JSON.parse(await readFile('public/research/ocr.json', 'utf8'))
  await expect(page.getByText((report.relationship.f1 * 100).toFixed(1) + '%', { exact: true })).toBeVisible()
})
