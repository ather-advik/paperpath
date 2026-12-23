import { expect, test } from '@playwright/test'

test('a warmed runtime analyzes another local scan while offline', async ({ page, context }) => {
  await page.goto('/')
  const picker = page.getByLabel('Choose document', { exact: true })
  const status = page.getByText('Analysis complete.', { exact: true })
  await picker.setInputFiles('public/samples/unseen.png')
  await expect(status).toBeVisible({ timeout: 65_000 })
  await context.setOffline(true)
  try {
    await picker.setInputFiles('public/samples/unseen.jpg')
    await expect(page.getByText('unseen.jpg', { exact: true })).toBeVisible({ timeout: 65_000 })
    await expect(status).toBeVisible()
    await expect(page.getByRole('button', { name: /^Source:/ }).first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Download export' })).toBeEnabled()
  } finally {
    await context.setOffline(false)
  }
})
