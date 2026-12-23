import { chromium, webkit } from 'playwright'
import { mkdir } from 'node:fs/promises'

const baseURL = process.env.PAPERPATH_EVIDENCE_URL ?? 'http://127.0.0.1:4173'
const alternate = process.env.PAPERPATH_EVIDENCE_ENGINE === 'webkit'
const browser = alternate ? await webkit.launch() : await chromium.launch({ channel: 'msedge', args: ['--disable-gpu'] })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await page.goto(baseURL)
  await page.getByRole('button', { name: 'Open demo' }).waitFor()
  if (alternate) {
    await page.getByRole('button', { name: 'Open demo' }).click()
    await page.getByText('Analysis complete.', { exact: true }).waitFor({ timeout: 65_000 })
    console.log('WebKit completed local OCR and rendered the workspace.')
  } else {
    const output = process.env.PAPERPATH_EVIDENCE_DIR ?? 'evidence'
    await mkdir(output, { recursive: true })
    const capture = name => page.screenshot({ path: output + '/' + name + '.png', fullPage: true, timeout: 90000 })
    await capture('01-workspace')
    await page.getByLabel('Choose document').setInputFiles({
      name: 'wrong-format.png', mimeType: 'image/png', buffer: Buffer.from('Fictional format check'),
    })
    await page.getByRole('alert').waitFor()
    await capture('02-unsupported-file')
    await page.getByLabel('Choose document').setInputFiles('public/samples/unseen.png')
    await page.getByText('Analysis complete.', { exact: true }).waitFor({ timeout: 65_000 })
    await capture('03-analyzed-workspace')
    await page.getByRole('button', { name: /^Source:/ }).first().click()
    await capture('04-source-inspector')
    await page.getByRole('button', { name: 'Review queue', exact: true }).click()
    await page.getByRole('button', { name: 'Add missing region' }).click()
    await capture('05-review-recovery')
    await page.getByRole('button', { name: 'Accessible reader', exact: true }).click()
    await capture('06-reader')
    await page.setViewportSize({ width: 393, height: 851 })
    await page.getByLabel('Text size', { exact: true }).selectOption('200')
    await capture('07-mobile-reader-200')
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.getByRole('button', { name: 'Research lab', exact: true }).click()
    await page.getByRole('table', { name: 'F1 by model and task' }).waitFor()
    await capture('08-research')
    await page.setViewportSize({ width: 820, height: 1000 })
    await page.getByRole('button', { name: 'Workspace', exact: true }).click()
    await capture('09-tablet-workbench')
    console.log('Saved nine evidence screenshots.')
  }
} finally {
  await browser.close()
}
