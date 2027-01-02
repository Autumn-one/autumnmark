import { mockStargazer, stargazerEnv } from './stargazer'
import { createHash } from 'node:crypto'
import { expect, test, type FrameLocator } from '@playwright/test'
import { bundledThemes, featuredThemes } from '../../src/common/theme'
import { clickMenuById, expectNoRendererErrors, isolateGestureInput, launchWithMarkdown, sendIpcToRenderer } from './helpers'

const markdown = Array.from({ length: 10 }, (_, i) => `# Heading ${i}\n\nParagraph ${i} about autumn.`).join('\n\n')

async function inspectSampleMedia(preview: FrameLocator): Promise<void> {
  const images = preview.locator('.mu-inline-image')
  await expect(images).toHaveCount(2)
  for (const image of await images.all()) {
    await image.evaluate(el => el.scrollIntoView({ block: 'center' }))
    await expect(image).toHaveClass(/mu-image-success/)
  }
  const tabs = preview.locator('.mu-content-tab')
  const diagrams = preview.locator('.mu-diagram-preview')
  await expect(diagrams).toHaveCount(4)
  for (const [i, diagram] of (await diagrams.all()).entries()) {
    await tabs.nth(i).click()
    await diagram.evaluate(el => el.scrollIntoView({ block: 'center' }))
    await expect(diagram.locator('svg')).toBeVisible({ timeout: 12_000 })
  }
}

test('only the inline Apply button commits a preview and closing discards the next one', async() => {
  const { app, page } = await launchWithMarkdown('# Autumn', {
    preferences: { language: 'zh-CN', theme: 'pine-ink', followSystemTheme: false }
  })
  try {
    const picker = page.locator('.theme-picker')
    const active = picker.locator('[data-theme-id="pine-ink"]')
    const letter = picker.locator('[data-theme-id="begonia-letter"]')
    const plane = picker.locator('[data-theme-id="airmail"]')
    const apply = picker.getByRole('button', { name: '应用', exact: true })
    const saved = async() => (await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))).theme
    await sendIpcToRenderer(app, 'mt::set-view-layout', { sideBarWidth: 220, rightColumn: 'outline' })
    await clickMenuById(app, 'previewThemes')
    await expect(picker).toHaveCSS('width', '220px')
    await active.click()
    await expect(apply).toHaveCount(0)
    const position = await letter.evaluate(el => ({ x: el.clientWidth - 30, y: el.clientHeight / 2 }))
    await letter.dblclick({ position })
    await expect(letter.locator('.preview-label')).toHaveText('正在预览')
    await expect(active.locator('.current')).toHaveText('使用中')
    await expect(apply).toBeVisible()
    await expect(picker.locator('.previewing .name')).toHaveText('海棠花笺')
    expect(await picker.locator('.themes').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    await letter.click()
    await plane.click()
    await expect(letter.locator('.preview-label')).toHaveCount(0)
    await expect(plane.locator('.preview-label')).toBeVisible()
    await expect(apply).toHaveCount(1)
    await expect(page.locator('.theme-picker-notice')).toBeHidden()
    expect(await saved()).toBe('pine-ink')
    await picker.locator('.exit-preview').click()
    await expect(apply).toHaveCount(0)
    await expect(page.locator('.theme-picker-trigger')).toHaveText('松风明月')
    await letter.click()
    await apply.click()
    await expect(letter.locator('.current')).toBeVisible()
    await expect(apply).toHaveCount(0)
    expect(await saved()).toBe('begonia-letter')
    await plane.click()
    await expect(apply).toBeVisible()
    await picker.locator('.close-picker').click()
    await expect(page.locator('.theme-picker-trigger')).toHaveText('海棠花笺')
    expect(await saved()).toBe('begonia-letter')
  } finally {
    await app.close()
  }
})

