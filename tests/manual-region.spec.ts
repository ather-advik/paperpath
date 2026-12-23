import { expect, test, type Page } from '@playwright/test'
import type { Graph } from '../src/types'

async function exportedGraph(page: Page): Promise<Graph> {
  await page.getByLabel('Export format').selectOption('json')
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download export' }).click()
  const stream = await (await downloading).createReadStream()
  const buffers: Buffer[] = []
  for await (const part of stream) buffers.push(Buffer.from(part))
  const json = JSON.parse(Buffer.concat(buffers).toString('utf8'))
  return json.graph ?? json
}

test('manual source recovery preserves OCR, links and geometry and can be reversed', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Choose document', { exact: true }).setInputFiles('public/samples/unseen.png')
  await expect(page.getByText('Analysis complete.', { exact: true })).toBeVisible({ timeout: 65_000 })
  const original = await exportedGraph(page)
  const label = original.entities.find(entity => entity.type === 'label')
  expect(label).toBeDefined()

  await page.getByRole('button', { name: 'Review queue', exact: true }).click()
  const add = page.getByRole('button', { name: 'Add missing region' })
  await add.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Add source region' })).toBeVisible()

  const content = '<recovered-value> spare kit & tray'
  const regionText = page.getByLabel('Region text')
  await regionText.focus()
  await page.keyboard.insertText(content)
  await page.getByLabel('Region type').selectOption('value')
  await page.getByLabel('Linked label', { exact: true }).selectOption(label!.id)
  const coordinates = { X: 36, Y: 48, Width: 120, Height: 38 }
  for (const [axis, pixels] of Object.entries(coordinates)) {
    const input = page.getByLabel(axis, { exact: true })
    await input.focus()
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.insertText(String(pixels))
  }
  await page.getByRole('button', { name: 'Save region', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText(/manual region (?:added|saved)/i).first()).toBeVisible()
  const amended = await exportedGraph(page)
  const region = amended.entities.find(entity => entity.correctedText === content)
  expect(region).toMatchObject({
    type: 'value', provenance: 'manual', text: '', correctedText: content, reviewed: true,
    confidence: null, score: null,
    boxes: [{ x: 36, y: 48, width: 120, height: 38 }],
  })
  expect(amended.entities.filter(entity => entity.id !== region?.id)).toEqual(original.entities)
  expect(amended.links).toContainEqual(expect.objectContaining({ labelId: label!.id, valueId: region!.id, score: null, reviewed: true }))
  expect(amended.originalLinks ?? original.links).toEqual(original.links)

  await page.getByRole('button', { name: 'Workspace', exact: true }).click()
  const source = page.getByRole('button', { name: 'Source: ' + content, exact: true })
  await source.focus()
  await page.keyboard.press('Enter')
  await expect(source).toHaveAttribute('aria-pressed', 'true')
  for (const [viewport, zoom] of [
    [{ width: 1280, height: 850 }, '150'],
    [{ width: 393, height: 851 }, '75'],
  ] as const) {
    await page.setViewportSize(viewport)
    await page.getByLabel('Zoom').selectOption(zoom)
    const view = (await page.getByRole('img', { name: /^Scanned page/ }).boundingBox())!
    const box = (await source.boundingBox())!
    expect(Math.abs(box.x - view.x - coordinates.X * view.width / amended.width)).toBeLessThan(2)
    expect(Math.abs(box.y - view.y - coordinates.Y * view.height / amended.height)).toBeLessThan(2)
    expect(Math.abs(box.width - coordinates.Width * view.width / amended.width)).toBeLessThan(2)
  }

  await page.getByRole('button', { name: 'Review queue', exact: true }).click()
  await page.getByRole('button', { name: 'Remove manual region' }).click()
  const remove = page.getByRole('button', { name: 'Confirm removal' })
  if (await remove.isVisible()) await remove.click()
  const restored = await exportedGraph(page)
  expect(restored.entities).toEqual(original.entities)
  expect(restored.links).toEqual(original.links)
  await expect(page.locator('recovered-value')).toHaveCount(0)
})
