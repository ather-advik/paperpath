import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('workspace has a keyboard focus indicator and fits its viewport', async ({ page }, testInfo) => {
  await page.goto('/')
  const focus = page.locator(':focus')
  await page.keyboard.press('Tab')
  await expect(focus).toBeVisible()
  const indicator = await focus.evaluate(node => {
    const css = getComputedStyle(node)
    return (css.outlineStyle !== 'none' && Number.parseFloat(css.outlineWidth) > 0) || css.boxShadow !== 'none'
  })
  expect(indicator).toBe(true)
  await page.evaluate(() => { document.documentElement.style.fontSize = '125%' })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const geometry = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }))
  expect(geometry.scroll).toBeLessThanOrEqual(geometry.client + 1)
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
  expect(results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) }))).toEqual([])
  await page.screenshot({ path: testInfo.outputPath('workspace.png'), fullPage: true })
})
test('reader scales to 200 percent and remains usable without narration', async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    const synthesis = new EventTarget()
    Object.assign(synthesis, { getVoices: () => [] })
    Object.defineProperty(window, 'speechSynthesis', { value: synthesis })
  })
  await page.goto('/')
  await page.getByLabel('Choose document', { exact: true }).setInputFiles('public/samples/unseen.png')
  await expect(page.getByText('Analysis complete.', { exact: true })).toBeVisible({ timeout: 65_000 })
  await page.getByRole('button', { name: 'Accessible reader', exact: true }).click()
  const heading = page.getByRole('heading', { name: 'Accessible reader', exact: true })
  await expect(heading).toBeFocused()
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeDisabled()
  await page.getByLabel('Text size').selectOption('200')
  await expect(page.getByRole('heading', { name: 'Read the document' })).toBeVisible()
  const geometry = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }))
  expect(geometry.scroll).toBeLessThanOrEqual(geometry.client + 1)
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
  expect(results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) }))).toEqual([])
  await page.screenshot({ path: testInfo.outputPath('reader.png'), fullPage: true })
})