test('theme picker previews the whole editor window, keeps the reading position and groups each filter', async() => {
  const { app, page } = await launchWithMarkdown(markdown, {
    preferences: { language: 'zh-CN', followSystemTheme: false, theme: 'pine-ink', titleBarStyle: 'custom' }
  })
  try {
    const picker = page.locator('.theme-picker')
    const anchor = page.locator('.mu-container .mu-paragraph').filter({ hasText: 'Paragraph 5 about' }).first()
    await anchor.evaluate(el => {
      el.scrollIntoView({ block: 'center' })
      const range = document.createRange()
      range.selectNodeContents(el)
      window.getSelection()?.removeAllRanges()
      window.getSelection()?.addRange(range)
    })
    const y = () => anchor.evaluate(el => el.getBoundingClientRect().top)
    const text = () => page.evaluate(() => window.getSelection()?.toString())
    const before = await y()
    const selection = await text()
    expect(selection).toContain('Paragraph 5')
    await clickMenuById(app, 'previewThemes')
    await expect(picker).toBeVisible()
    await expect(picker.locator('.sample-toggle')).toBeChecked()
    await expect(picker.locator('.compare')).toBeDisabled()
    const sidebar = picker.locator('aside')
    const titleBar = page.locator(process.platform === 'darwin' ? '.title-bar-editor-bg' : '.title-bar')
    const titleBackground = () => titleBar.evaluate(el => getComputedStyle(el).backgroundColor)
    // Windows paints Mica only while the editor has focus.
    await page.bringToFront()
    const originalTitle = await titleBackground()
    await expect(sidebar).toHaveCSS('background-color', 'rgb(232, 238, 229)')
    const filters = picker.locator('.filters button')
    await expect(filters).toHaveText(['全部', '浅色', '深色'])
    const featured = picker.locator('.featured .theme-option')
    await expect(featured).toHaveCount(featuredThemes.length)
    await expect(featured.locator('.ginkgo-leaf')).toHaveCount(featuredThemes.length)
    await expect(picker.locator('section:not(.featured) .theme-option .ginkgo-leaf')).toHaveCount(0)
    await filters.nth(1).click()
    await expect(featured.locator('.name')).toHaveText(featuredThemes.filter(theme => !theme.dark).map(theme => theme.name))
    await expect(picker.locator('[data-theme-id="nord"]')).toHaveCount(0)
    await filters.nth(2).click()
    await expect(featured.locator('.name')).toHaveText(featuredThemes.filter(theme => theme.dark).map(theme => theme.name))
    await expect(picker.locator('[data-theme-id="graphite"]')).toHaveCount(0)
    await expect(page.locator('.theme-sample')).toBeVisible()
    await featured.first().hover()
    await page.waitForTimeout(250)
    await expect(page.locator('body')).not.toHaveClass(/\bdark\b/)
    await expect(featured.first()).toHaveAttribute('aria-pressed', 'false')
    await expect(page.frameLocator('.theme-sample iframe').locator('h1')).toContainText('松间借宿')
    await page.keyboard.press('ArrowDown')
    await expect(page.locator('body')).toHaveClass(/\bdark\b/)
    await expect(sidebar).toHaveCSS('background-color', 'rgb(26, 23, 35)')
    await expect(sidebar).toHaveCSS('color', 'rgb(200, 184, 210)')
    await expect(featured.first()).toHaveCSS('color', 'rgb(239, 171, 200)')
    await expect(titleBar).not.toHaveCSS('background-color', originalTitle)
    const previewTitle = await titleBackground()
    // Chromium omits inert text from Selection.toString() while the sample covers the original.
    expect(await page.evaluate(() => window.getSelection()?.getRangeAt(0).toString())).toBe(selection)
    await picker.locator('.sample-toggle').click()
    await expect(page.locator('.theme-sample')).toBeHidden()
    await expect.poll(async() => Math.abs(await y() - before)).toBeLessThan(4)
    expect(await text()).toBe(selection)
    await picker.locator('.sample-toggle').click()
    await expect(page.locator('.theme-sample')).toBeVisible()
    const saved = await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))
    expect(saved.theme).toBe('pine-ink')
    await page.bringToFront()
    await page.keyboard.down('Space')
    await expect(page.locator('body')).not.toHaveClass(/\bdark\b/)
    await expect(sidebar).toHaveCSS('background-color', 'rgb(232, 238, 229)')
    await expect(titleBar).toHaveCSS('background-color', originalTitle)
    await page.keyboard.up('Space')
    await expect(page.locator('body')).toHaveClass(/\bdark\b/)
    await expect(sidebar).toHaveCSS('background-color', 'rgb(26, 23, 35)')
    await expect(titleBar).toHaveCSS('background-color', previewTitle)
    await page.keyboard.press('Escape')
    await expect(picker).toBeVisible()
    await expect(sidebar).toHaveCSS('background-color', 'rgb(232, 238, 229)')
    await expect(titleBar).toHaveCSS('background-color', originalTitle)
    await picker.locator('aside header .close-picker').click()
    await expect(picker).toBeHidden()
    await expect(page.locator('body')).not.toHaveClass(/\bdark\b/)
    expect(await text()).toBe(selection)
    await expect.poll(async() => Math.abs(await y() - before)).toBeLessThan(4)
    await page.locator('.theme-picker-trigger').click()
    await expect(picker.locator('.sample-toggle')).toBeChecked()
    await page.keyboard.press('ArrowDown')
    await expect(sidebar).toHaveCSS('background-color', 'rgb(246, 234, 225)')
    await expect(titleBar).not.toHaveCSS('background-color', originalTitle)
    await page.keyboard.press('Enter')
    await expect(picker.locator('[data-theme-id="pine-ink"] .current')).toBeVisible()
    await page.keyboard.press('Tab')
    await expect(picker.locator('.apply-theme')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator('.theme-picker-trigger')).toContainText('海棠花笺')
    await expect(picker).toBeVisible()
    await expect(sidebar).toHaveCSS('background-color', 'rgb(246, 234, 225)')
    await page.locator('.theme-picker-notice button').first().click()
    await expect(page.locator('.theme-picker-trigger')).toContainText('松风明月')
    await expect(sidebar).toHaveCSS('background-color', 'rgb(232, 238, 229)')
    await expect(titleBar).toHaveCSS('background-color', originalTitle)
    await picker.locator('aside header .close-picker').click()
    await expect(picker).toBeHidden()
  } finally {
    await app.close()
  }
})

test('rapid navigation paints only the final candidate and saving it does not repaint it', async() => {
  const { app, page } = await launchWithMarkdown(markdown, {
    preferences: { language: 'zh-CN', theme: 'pine-ink', followSystemTheme: false, themeMotion: 'gentle', themeMotionReduce: false }
  })
  try {
    const picker = page.locator('.theme-picker')
    await page.locator('.theme-picker-trigger').click()
    const sample = page.frameLocator('.theme-sample iframe')
    await expect(sample.locator('h1')).toBeInViewport()
    const updates = await page.evaluateHandle(() => {
      const changes = { styles: 0, previews: [] as string[] }
      const sheet = document.querySelector('#ag-theme')
      const frame = document.querySelector<HTMLIFrameElement>('.theme-sample iframe')?.contentWindow
      if (!sheet || !frame) throw new Error('Theme preview has not mounted')
      new MutationObserver(records => { changes.styles += records.length }).observe(sheet, { childList: true })
      frame.addEventListener('message', event => {
        if (event.data?.type === 'theme-preview') changes.previews.push(event.data.theme)
      })
      return changes
    })
    await picker.evaluate(el => {
      const items = [...el.querySelectorAll<HTMLElement>('.theme-option')]
      const steps = items.findIndex(item => item.dataset.themeId === 'violet-diary')
      for (let i = 0; i < steps; i++) {
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
      }
    })
    const last = picker.locator('[data-theme-id="violet-diary"]')
    await expect(last).toHaveAttribute('aria-pressed', 'true')
    await expect(sample.locator('h1')).toContainText('暮色留声')
    await expect(sample.locator('main')).toHaveAttribute('data-motion-theme', 'violet-diary')
    await picker.locator('.apply-theme').click()
    await expect(last.locator('.current')).toBeVisible()
    await expect(last).toBeEnabled()
    await expect(page.locator('.theme-picker-notice')).toBeVisible()
    expect(await updates.jsonValue()).toEqual({ styles: 1, previews: ['violet-diary'] })
    await picker.evaluate(el => {
      for (const key of ['ArrowDown', 'Escape']) {
        el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      }
    })
    await page.waitForTimeout(150)
    await expect(last).toHaveAttribute('aria-pressed', 'true')
    expect(await updates.jsonValue()).toEqual({ styles: 1, previews: ['violet-diary'] })
  } finally {
    await app.close()
  }
})

