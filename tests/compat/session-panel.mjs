import assert from 'node:assert/strict'

/** Exercise the real host toggle, not just the activity icons it contributes to the header. */
export async function checkSessionPanel(page, finishJob, screen) {
  const toggle = page.locator('[data-session-panel-toggle]:visible').first()
  const panel = page.locator('[data-chat-aside] [data-session-panel]:visible').first()
  await toggle.waitFor()
  const wasOpen = (await toggle.getAttribute('aria-expanded')) === 'true'
  if (!wasOpen) await toggle.click()
  await panel.waitFor()
  const jobs = panel.locator('[data-session-panel-activities="background-jobs"]')
  const agents = panel.locator('[data-session-panel-activities="subagents"]')
  await agents.locator('[data-activity-row]').filter({ hasText: 'Panel smoke test' }).first().waitFor({ timeout: 30000 })
  const job = jobs.locator('[data-activity-row]').filter({ hasText: 'Panel background test' }).first()
  await job.and(page.locator('[data-activity-status="running"]')).waitFor({ timeout: 30000 })
  const expand = job.locator('button[aria-expanded]')
  if ((await expand.getAttribute('aria-expanded')) !== 'true') await expand.click()
  await jobs.locator('[data-activity-content]').filter({ hasText: 'PANEL_JOB_RUNNING' }).first().waitFor()
  await screen('session-panel-running')
  await finishJob()
  await job.and(page.locator('[data-activity-status="done"]')).waitFor()
  if ((await expand.getAttribute('aria-expanded')) !== 'true') await expand.click()
  await jobs.locator('[data-activity-content]').filter({ hasText: 'PANEL_JOB_OK' }).first().waitFor()
  assert.equal(await toggle.getAttribute('aria-controls'), await panel.getAttribute('id'))
  await toggle.click()
  await panel.waitFor({ state: 'hidden' })
  if (wasOpen) await toggle.click()
}
