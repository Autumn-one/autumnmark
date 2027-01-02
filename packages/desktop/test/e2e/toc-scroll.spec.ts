import { expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from 'playwright'
import {
  showOutline,
  launchWithMarkdown,
  clickMenuById,
  waitForEditor,
  sendIpcToRenderer
} from './helpers'

const HEADING_COUNT = 20
const buildLongDoc = (): string => {
  const parts: string[] = []
  for (let i = 1; i <= HEADING_COUNT; i++) {
    parts.push(`# Heading Number ${i}`)
    for (let p = 0; p < 6; p++) {
      parts.push(`Filler paragraph ${p} under heading ${i}. Lorem ipsum dolor sit amet, consectetur adipiscing elit.`)
    }
  }
  return parts.join('\n\n') + '\n'
}

// Buffered jumps replace the mounted headings, so a DOM index cannot identify the target.
const headingOffset = (page: Page, title: string) =>
  page.locator('.editor-component').evaluate((container, text) => {
    const heading = Array.from(container.querySelectorAll('.mu-container > h1'))
      .find(node => node.textContent?.replace(/^[#\s]+/, '').trim() === text)
    return heading ? heading.getBoundingClientRect().top - container.getBoundingClientRect().top : null
  }, title)

const expectHeadingAtTocGap = (page: Page, text: string) =>
  expect.poll(() => headingOffset(page, text), { timeout: 8000 }).toBeCloseTo(24, -1)

const tocLabel = (page: Page, text: string) =>
  page.locator('.side-bar-toc').getByText(text, { exact: true })

const showSidebar = async(app: ElectronApplication, page: Page): Promise<void> => {
  const visible = await page.evaluate(() => {
    const el = document.querySelector('.side-bar') as HTMLElement | null
    return !!(el && el.offsetParent !== null)
  })
  if (!visible) {
    await clickMenuById(app, 'sideBarMenuItem')
    await page.waitForFunction(
      () => {
        const el = document.querySelector('.side-bar') as HTMLElement | null
        return !!(el && el.offsetParent !== null)
      },
      null,
      { timeout: 5000 }
    )
  }
}

test.describe('TOC sidebar click scrolls the live editor', () => {
  let app: ElectronApplication
  let page: Page

  test.beforeAll(async() => {
    const launched = await launchWithMarkdown(buildLongDoc(), { windowLayout: { showTabBar: true },
      preferences: {}
    })
    app = launched.app
    page = launched.page
    await showOutline(app, page)
    await waitForEditor(page)
    // Keep two files open so the editor viewport starts below the visible tab
    // bar. The TOC target must align to that viewport, not to the window.
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, '')
    await page.waitForFunction(
      () => document.querySelectorAll('.tabs-container > li').length >= 2,
      null,
      { timeout: 5000 }
    )
    await expect(page.locator('.editor-tabs')).toBeVisible()
    await sendIpcToRenderer(app, 'mt::switch-tab-by-index', 0)
    await expect(page.locator('.mu-container > h1').first()).toContainText('Heading Number 1')
    await showSidebar(app, page)
    await page.waitForSelector('.side-bar-toc .el-tree', { state: 'visible', timeout: 10000 })
    await expect(page.locator('.side-bar-toc .el-tree-node__label')).toHaveCount(HEADING_COUNT)
  })

  test.afterAll(async() => {
    if (app) await app.close()
  })

  test('clicking a deep outline entry scrolls the editor to that heading', async() => {
    const target = 'Heading Number 18'
    await expect(page.locator('.mu-container > h1').filter({ hasText: target })).not.toBeInViewport()
    await tocLabel(page, target).click()
    await expectHeadingAtTocGap(page, target)
  })

  test('clicking an earlier heading scrolls back up toward it', async() => {
    await tocLabel(page, 'Heading Number 18').click()
    await expectHeadingAtTocGap(page, 'Heading Number 18')
    await tocLabel(page, 'Heading Number 3').click()
    await expectHeadingAtTocGap(page, 'Heading Number 3')
  })

  test('clicking the same heading twice is idempotent (stays at that heading)', async() => {
    const target = 'Heading Number 12'
    const label = tocLabel(page, target)
    await label.click()
    await expectHeadingAtTocGap(page, target)
    const before = await headingOffset(page, target)
    await label.click()
    await page.waitForTimeout(500)
    await expectHeadingAtTocGap(page, target)
    expect(await headingOffset(page, target)).toBeCloseTo(before!, -1)
  })
})