function installedIllustrations(script = 'void 0', sample?: string) {
  const id = 'test-plates'
  const data: Record<string, string> = {}
  const file = (path: string, text: string) => {
    const sha256 = createHash('sha256').update(text).digest('hex')
    data['theme-plugins/files/' + sha256] = text
    return { path, sha256, bytes: Buffer.byteLength(text) }
  }
  const preview = file('test/preview.png', 'preview')
  const slot = {
    item: '.mu-container > h1:nth-child(1n+1 of h1){--am-picture:linear-gradient(red, blue);--am-slot:1}',
    first: '', after: ''
  }
  const manifest = file('plugins/test-plates/1/manifest.json', JSON.stringify({
    id, api: 1, revision: 1, options: { cover: { slots: [slot] }, samples: sample ? { en: sample, zh: sample } : undefined },
    styles: ['.mu-container > h1::before{content:"";display:block;height:160px;background-image:var(--am-picture)}'],
    files: { 'main.js': file('test/main.js', script), 'preview.png': preview }
  }))
  data['theme-plugins/installed.json'] = JSON.stringify([{
    id, name: 'Test plates', author: 'Example', revision: 1, minAppVersion: '0.1.0', api: 1,
    dark: true, background: '#213448', preview, manifest
  }])
  return data
}

test('changing a partially scrolled cover keeps the button below the tabs and expanded toolbar', async() => {
  const { app, page } = await launchWithMarkdown(markdown, {
    env: stargazerEnv,
    userDataFiles: installedIllustrations(),
    windowLayout: { showTabBar: true },
    preferences: { theme: 'test-plates', followSystemTheme: false, showTopFormatToolbar: true, topFormatToolbarExpanded: true }
  })
  try {
    await mockStargazer(app, page)
    await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::update', { theme: 'test-plates' }))
    const cover = page.locator('.editor-component .mu-container > h1').first()
    const change = page.locator('.covers-change')
    await expect(cover).toHaveCSS('--am-slot', '1')
    await expect(page.locator('.covers-trigger')).toBeVisible()
    await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::update', { hiddenBottomRightButtons: ['cover'] }))
    await expect(page.locator('.covers-trigger')).toBeHidden()
    await expect(page.locator('.theme-picker-trigger')).toBeVisible()
    await expect(cover).toHaveCSS('--am-slot', '1')
    await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::update', { hiddenBottomRightButtons: [] }))
    await expect(page.locator('.covers-trigger')).toBeVisible()
    await clickMenuById(app, 'bottomBarStyleLeftOnly')
    await expect(page.locator('.covers-trigger')).toBeHidden()
    await expect(cover).toHaveCSS('--am-slot', '1')
    await expect(page.locator('.editor-tabs')).toBeVisible()
    await expect(page.locator('.top-format-controls')).toBeVisible()
    await cover.hover()
    await expect(change).toBeVisible()

    await page.locator('.editor-tabs').hover()
    await expect(change).toBeHidden()
    const { right, top } = await cover.evaluate(async heading => {
      const pane = heading.closest('.editor-component')
      const toolbar = document.querySelector('.top-format-controls')?.getBoundingClientRect()
      if (!pane || !toolbar) throw new Error('Missing editor pane or formatting toolbar')
      const scrolled = new Promise<void>(resolve => pane.addEventListener('scroll', () => resolve(), { once: true }))
      pane.scrollTop += heading.getBoundingClientRect().top - toolbar.top + toolbar.height / 2
      await scrolled
      return { right: heading.getBoundingClientRect().right, top: pane.getBoundingClientRect().top }
    })
    await page.mouse.move(right - 30, top + 45)
    await expect(change).toBeVisible()
    const button = await change.evaluate(el => el.getBoundingClientRect().toJSON())
    expect(button.top).toBeGreaterThanOrEqual(top)
    expect(button.right).toBeLessThanOrEqual(right)
    await change.click()
    await expect(page.locator('.covers-menu option:checked')).toContainText('Heading 0')
  } finally {
    await app.close()
  }
})

test('a theme receives one layout and scroll notification for a burst within a frame', async() => {
  const script = `
    const log = document.body.dataset
    window.themePlugin.listen(({type, value}) => {
      if (type === 'layout') log.top = String(value.headings[0]?.box[1])
      if (type === 'scroll') {
        log.count = String(Number(log.count || 0) + 1)
        log.scrollTop = log.top
      }
    })
  `
  const { app, page } = await launchWithMarkdown(markdown, {
    env: stargazerEnv,
    userDataFiles: installedIllustrations(script),
    preferences: { theme: 'test-plates', followSystemTheme: false, themeMotionReduce: false }
  })
  try {
    await mockStargazer(app, page)
    await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::update', { theme: 'test-plates' }))
    const frame = page.locator('.editor-wrapper').frameLocator('iframe[data-plugin-layer="interaction"]').locator('body')
    await expect(frame).toHaveAttribute('data-top', /^-?\d+/)
    const before = Number(await frame.getAttribute('data-count'))
    await page.locator('.editor-component').evaluate(element => {
      for (let i = 0; i < 10; i++) element.dispatchEvent(new Event('scroll'))
    })
    await expect(frame).toHaveAttribute('data-count', String(before + 1))
    expect(await frame.getAttribute('data-scroll-top')).toBe(await frame.getAttribute('data-top'))
  } finally {
    await app.close()
  }
})

