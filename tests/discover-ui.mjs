import { enterFixtureWorkspace, fixtureEnvironment } from './setup-fixture.mjs'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { _electron as electron } from 'playwright'

const directory = await mkdtemp(path.join(os.tmpdir(), 'pluto-discovery-ui-'))
const executablePath = process.env.PLUTO_SMOKE_EXECUTABLE
const home = path.join(directory, 'home')
const launch = () => electron.launch({ executablePath, env: fixtureEnvironment(home),
  args: ['--user-data-dir=' + directory, '--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND', ...(executablePath ? [] : ['.'])] })
let app
try {
  await mkdir(home)
  app = await launch()
  let page = await app.firstWindow()
  await enterFixtureWorkspace(page)
  const nav = (name) => page.getByRole('navigation').getByRole('button', { name, exact: true }).click()
  await nav('Discover')
  await page.getByRole('button', { name: 'Use the Simplify new grad list' }).click()
  await page.getByRole('button', { name: 'Add source', exact: true }).click()
  const checkbox = () => page.getByRole('checkbox', { name: /simplifyjobs/i })
  await checkbox().waitFor()
  await page.getByLabel('Role and location').fill('Product')
  await checkbox().uncheck()
  await page.waitForFunction(() => !document.querySelector('.discovery-source-list input')?.disabled)
  assert.equal(await page.getByRole('button', { name: 'Search saved sources' }).isDisabled(), true)
  await app.close()
  app = await launch()
  page = await app.firstWindow()
  page.setDefaultTimeout(10000)
  await nav('Discover')
  assert.equal(await checkbox().isChecked(), false)
  await checkbox().check()
  // Replace network reads on this disposable process only. Checking sources through
  // the shipped IPC and renderer must not depend on a third-party board's uptime.
  const fixture = await app.evaluateHandle(() => {
    const requests = []
    globalThis.fetch = async address => {
      const url = new URL(address)
      if (url.hostname !== 'api.github.com') throw new Error('Unexpected network request in discovery test')
      requests.push(url.href)
      if (requests.length > 1) return new Response([
        '| Role | Sponsorship | STEM OPT | Apply |', '| --- | --- | --- | --- |',
        '| Product Analyst | No future sponsorship | Ask about E-Verify | [Apply](https://example.org/jobs/1) |',
        '| Product Manager | | | [Apply](https://example.org/jobs/2) |',
      ].join('\n'))
      return new Response('| Company | Role | Location | Apply |\n| --- | --- | --- | --- |\n| Example | Product Analyst | NYC | [Apply](https://jobs.example.org/jobs/42) |')
    }
    return requests
  })
  await page.getByLabel('Role and location').fill('Product')
  await page.getByRole('button', { name: 'Search saved sources' }).click()
  await page.getByRole('heading', { name: 'Search results' }).waitFor()
  const rows = page.getByRole('button', { name: 'Review role' })
  assert.equal(await rows.count(), 1)
  await page.getByLabel('Find US jobs on a student visa').check()
  await page.getByLabel('Country where you want to work').fill('Canada')
  await page.getByLabel('When would you need employer sponsorship?').selectOption('future')
  await page.getByRole('button', { name: 'Save search preferences' }).click()
  await page.getByText(/Details unavailable in this listing/).waitFor()
  const onlyPolicy = page.getByLabel('Only show listings that mention work authorization')
  await onlyPolicy.focus()
  await page.keyboard.press('Space')
  await page.getByText(/None of these listings mention work authorization/).waitFor()
  await onlyPolicy.uncheck()
  assert.equal(await rows.count(), 1)
  assert.equal(await fixture.evaluate(calls => calls.length), 1)
  await page.getByRole('heading', { name: 'Product Analyst', exact: true }).waitFor()
  await rows.first().click()
  await page.getByRole('heading', { name: 'New application' }).waitFor()
  await nav('Discover')
  assert.equal(await page.getByLabel('When would you need employer sponsorship?').inputValue(), 'future')
  assert.equal(await page.getByLabel('Country where you want to work').inputValue(), 'Canada')
  assert.equal(await page.getByLabel('Practical training to check (optional)').count(), 0)
  await page.getByLabel('Country where you want to work').fill('United States')
  await page.getByLabel('Practical training to check (optional)').selectOption('stemOpt')
  await page.getByRole('button', { name: 'Save search preferences' }).click()
  await page.getByText(/For STEM OPT, check whether this employer participates in E-Verify/).waitFor()
  await page.getByLabel('Role and location').fill('Product')
  await page.getByRole('button', { name: 'Search saved sources' }).click()
  const wording = 'Sponsorship: No future sponsorship · STEM OPT: Ask about E-Verify'
  await page.getByText(wording).waitFor()
  assert.equal(await rows.count(), 2)
  await onlyPolicy.check()
  assert.equal(await rows.count(), 1)
  await rows.click()
  await page.getByRole('heading', { name: 'New application' }).waitFor()
  assert.ok((await page.getByLabel('Job description', { exact: true }).inputValue()).includes(wording))
  await nav('Discover')
  const { profile, jobs } = await page.evaluate(() => window.pluto.call('workspace.snapshot'))
  assert.equal(profile.applicationAnswers, undefined)
  assert.equal(jobs.length, 0)
  assert.equal(profile.usTrainingInterest, 'stemOpt')
  assert.equal(await fixture.evaluate(calls => calls.length), 2)
  await page.getByLabel('Find US jobs on a student visa').uncheck()
  await page.getByRole('button', { name: 'Save search preferences' }).click()
  await onlyPolicy.waitFor({ state: 'hidden' })
  await page.getByRole('button', { name: /Remove SimplifyJobs/i }).click()
  await page.getByRole('button', { name: 'Search with Firecrawl' }).waitFor()
  assert.equal(await checkbox().count(), 0)
  await nav('Connections')
  const guide = page.getByRole('link', { name: 'Firecrawl student program' })
  assert.equal(await guide.getAttribute('href'), 'https://www.firecrawl.dev/student-program')
  const opened = await app.evaluateHandle(({ shell }) => {
    const urls = []
    shell.openExternal = async url => { urls.push(url) }
    return urls
  })
  await guide.focus()
  await page.keyboard.press('Enter')
  assert.deepEqual(await opened.jsonValue(), ['https://www.firecrawl.dev/student-program'])
  await opened.dispose()
  await fixture.dispose()
  console.log('Verified source setup, persistence, search, role review and removal through the desktop app.')
} finally {
  await app?.close()
  await rm(directory, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 })
}
