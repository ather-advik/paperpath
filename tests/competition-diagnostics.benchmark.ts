import { expect, test } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import type { Graph } from '../src/types'
import { challengeForms, renderChallengeForm, type ChallengeTruth } from './challenge-fixtures'

test('capture OCR graph evidence for audited challenge diagnosis', async ({ page }) => {
  test.setTimeout(600_000)
  const captured: { truth: ChallengeTruth; graph: Graph }[] = []
  for (const form of challengeForms) {
    await page.goto('/')
    const { image, truth } = await page.evaluate(renderChallengeForm, form)
    const mimeType = image.slice(5, image.indexOf(';'))
    await page.getByLabel('Choose document', { exact: true }).setInputFiles({
      name: form.id + (mimeType === 'image/jpeg' ? '.jpg' : '.png'),
      mimeType,
      buffer: Buffer.from(image.slice(image.indexOf(',') + 1), 'base64'),
    })
    await expect(page.getByText('Analysis complete.', { exact: true })).toBeVisible({ timeout: 30_000 })
    await page.getByLabel('Export format').selectOption('json')
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 30_000 }),
      page.getByRole('button', { name: 'Download export' }).click(),
    ])
    const stream = await download.createReadStream()
    const chunks: Buffer[] = []
    for await (const chunk of stream) chunks.push(Buffer.from(chunk))
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    captured.push({ truth, graph: parsed.graph ?? parsed })
  }
  expect(captured).toHaveLength(30)
  await mkdir('test-results-competition-diagnostics', { recursive: true })
  await writeFile('test-results-competition-diagnostics/audited-graphs.json', JSON.stringify(captured))
})