test('switching tabs and discarding a draft do not replay the stationary pointer into the theme', async() => {
  test.setTimeout(60000)
  const script = `
    const log = document.body.dataset
    window.themePlugin.listen(({ type, value }) => {
      if (type === 'active') {
        log.active = String(value)
        if (value === 'hidden') log.events = ''
      }
      if (type === 'document') {
        log.documents = (log.documents || '') + (value.previous ? 'switch,' : 'open,')
        log.selectionOnSwitch = log.selection
      }
      if (type === 'selection') log.selection = String(value.collapsed)
      if (type === 'event' && value.name === 'change') log.flushed = 'yes'
      if (type === 'event' && ['pointerover', 'pointerenter', 'pointermove', 'pointerleave'].includes(value.name)) {
        log.events = (log.events || '') + value.name + ':' + Math.round(value.x) + ','
      }
    })
  `
  const { app, page } = await launchWithMarkdown(markdown, {
    env: stargazerEnv,
    windowLayout: { showTabBar: true },
    userDataFiles: installedIllustrations(script),
    preferences: { theme: 'test-plates', followSystemTheme: false, themeMotionReduce: false, autoSave: false }
  })
  try {
    await mockStargazer(app, page)
    await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::update', { theme: 'test-plates' }))
    await isolateGestureInput(app, page)
    const editor = page.locator('.editor-wrapper')
    const log = editor.frameLocator('iframe[data-plugin-layer="interaction"]').locator('body')
    const tabs = page.locator('.tabs-container > li')
    const draft = page.locator('.tabs-container > li.unsaved')
    const handoff = () => editor.evaluate(host => {
      const frame = host.querySelector('iframe[data-plugin-layer="interaction"]')!
      const { left, top } = frame.getBoundingClientRect()
      const mouse = { pointerType: 'mouse', isPrimary: true, clientX: left + 170, clientY: top + 140, movementX: 320, movementY: 280 }
      const strip = document.querySelector('.tabs-container')!
      for (const clientX of [150, 180]) {
        strip.dispatchEvent(new PointerEvent('pointerover', { ...mouse, clientX, clientY: 30 }))
      }
      for (const type of ['pointerover', 'pointerenter', 'pointermove', 'pointermove']) {
        host.dispatchEvent(new PointerEvent(type, mouse))
      }
      host.dispatchEvent(new PointerEvent('pointermove', { ...mouse, clientX: left + 190, movementX: 20 }))
    })
    const verifyReturn = async(switches: number) => {
      await expect(log).toHaveAttribute('data-documents', 'open,' + 'switch,'.repeat(switches))
      await expect(log).toHaveAttribute('data-selection-on-switch', 'true')
      await expect(log).toHaveAttribute('data-active', 'true')
      await handoff()
      await expect(log).toHaveAttribute('data-events', 'pointermove:190,')
    }
    await expect(log).toHaveAttribute('data-documents', 'open,')
    await editor.locator('.mu-paragraph').first().evaluate(line => document.getSelection()?.selectAllChildren(line))
    await expect(log).toHaveAttribute('data-selection', 'false')
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, 'Unsaved draft')
    await expect(draft).toHaveClass(/active/)
    await verifyReturn(1)
    await tabs.first().click()
    await expect(editor).toContainText('Heading 0')
    await verifyReturn(2)
    await draft.click()
    await expect(editor).toContainText('Unsaved draft')
    await verifyReturn(3)
    const prompt = await app.evaluateHandle(({ dialog }) => {
      const state = { opened: false, discard: () => {} }
      dialog.showMessageBox = async() => {
        state.opened = true
        await new Promise<void>(resolve => { state.discard = resolve })
        return { response: 1, checkboxChecked: false }
      }
      return state
    })
    await draft.locator('.close-icon').click()
    await expect.poll(() => prompt.evaluate(state => state.opened)).toBe(true)
    await expect(log).toHaveAttribute('data-active', 'hidden')
    await handoff()
    await editor.evaluate(host => host.dispatchEvent(new Event('change')))
    await expect(log).toHaveAttribute('data-flushed', 'yes')
    await expect(log).toHaveAttribute('data-events', '')
    await prompt.evaluate(state => state.discard())
    await expect(tabs).toHaveCount(1)
    await expect(editor).toContainText('Heading 0')
    await verifyReturn(4)
  } finally {
    await app.close()
  }
})

test('theme plugins receive the context click and real pane crossings only', async() => {
  const script = `
    const log = document.body.dataset
    window.themePlugin.listen(({ type, value }) => {
      if (type !== 'event') return
      if (value.name === 'contextmenu') log.events = 'contextmenu'
      if (log.events && ['pointerleave', 'pointerenter', 'pointermove'].includes(value.name)) log.events += ',' + value.name
    })
  `
  const { app, page } = await launchWithMarkdown(markdown, {
    env: stargazerEnv,
    userDataFiles: installedIllustrations(script),
    preferences: { theme: 'test-plates', followSystemTheme: false, themeMotionReduce: false }
  })
  try {
    await mockStargazer(app, page)
    await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::update', { theme: 'test-plates' }))
    await isolateGestureInput(app, page)
    const editor = page.locator('.editor-wrapper')
    const log = editor.frameLocator('iframe[data-plugin-layer="interaction"]').locator('body')
    await expect(log).toBeAttached()
    await editor.evaluate(host => {
      const line = host.querySelector('.mu-paragraph')
      if (!line) throw new Error('Missing editor paragraph')
      const box = line.getBoundingClientRect()
      const mouse = { pointerType: 'mouse', clientX: box.left + 40, clientY: box.top + 8 }
      line.addEventListener('contextmenu', event => event.preventDefault(), { once: true })
      line.dispatchEvent(new MouseEvent('contextmenu', { ...mouse, button: 2, bubbles: true, cancelable: true }))
      host.dispatchEvent(new PointerEvent('pointerleave', mouse))
      host.dispatchEvent(new PointerEvent('pointerenter', mouse))
      host.dispatchEvent(new PointerEvent('pointerleave', { ...mouse, relatedTarget: document.body }))
      host.dispatchEvent(new PointerEvent('pointerenter', { ...mouse, relatedTarget: document.body }))
      line.dispatchEvent(new PointerEvent('pointermove', mouse))
    })
    await expect(log).toHaveAttribute('data-events', 'contextmenu,pointerleave,pointerenter,pointermove')
  } finally {
    await app.close()
  }
})

