import { expect, test } from '@playwright/test'

function createPdf(pages: number): Buffer {
  const stream = 'BT /F0 22 Tf 70 680 Td (FICTIONAL READING FORM) Tj 0 -60 Td (Room: ) Tj 110 0 Td (Annex) Tj ET'
  const pageRefs = Array.from({ length: pages }, (_, index) => index + 5)
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count ' + pages + ' /Kids [' + pageRefs.map(id => id + ' 0 R').join(' ') + '] >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream',
    ...pageRefs.map(() => '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 500 750] /Resources << /Font << /F0 3 0 R >> >> /Contents 4 0 R >>'),
  ]
  let contents = '%PDF-1.4\n'
  const offsets = [0]
  for (const [index, object] of objects.entries()) {
    offsets.push(Buffer.byteLength(contents))
    contents += (index + 1) + ' 0 obj\n' + object + '\nendobj\n'
  }
  const xref = Buffer.byteLength(contents)
  contents += 'xref\n0 ' + offsets.length + '\n0000000000 65535 f \n'
  contents += offsets.slice(1).map(offset => String(offset).padStart(10, '0') + ' 00000 n \n').join('')
  contents += 'trailer\n<< /Size ' + offsets.length + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n'
  return Buffer.from(contents)
}

test('preview serves defense-in-depth headers and accepts only a single PDF page', async ({ page }) => {
  const response = await page.goto('/')
  expect(response?.headers()['content-security-policy']).toContain("object-src 'none'")
  expect(response?.headers()['x-content-type-options']).toBe('nosniff')
  expect(response?.headers()['referrer-policy']).toBe('no-referrer')
  const picker = page.getByLabel('Choose document', { exact: true })
  await picker.setInputFiles({ name: 'two-pages.pdf', mimeType: 'application/pdf', buffer: createPdf(2) })
  await expect(page.getByRole('alert')).toContainText(/one page|single.page|exactly one/i)
  await picker.setInputFiles('public/samples/unseen.pdf')
  await expect(page.getByText('Analysis complete.', { exact: true })).toBeVisible({ timeout: 65_000 })
  await expect(page.getByRole('button', { name: /^Source:/ }).first()).toBeVisible()
})

test('keyboard opens the demo and local voice playback pauses, resumes and stops', async ({ page }) => {
  await page.addInitScript(() => {
    const callbacks: string[] = []
    const voices = [
      { voiceURI: 'cloud-en', name: 'Test Cloud Voice', lang: 'en-US', localService: false },
      { voiceURI: 'local-en', name: 'Test Local Voice', lang: 'en-US', localService: true },
    ]
    const synthesis = new EventTarget()
    Object.assign(synthesis, {
      getVoices: () => voices,
      speak: () => { callbacks.push('speak') },
      pause: () => { callbacks.push('pause') },
      resume: () => { callbacks.push('resume') },
      cancel: () => { callbacks.push('cancel') },
    })
    Object.defineProperty(window, 'speechSynthesis', { value: synthesis })
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: class {
      constructor(public text: string) {}
    } })
    Object.defineProperty(window, 'paperpathSpeechCalls', { value: callbacks })
  })
  await page.goto('/')
  for (let attempt = 0; attempt < 24; attempt += 1) {
    if ((await page.locator(':focus').textContent({ timeout: 500 }).catch(() => null))?.trim() === 'Open demo') break
    await page.keyboard.press('Tab')
  }
  await expect(page.getByRole('button', { name: 'Open demo', exact: true })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Analysis complete.', { exact: true })).toBeVisible({ timeout: 65_000 })
  await page.getByRole('button', { name: 'Accessible reader', exact: true }).click()
  await expect(page.getByRole('option', { name: /Test Cloud Voice/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  await page.getByRole('button', { name: 'Resume', exact: true }).click()
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  const callbacks = await page.evaluate(() => (window as unknown as { paperpathSpeechCalls: string[] }).paperpathSpeechCalls)
  expect(callbacks).toEqual(['resume', 'speak', 'pause', 'resume', 'cancel'])
})
test('cancel interrupts a pending local sample, then JPG still processes', async ({ page }) => {
  let finishRoute: (() => void) | undefined
  await page.route('**/samples/demo.png', async route => {
    await new Promise<void>(resolve => { finishRoute = resolve })
    await route.abort().catch(() => undefined)
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Open demo', exact: true }).click()
  await expect.poll(() => typeof finishRoute).toBe('function')
  await page.getByRole('button', { name: 'Cancel analysis', exact: true }).click()
  await expect(page.getByText('Analysis canceled.', { exact: true })).toBeVisible()
  finishRoute?.()
  await page.getByLabel('Choose document', { exact: true }).setInputFiles('public/samples/unseen.jpg')
  await expect(page.getByText('Analysis complete.', { exact: true })).toBeVisible({ timeout: 65_000 })
})