import { expect, test } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { performance } from 'node:perf_hooks'
import type { Graph } from '../src/types'
import { challengeForms, renderChallengeForm } from './challenge-fixtures'
import { competitionForms } from './competition-fixtures'
import { aggregateChallenge, measureChallenge, type ChallengeResult } from './challenge-metrics'

test('independent thirty-scan benchmark', async ({ page }, testInfo) => {
  test.setTimeout(600_000)
  const run = process.env.PAPERPATH_CHALLENGE_RUN ?? 'audited'
  if (!['audited', 'original', 'competition', 'competition-regression'].includes(run)) throw new Error('Choose a benchmark run.')
  const final = run === 'competition'
  const suite = final ? competitionForms : challengeForms
  const results: ChallengeResult[] = []
  const remote: string[] = []
  const origin = testInfo.project.use.baseURL
  page.context().on('request', request => {
    const url = new URL(request.url())
    if (['http:', 'https:'].includes(url.protocol) && url.origin !== origin) remote.push(url.origin)
  })
  for (const form of suite) {
    await page.goto('/')
    const { image, truth } = await page.evaluate(renderChallengeForm, form)
    const comma = image.indexOf(',')
    const mimeType = image.slice(5, image.indexOf(';'))
    const extension = mimeType === 'image/jpeg' ? 'jpg' : 'png'
    const started = performance.now()
    let graph: Graph | null = null
    let elapsedMs = 0
    let error: string | undefined
    try {
      await page.getByLabel('Choose document', { exact: true }).setInputFiles({
        name: form.id + '.' + extension,
        mimeType,
        buffer: Buffer.from(image.slice(comma + 1), 'base64'),
      })
      const complete = page.getByText('Analysis complete.', { exact: true })
      const failure = page.getByRole('alert')
      await complete.or(failure).first().waitFor({ state: 'visible', timeout: 22_000 })
      elapsedMs = Math.round(performance.now() - started)
      if (await failure.isVisible()) throw new Error(await failure.innerText())
      await page.getByLabel('Export format').selectOption('json')
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 30_000 }),
        page.getByRole('button', { name: 'Download export' }).click({ timeout: 15_000 }),
      ])
      const stream = await download.createReadStream()
      const chunks: Buffer[] = []
      for await (const chunk of stream) chunks.push(Buffer.from(chunk))
      const exported = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      graph = exported.graph ?? exported
    } catch (failure) {
      if (elapsedMs === 0) elapsedMs = Math.round(performance.now() - started)
      error = failure instanceof Error ? failure.message.split('\n')[0] : 'Unexpected browser failure.'
    }
    results.push(measureChallenge(truth, graph, elapsedMs, error))
  }
  const report = {
    schemaVersion: 1,
    run,
    fixtureSuite: final ? 'paperpath-competition-final-v1' : 'paperpath-independent-thirty-v1',
    synthetic: true,
    fixtureFamilies: final ? 6 : 10,
    browser: page.context().browser()?.version() ?? 'unknown',
    platform: process.platform,
    method: {
      entity: 'Greedy one-to-one geometry match by descending union-box IoU, minimum 0.50. Wrong type is a false positive for predicted class and a false negative for expected class. Unmatched predictions and truth remain in denominators. Macro averages the four class rates.',
      relationship: 'An exact relation requires correctly typed geometry-matched endpoints and a directed gold label-to-value pair. Accepted links exclude uncertain proposals. Duplicate predictions are false positives. All unsupported gold links count as false negatives.',
      ocr: 'NFKC, lowercase and collapse whitespace. Compare OCR order to geometry-grouped gold. Sum edit counts and reference lengths across all documents. Layout ordering errors can contribute to WER and CER.',
      failedImports: 'No predictions. All expected entities, links and characters remain in denominators. Portable benchmark wait limit 22 seconds per scan.',
      latency: 'File selection to analysis-completed status or explicit error. Includes browser and OCR worker initialization. Excludes benchmark raster drawing and download.',
      provenance: 'Independent fictional template families. Canvas generates pixel-only PNG/JPEG and expected regions from text metrics and applied rotation.',
    },
    aggregate: aggregateChallenge(results),
    documents: results,
  }
  const content = JSON.stringify(report, null, 2) + '\n'
  await testInfo.attach('30-scan challenge report', { body: content, contentType: 'application/json' })
  await writeFile('public/research/challenge-' + run + '.json', content)
  console.log(JSON.stringify(report.aggregate, null, 2))
  expect(results).toHaveLength(suite.length)
  expect(remote).toEqual([])
  // A failed import remains in the report. This guard catches an invalid run
  // where configuration broke every document instead of hiding those records.
  expect(report.aggregate.successfulImports).toBeGreaterThan(0)
})