test('online wheel gestures survive changes under the pointer in the editor and the scrolling sample', async() => {
  const sample = '# Leaves\n\nA [leaf](#leaves).\n\n' + 'A **leaf** in the wind.\n\n'.repeat(80)
  const script = `
    const log = document.body.dataset
    window.themePlugin.listen(({ type, value }) => {
      if (type === 'progress') log.progress = String(value)
      if (type !== 'event') return
      if (value.name === 'wheel') {
        log.wheels = String(Number(log.wheels || 0) + 1)
        log.point = [value.y, value.dy].join(',')
      }
      if (log.wheels && (value.name === 'pointerenter' || value.name === 'pointerleave')) log.edge = value.name
    })
  `
  const { app, page } = await launchWithMarkdown(sample, {
    env: stargazerEnv,
    userDataFiles: installedIllustrations(script, sample),
    preferences: { theme: 'test-plates', followSystemTheme: false, themeMotionReduce: false }
  })
  try {
    const github = await mockStargazer(app, page)
    await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::update', { theme: 'test-plates' }))
    await page.bringToFront()
    const layer = 'iframe[data-plugin-layer="interaction"]'
    const editor = page.locator('.editor-wrapper')
    const log = editor.frameLocator(layer).locator('body')
    await expect(log).toBeAttached()
    await editor.hover()
    await page.mouse.wheel(0, 120)
    await expect(log).toHaveAttribute('data-wheels', '1')
    await editor.locator('.mu-paragraph').first().evaluate(line => {
      line.dispatchEvent(new PointerEvent('pointerleave'))
      line.dispatchEvent(new PointerEvent('pointerenter'))
    })
    await editor.locator('.mu-link').first().evaluate(link => {
      link.dispatchEvent(new WheelEvent('wheel', { deltaY: -3, deltaMode: WheelEvent.DOM_DELTA_LINE }))
    })
    await expect(log).toHaveAttribute('data-wheels', '2')
    await expect(log).toHaveAttribute('data-point', /,-48$/)
    await expect(log).not.toHaveAttribute('data-edge')
    await page.mouse.move(1, 1)
    await expect(log).toHaveAttribute('data-edge', 'pointerleave')

    await clickMenuById(app, 'previewThemes')
    const preview = page.frameLocator('.theme-sample iframe')
    const previewLog = preview.frameLocator(layer).locator('body')
    await expect(previewLog).toBeAttached()
    await preview.locator('main').evaluate(main => {
      window.scrollTo(0, 400)
      main.dispatchEvent(new WheelEvent('wheel', { clientY: 135, deltaY: 1, deltaMode: WheelEvent.DOM_DELTA_PAGE }))
    })
    await expect.poll(() => preview.locator('main').evaluate(() => window.scrollY)).toBeGreaterThan(300)
    const height = await preview.locator('main').evaluate(() => window.innerHeight)
    await expect(previewLog).toHaveAttribute('data-point', `135,${height}`)
    await expect.poll(() => previewLog.evaluate(el => Number(el.dataset.progress))).toBeGreaterThan(0)
    expect(await preview.locator(layer).evaluate(el => el.getBoundingClientRect().top)).toBe(0)

    await github.evaluate(state => { state.status = 503 })
    const advance = async(days: number) => app.evaluate(({ powerMonitor }, elapsed) => {
      const now = Date.now
      Date.now = () => now() + elapsed
      powerMonitor.emit('resume')
    }, days * 86_400_000)
    const auth = () => page.evaluate(() => window.electron.ipcRenderer.invoke('mt::stargazer::state'))
    const preferences = () => page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))
    await advance(1)
    await expect.poll(auth).toMatchObject({ onlineThemeAccess: 'expired_network' })
    expect((await preferences()).theme).toBe('test-plates')
    const installed = page.locator('.theme-picker [data-theme-id="test-plates"]')
    await expect(installed).toHaveCount(0)
    await page.locator('.theme-picker .theme-sources button').last().click()
    await expect(installed.locator('.current')).toBeVisible()
    await expect(page.locator('.theme-picker .download-theme')).toHaveCount(0)
    await advance(6)
    await expect.poll(auth).toMatchObject({ verified: null })
    await expect(installed).toHaveCount(0)
    await expect.poll(preferences).toMatchObject({ theme: 'violet-diary' })
    await expect(page.locator(layer)).toHaveCount(0)
    const result = await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::update', { theme: 'test-plates' }))
    expect(result.status).toBe('failed')
  } finally {
    await app.close()
  }
})

test('returning to a long original restores the selection and shows covers as they enter view', async() => {
  // Keep both distant covers mounted even when the editor pages longer files.
  const titles = Array.from({ length: 18 }, (_, i) => `# Title ${i}`)
  titles.splice(9, 0, 'Anchor paragraph.')
  const { app, page } = await launchWithMarkdown(titles.join('\n\n'), {
    env: stargazerEnv,
    userDataFiles: installedIllustrations(),
    preferences: { theme: 'pine-ink', followSystemTheme: false }
  })
  try {
    await mockStargazer(app, page)
    await app.evaluate(({ net }) => {
      const fetch = net.fetch.bind(net)
      net.fetch = async(url, options) => {
        if (String(url).includes('/autumnmark-theme/main/')) return new Response(null, { status: 503 })
        return fetch(url, options)
      }
    })
    const picker = page.locator('.theme-picker')
    const paragraph = page.locator('.editor-component .mu-paragraph')
    const before = await paragraph.evaluate(el => {
      el.scrollIntoView({ block: 'center' })
      window.getSelection()?.selectAllChildren(el)
      return el.getBoundingClientRect().top
    })
    await page.locator('.theme-picker-trigger').click()
    await expect(page.locator('.theme-sample')).toBeVisible()
    for (const id of ['airmail', 'test-plates']) {
      if (id === 'test-plates') await picker.locator('.theme-sources button').last().click()
      await picker.locator(`[data-theme-id="${id}"]`).click()
      await picker.locator('.apply-theme').click()
      await expect(picker.locator(`[data-theme-id="${id}"] .current`)).toBeVisible()
    }
    await picker.locator('.sample-toggle').click()
    await expect.poll(() => paragraph.evaluate((el, y) => Math.abs(el.getBoundingClientRect().top - y), before)).toBeLessThan(4)
    expect(await page.evaluate(() => window.getSelection()?.toString())).toContain('Anchor paragraph.')
    const headings = page.locator('.editor-component .mu-container > h1')
    const hasArt = (i: number) => headings.nth(i).evaluate(el => getComputedStyle(el, '::before').backgroundImage.includes('linear-gradient'))
    await expect.poll(() => hasArt(8)).toBe(true)
    await expect.poll(() => hasArt(0)).toBe(false)
    await headings.first().evaluate(el => el.scrollIntoView())
    await expect.poll(() => hasArt(0)).toBe(true)
    await picker.locator('.close-picker').click()
    await expect.poll(() => hasArt(8)).toBe(true)
  } finally {
    await app.close()
  }
})

test('the read-only sample compares themes without replacing or closing the original document', async() => {
  const { app, page } = await launchWithMarkdown(markdown, {
    preferences: { language: 'zh-CN', theme: 'light', followSystemTheme: false, autoSave: false }
  })
  try {
    const picker = page.locator('.theme-picker')
    const toggle = picker.getByRole('switch', { name: '示例', exact: true })
    const original = page.locator('.editor-component .mu-paragraph').first()
    await original.click()
    await page.keyboard.press('End')
    await page.keyboard.type(' draft')
    await page.locator('.theme-picker-trigger').click()
    await expect(toggle).toBeChecked()
    await toggle.click()
    await expect(toggle).not.toBeChecked()
    const anchor = page.locator('.editor-component h1').filter({ hasText: 'Heading 5' })
    await anchor.evaluate(el => el.scrollIntoView({ block: 'center' }))
    const position = () => anchor.evaluate(el => el.getBoundingClientRect().top)
    const before = await position()
    await toggle.click()
    const sample = page.locator('.theme-sample')
    const preview = sample.frameLocator('iframe')
    await expect(toggle).toBeChecked()
    await expect(sample.locator('.sample-tab')).toContainText('秋岭观星志.md')
    await expect(preview.locator('.mu-read-only h1')).toContainText('秋岭观星志')
    await expect(preview.locator('.mu-container > :nth-child(-n+6)')).toHaveCount(6)
    expect(await preview.locator('.mu-container > :nth-child(-n+6)').evaluateAll(els => els.map(el => el.tagName)))
      .toEqual(['H1', 'H2', 'H3', 'H4', 'H5', 'H6'])
    await expect(preview.locator('.sample-level')).toHaveText(['H1', 'H2', 'H3', 'H4', 'H5', 'H6'])
    await expect(preview.locator('.mu-table').first().locator('.mu-table-row')).toHaveCount(5)
    await expect(preview.locator('.mu-task-list-item')).toHaveCount(7)
    await expect(preview.locator('.mu-math-block')).toHaveCount(2)
    await expect(preview.locator('.mu-github-alert')).toHaveCount(5)
    await expect(preview.locator('.mu-content-tabs-bar').getByRole('tab')).toHaveCount(5)
    await preview.locator('h1').evaluate(() => window.scrollTo(0, 500))
    await picker.locator('[data-theme-id="violet-diary"]').click()
    await expect(picker.locator('[data-theme-id="violet-diary"] .preview-label')).toBeVisible()
    await expect(preview.locator('body')).toHaveClass(/\bdark\b/)
    await expect(sample.locator('.sample-tab')).toContainText('暮色留声.md')
    await expect(preview.locator('h1')).toContainText('暮色留声')
    await expect(preview.locator('h1')).toBeInViewport()
    await picker.locator('.compare').hover()
    await page.mouse.down()
    await expect(preview.locator('h1')).toContainText('秋岭观星志')
    await expect(preview.locator('body')).not.toHaveClass(/\bdark\b/)
    await page.mouse.up()
    await expect(preview.locator('h1')).toContainText('暮色留声')
    await expect(preview.locator('body')).toHaveClass(/\bdark\b/)
    await page.keyboard.press('Escape')
    await expect(picker.locator('.apply-theme')).toHaveCount(0)
    await expect(preview.locator('body')).not.toHaveClass(/\bdark\b/)
    await sample.locator('.original').click()
    await expect(sample).toBeHidden()
    await expect(toggle).not.toBeChecked()
    await expect.poll(async() => Math.abs(await position() - before)).toBeLessThan(4)
    await toggle.click()
    await expect(sample).toBeVisible()
    await sendIpcToRenderer(app, 'mt::editor-close-tab')
    await expect(sample).toBeHidden()
    await expect(original).toContainText('draft')
    await toggle.click()
    await expect(sample).toBeVisible()
    await picker.locator('.close-picker').click()
    await expect(sample).toHaveCount(0)
    await expect(original).toContainText('draft')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('the first visible sample frame has the current theme and reuses the preview until the picker closes', async() => {
  const { app, page } = await launchWithMarkdown('# Original', {
    preferences: { language: 'zh-CN', theme: 'violet-diary', followSystemTheme: false }
  })
  try {
    const picker = page.locator('.theme-picker')
    const toggle = picker.locator('.sample-toggle')
    const sample = page.locator('.theme-sample')
    const frames = await page.evaluateHandle(() => {
      const firstFrames: Array<{ title?: string | null; dark?: boolean }> = []
      let visible = false
      function observe(): void {
        const sample = document.querySelector('.theme-sample')
        const shown = !!sample && getComputedStyle(sample).visibility === 'visible'
        if (shown && !visible) {
          const frame = sample.querySelector('iframe')
          const content = frame?.contentDocument
          firstFrames.push({ title: content?.querySelector('h1')?.textContent, dark: content?.body.classList.contains('dark') })
        }
        visible = shown
        if (firstFrames.length < 3) requestAnimationFrame(observe)
      }
      requestAnimationFrame(observe)
      return firstFrames
    })
    const firstFrames = () => frames.jsonValue()
    await page.locator('.theme-picker-trigger').click()
    const dark = { title: expect.stringContaining('暮色留声'), dark: true }
    await expect.poll(firstFrames).toEqual([dark])
    const frame = await sample.locator('iframe').elementHandle()
    await expect(sample.frameLocator('iframe').locator('.code-editor-host')).toHaveCount(0)
    await toggle.click()
    await expect(sample).toBeHidden()
    await toggle.click()
    await expect.poll(firstFrames).toEqual([dark, dark])
    await toggle.click()
    await picker.locator('[data-theme-id="pine-ink"]').click()
    await expect(picker.locator('[data-theme-id="pine-ink"] .preview-label')).toBeVisible()
    await expect(sample).toBeHidden()
    await toggle.click()
    await expect.poll(firstFrames).toEqual([dark, dark, { title: expect.stringContaining('松间借宿'), dark: false }])
    expect(await frame.evaluate(el => el.isConnected)).toBe(true)
    await toggle.click()
    await picker.locator('.close-picker').click()
    await expect(sample).toHaveCount(0)
    await page.locator('.theme-picker-trigger').click()
    await expect(toggle).toBeChecked()
    await expect(sample).toBeVisible()
  } finally {
    await app.close()
  }
})

test('the sample switch follows keyboard previews and applied themes', async() => {
  const { app, page } = await launchWithMarkdown('# 我的原稿', {
    preferences: { language: 'zh-CN', theme: 'pine-ink', followSystemTheme: false, themeMotion: 'gentle', themeMotionReduce: false }
  })
  try {
    await clickMenuById(app, 'previewThemes')
    const picker = page.locator('.theme-picker')
    const toggle = picker.getByRole('switch', { name: '示例' })
    const sample = page.locator('.theme-sample')
    const preview = sample.frameLocator('iframe')
    const heading = preview.locator('h1')
    await expect(toggle).toBeChecked()
    await toggle.focus()
    await page.keyboard.press('Space')
    await expect(toggle).not.toBeChecked()
    await page.keyboard.press('Space')
    await expect(heading).toContainText('松间借宿')
    await expect(preview.locator('.mu-frontmatter')).toContainText('松关')
    await expect(preview.locator('.mu-diagram-preview svg')).toHaveCount(0)
    await inspectSampleMedia(preview)
    await expect(preview.locator('.mu-github-alert')).toHaveCount(5)
    await preview.locator('.mu-link[href="#pine-ink"]').click()
    await expect(preview.locator('.mu-table')).toBeInViewport()
    await toggle.focus()
    await page.keyboard.press('ArrowDown')
    await expect(heading).toContainText('海棠寄远')
    await picker.locator('[data-theme-id="nord"]').click()
    await expect(heading).toContainText('秋岭观星志')
    await toggle.click()
    await expect(sample).toBeHidden()
    await expect(page.locator('.editor-component h1')).toContainText('我的原稿')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('sample opens from an empty editor and yields to a new document', async() => {
  const { app, page } = await launchWithMarkdown('', { preferences: { language: 'en', theme: 'light', followSystemTheme: false } })
  try {
    await clickMenuById(app, 'previewThemes')
    const toggle = page.locator('.theme-picker .sample-toggle')
    await expect(toggle).toBeChecked()
    const sample = page.locator('.theme-sample')
    await expect(sample.frameLocator('iframe').locator('h1')).toContainText('Autumn Ridge Almanac')
    await page.locator('.theme-picker [data-theme-id="airmail"]').click()
    await expect(sample.frameLocator('iframe').locator('h1')).toContainText('By Seaplane')
    await toggle.click()
    await expect(sample).toBeHidden()
    await toggle.click()
    await expect(sample).toBeVisible()
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, '# Another note')
    await expect(sample).toBeHidden()
    await expect(page.locator('.mu-container h1')).toContainText('Another note')
    await expect(toggle).not.toBeChecked()
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('the picker replaces the full sidebar until explicitly closed, even while editing', async() => {
  const { app, page } = await launchWithMarkdown('Autumn', {
    preferences: { theme: 'pine-ink', followSystemTheme: false, autoSave: false },
    windowLayout: { showSideBar: false }
  })
  try {
    const sidebar = page.locator('.side-bar-left')
    const toggle = page.locator('.sidebar-toggle')
    const themeButton = page.locator('.theme-picker-trigger')
    const picker = page.locator('.theme-picker')
    await sendIpcToRenderer(app, 'mt::set-view-layout', { sideBarWidth: 330, rightColumn: 'outline' })
    await expect(page.locator('#sidebar-panel-outline')).toBeVisible()
    await expect(sidebar).toHaveCSS('width', '330px')
    const originalSidebar = await sidebar.boundingBox()
    const illustration = await sidebar.evaluate(el => getComputedStyle(el, '::before').backgroundImage)
    expect(illustration).toContain('data:image/svg+xml')
    const editor = page.locator('.editor-middle')
    const originalEditor = await editor.boundingBox()
    await themeButton.click()
    await expect(themeButton).toHaveAttribute('aria-expanded', 'true')
    await expect(sidebar).toBeHidden()
    await expect(toggle).toBeDisabled()
    expect(await picker.boundingBox()).toEqual(originalSidebar)
    const previewArt = () => picker.locator('aside').evaluate(el => getComputedStyle(el, '::before').backgroundImage)
    await expect.poll(previewArt).toBe(illustration)
    expect(await editor.boundingBox()).toEqual(originalEditor)
    await picker.locator('.sample-toggle').click()
    await picker.locator('.filters button').last().click()
    await expect(picker.locator('.sample-toggle')).not.toBeChecked()
    await page.keyboard.press('ArrowDown')
    await expect(page.locator('body')).toHaveClass(/\bdark\b/)
    await expect.poll(previewArt).not.toBe(illustration)
    const paragraphs = page.locator('.mu-container .mu-paragraph')
    await paragraphs.first().click()
    await page.keyboard.press('End')
    await page.keyboard.type(' sky')
    await page.keyboard.press('Enter')
    await page.keyboard.type('Blue')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('End')
    await page.keyboard.type('!')
    await page.keyboard.press('Escape')
    await expect(paragraphs).toHaveText(['Autumn sky!', 'Blue'])
    await expect(picker).toBeVisible()
    await sendIpcToRenderer(app, 'mt::toggle-view-layout-entry', 'showSideBar')
    await expect(sidebar).toBeHidden()
    expect(await editor.boundingBox()).toEqual(originalEditor)
    const win = await app.browserWindow(page)
    await win.evaluate(window => window.setContentSize(720, 470))
    await page.waitForFunction(() => window.innerWidth <= 720)
    const compactPicker = await picker.boundingBox()
    const compactEditor = await editor.boundingBox()
    await expect(page.locator('body')).toHaveClass(/\bdark\b/)
    await themeButton.click()
    await expect(themeButton).toHaveAttribute('aria-expanded', 'false')
    await expect(picker).toBeHidden()
    await expect(toggle).toBeEnabled()
    await expect(page.locator('#sidebar-panel-outline')).toBeVisible()
    expect(await sidebar.boundingBox()).toEqual(compactPicker)
    expect(await editor.boundingBox()).toEqual(compactEditor)
    await expect(page.locator('body')).not.toHaveClass(/\bdark\b/)
    await expect(paragraphs).toHaveText(['Autumn sky!', 'Blue'])
    await toggle.click()
    await expect(sidebar).toBeHidden()
    await themeButton.click()
    expect(await picker.boundingBox()).toEqual(compactPicker)
    await picker.locator('aside header .close-picker').click()
    await expect(sidebar).toBeHidden()
  } finally {
    await app.close()
  }
})

test('command palette preview stays open across documents and leaves other windows unchanged', async() => {
  const { app, page } = await launchWithMarkdown('# Autumn', {
    preferences: { language: 'en', theme: 'pine-ink', followSystemTheme: false },
    suppressErrorDialog: true
  })
  try {
    const opened = app.waitForEvent('window')
    await clickMenuById(app, 'openThemeSettings')
    const settings = await opened
    await expect(settings.locator('.theme-slot strong')).toHaveText('松风明月')
    const editor = await app.browserWindow(page)
    await editor.evaluate(win => {
      win.focus()
      win.webContents.send('mt::show-command-palette')
    })
    const input = page.locator('.command-palette input.search')
    await expect(input).toBeVisible()
    await input.fill('Change Theme')
    await page.locator('.command-palette .command-item').filter({ hasText: 'Change Theme' }).first().click()
    await expect(input).toBeHidden()
    const picker = page.locator('.theme-picker')
    await picker.locator('.filters button').last().click()
    await page.keyboard.press('ArrowDown')
    await expect(page.locator('body')).toHaveClass(/\bdark\b/)
    await expect(settings.locator('body')).not.toHaveClass(/\bdark\b/)
    await expect(settings.locator('.theme-slot strong')).toHaveText('松风明月')
    await editor.evaluate(win => win.webContents.send('mt::new-untitled-tab', true, '# Another note'))
    await expect(page.locator('.mu-container h1')).toContainText('Another note')
    await expect(picker).toBeVisible()
    await expect(page.locator('body')).toHaveClass(/\bdark\b/)
    await picker.locator('aside header .close-picker').click()
    await expect(picker).toBeHidden()
    await expect(page.locator('body')).not.toHaveClass(/\bdark\b/)
    await expect(page.locator('.theme-picker-trigger')).toContainText('松风明月')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('following the system distinguishes assigning a theme from switching now', async() => {
  const { app, page } = await launchWithMarkdown('# Autumn', {
    preferences: { language: 'en', followSystemTheme: true, lightModeTheme: 'pine-ink', darkModeTheme: 'violet-diary' }
  })
  try {
    const prefs = () => page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))
    const before = await prefs()
    const dark = before.theme === 'violet-diary'
    const picker = page.locator('.theme-picker')
    const menu = dark ? 'previewLightThemes' : 'previewDarkThemes'
    const other = dark ? 'airmail' : 'night-orbit'
    const slot = dark ? 'lightModeTheme' : 'darkModeTheme'
    const current = dark ? 'grand-theatre' : 'begonia-letter'
    await clickMenuById(app, menu)
    await expect(picker.locator('.filters [aria-pressed="true"]')).toHaveText(dark ? 'Light' : 'Dark')
    await picker.locator(`[data-theme-id="${other}"]`).click()
    await expect(picker.locator('.decision')).toBeHidden()
    await picker.locator('.apply-theme').click()
    await expect(picker.locator('.decision')).toBeVisible()
    expect(await prefs()).toMatchObject({ theme: before.theme, followSystemTheme: true, [slot]: before[slot] })
    await picker.locator('.assign').click()
    await expect(picker.locator('.decision')).toBeHidden()
    await expect(picker).toBeVisible()
    expect(await prefs()).toMatchObject({ theme: before.theme, followSystemTheme: true, [slot]: other })
    const label = await app.evaluate(({ Menu }, id) => Menu.getApplicationMenu()?.getMenuItemById(id)?.label, menu)
    expect(label).toContain(dark ? '晴空航邮' : '星轨夜航')
    await clickMenuById(app, 'previewThemes')
    await picker.locator(`[data-theme-id="${current}"]`).click()
    expect(await prefs()).toMatchObject({ theme: before.theme, followSystemTheme: true, [slot]: other })
    await picker.locator('.apply-theme').click()
    await expect(picker.locator(`[data-theme-id="${current}"] .current`)).toBeVisible()
    expect(await prefs()).toMatchObject({ theme: current, followSystemTheme: true, [slot]: other })
    await clickMenuById(app, menu)
    await picker.locator(`[data-theme-id="${other}"]`).click()
    await picker.locator('.apply-theme').click()
    await expect(picker.locator('.assign')).toBeDisabled()
    await picker.locator('.fix').click()
    await expect(picker.locator(`[data-theme-id="${other}"] .current`)).toBeVisible()
    await picker.locator('aside header .close-picker').click()
    await expect(picker).toBeHidden()
    expect(await prefs()).toMatchObject({ theme: other, followSystemTheme: false })
    await clickMenuById(app, 'follow-system-theme')
    await expect.poll(prefs).toMatchObject({ theme: current, followSystemTheme: true })
    await clickMenuById(app, 'fixed-theme')
    await expect.poll(prefs).toMatchObject({ theme: current, followSystemTheme: false })
  } finally {
    await app.close()
  }
})

test('each featured preview shows its sidebar, animated margins and four painted gestures', async() => {
  test.setTimeout(240000)
  const { app, page } = await launchWithMarkdown('# Original', {
    preferences: { theme: 'light', followSystemTheme: false, themeMotion: 'gentle', themeMotionReduce: true }
  })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    await clickMenuById(app, 'previewThemes')
    const picker = page.locator('.theme-picker')
    const sidebar = picker.locator('aside')
    const sample = page.frameLocator('.theme-sample iframe')
    const main = sample.locator('main')
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    const pictures = new Set<string>()
    for (const { id } of bundledThemes) {
      await picker.locator(`[data-theme-id="${id}"]`).click()
      await expect(main).toHaveAttribute('data-motion-theme', id)
      await expect(sample.locator('.am-air')).toBeVisible()
      await expect(sample.locator('.am-air > *').first()).toBeAttached()
      await expect.poll(() => sidebar.evaluate(el => {
        const style = getComputedStyle(el, '::before')
        return style.backgroundImage.includes('data:image/') && parseFloat(style.height) > 0
      }), { message: id }).toBe(true)
      const picture = await sidebar.evaluate(el => getComputedStyle(el, '::before').backgroundImage)
      expect(pictures.has(picture), id).toBe(false)
      pictures.add(picture)
      const heading = sample.locator('.mu-container > h1').first()
      const height = await heading.evaluate(el => el.clientHeight)
      expect(height, id).toBeGreaterThan(0)
      expect(height, id).toBeLessThanOrEqual(211)

      const painted = async(name: string) => {
        const response = name
        await expect.poll(() => sample.locator('body').evaluate((root, response) => {
          const el = [...root.querySelectorAll<HTMLCanvasElement>(`canvas[data-response="${response}"]`)].at(-1)
          if (!el?.width || !el.height) return false
          const pixels = el.getContext('2d')?.getImageData(0, 0, el.width, el.height)
          return pixels?.data.some((value, i) => i % 4 === 3 && value > 0)
        }, response), { message: id + ' ' + name }).toBe(true)
      }
      const position = { x: 44, y: 186 }
      await main.hover({ position: { x: 44, y: 102 } })
      const pane = await main.boundingBox()
      if (!pane) throw new Error('Missing sample pane for ' + id)
      await page.mouse.move(pane.x + position.x, pane.y + position.y, { steps: 6 })
      await painted('hover')
      await main.click({ position })
      await painted('click')
      // Starting outside the previous tap’s 32px radius avoids turning this into a triple-click combo.
      await main.dblclick({ position: { x: position.x, y: position.y + 50 } })
      await painted('double')
      await main.click({ position, button: 'right' })
      await painted('context')
      await expect(sample.locator('.mu-container .theme-response')).toHaveCount(0)
    }
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(sample.locator('.theme-response, .am-air')).toHaveCount(0)
    await picker.locator('[data-theme-id="light"]').click()
    await expect.poll(() => sidebar.evaluate(el => getComputedStyle(el, '::before').content)).toBe('none')
    expect(errors).toEqual([])
  } finally {
    await app.close()
  }
})
