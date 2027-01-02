import { expect, test } from '@playwright/test'
import { open } from 'node:fs/promises'
import { clickMenuById, isolateGestureInput, launchElectron, sendIpcToRenderer, showOutline } from './helpers'

const MiB = 1024 ** 2
const sizes = { start: 4096, dense: MiB, extra: MiB, mixed: MiB, small: 6144, giant: 1024 * MiB, large: 256 * MiB }

async function writeSample(name: string, size: number) {
  const file = test.info().outputPath(name + '.md')
  const paragraph = '普通段落，内容与其他文档相同。Text with **bold** words and a [link](#section) followed by plain content.\n\n'
  const chunk = Buffer.from(('## Section\n\n' + paragraph.repeat(32)).repeat(256))
  const handle = await open(file, 'wx')
  try {
    let head = '# 测试 ' + name + '\n\n'
    if (name === 'dense') head += 'Row\n\n'.repeat(27000)
    if (name === 'mixed') {
      head += '[spec][ref]\n\n[ref]: #section\n\n```ts\nlet value = 1\n```\n\n| Name | Data |\n| --- | --- |\n| test | 42 |\n\n'
    }
    await handle.writeFile(head)
    let remaining = size - Buffer.byteLength(head)
    while (remaining >= chunk.length) {
      await handle.writeFile(chunk)
      remaining -= chunk.length
    }
    // Keep the last UTF-8 character intact when the byte limit falls in the middle of a line.
    const tail = Buffer.alloc(remaining, ' ')
    chunk.copy(tail, 0, 0, Math.max(0, chunk.lastIndexOf('\n\n', remaining - 1)))
    await handle.writeFile(tail)
  } finally {
    await handle.close()
  }
  return file
}

test('gigabyte tab first visits, eviction, deep returns and warm switches with real mouse input', async() => {
  test.skip(!process.env.TEST_GREP?.includes('gigabyte'), 'Opt in to writing more than 1.25 GiB of Markdown')
  test.setTimeout(240_000)
  const files: string[] = []
  for (const [name, size] of Object.entries(sizes)) files.push(await writeSample(name, size))
  const { app, page } = await launchElectron(files, {
    preferences: { language: 'en', autoSave: false, openFilesInNewWindow: false, switchTabOnPress: false },
    windowLayout: { showTabBar: true }
  })
  try {
    await isolateGestureInput(app, page)
    const tabs = page.locator('.tabs-container > li')
    await expect(tabs).toHaveCount(files.length, { timeout: 60_000 })
    const tab = (name: string) => tabs.filter({ hasText: name + '.md' })
    await expect(tab('start')).toHaveAttribute('aria-current', 'true')
    await page.evaluate(() => Reflect.set(window, '__AUTUMNMARK_TAB_PERF__', true))
    await app.evaluate(({ ipcMain }) => {
      type Handler = (...args: unknown[]) => Promise<unknown>
      const handlers = (ipcMain as unknown as { _invokeHandlers: Map<string, Handler> })._invokeHandlers
      const reads: { id: unknown; page: unknown }[] = []
      Reflect.set(globalThis, 'tabWindowReads', reads)
      const read = handlers.get('mt::large-file::window')
      if (!read) throw new Error('Missing window handler')
      handlers.set('mt::large-file::window', (...args) => {
        reads.push({ id: args[1], page: args[2] })
        return read(...args)
      })
    })

    const measure = async(name: string, trigger: 'press' | 'click' = 'click', deep = false) => {
      const target = tab(name)
      const id = await target.getAttribute('data-id')
      const reads = () => app.evaluate((_app, id) =>
        Reflect.get(globalThis, 'tabWindowReads').filter((call: { id: string }) => call.id === id).length, id)
      const before = await reads()
      await target.evaluate((element, { id, name, trigger, deep }) => {
        Reflect.deleteProperty(window, 'tabFrame')
        // The timing includes an actual press but must not depend on Playwright's hover dwell.
        element.addEventListener('pointerenter', e => e.stopImmediatePropagation(), { capture: true, once: true })
        element.addEventListener(trigger === 'press' ? 'pointerdown' : 'click', e => {
          let frames = 0
          const sample = () => {
            frames++
            const body = document.querySelector<HTMLElement>('.document-body')
            const title = body?.querySelector('.editor-component h1')
            const content = deep ? body?.querySelector('[data-midpoint]') : title
            const ready = !!body && body.dataset.documentId === id && !body.inert && !document.querySelector('.document-loading') &&
              (deep || title?.textContent?.includes(name)) && content && content.getBoundingClientRect().height > 0
            if (ready) {
              const layoutMs = performance.now() - e.timeStamp
              requestAnimationFrame(() => Reflect.set(window, 'tabFrame', { frames, layoutMs, nextMs: performance.now() - e.timeStamp }))
            } else if (frames < 600) requestAnimationFrame(sample)
          }
          requestAnimationFrame(sample)
        }, { capture: true, once: true })
      }, { id, name, trigger, deep })
      await target.click()
      await page.waitForFunction(id => Reflect.get(window, 'tabFrame') &&
        Reflect.get(window, '__tabSwitchPerfSamples')?.at(-1)?.toId === id, id, { timeout: 30_000 })
      const sample = await page.evaluate(() => {
        const { cache, trigger, prepareMs, mountedMs } = Reflect.get(window, '__tabSwitchPerfSamples').at(-1)
        const { frames, layoutMs, nextMs } = Reflect.get(window, 'tabFrame')
        return { cache, trigger, prepareMs, mountedMs, frames, layoutMs, nextMs }
      })
      expect(sample.trigger).toBe(trigger)
      return { ...sample, reads: await reads() - before }
    }
    // Two other disk heads separate the startup tab from the cold target.
    const cold = await measure('giant')
    expect(cold.reads).toBeGreaterThan(0)
    const largeId = await tab('large').getAttribute('data-id')
    await page.waitForFunction(id => performance.getEntriesByName('mt:tab-prewarm:' + id).length > 0, largeId, { timeout: 15000 })
    await sendIpcToRenderer(app, 'mt::user-preference', { switchTabOnPress: true })
    const idle = await measure('large', 'press')
    expect(idle.reads).toBe(0)
    expect(idle.frames).toBe(1)
    await sendIpcToRenderer(app, 'mt::user-preference', { switchTabOnPress: false })
    await measure('small')
    const dense = await measure('dense')
    await measure('extra')
    await showOutline(app, page)
    const mixed = await measure('mixed')
    await expect(page.locator('.editor-component table')).toBeVisible()
    await clickMenuById(app, 'tocMenuItem')
    const evicted = await measure('giant')
    expect(evicted.cache).not.toBe('rendered')
    console.info('first and evicted visits', { cold, idle, dense, mixed, evicted })

    const seekStart = Date.now()
    await page.locator('.large-file-scrollbar').evaluate(el => { el.scrollTop = (el.scrollHeight - el.clientHeight) / 2 })
    await expect(page.locator('.editor-component h1')).toHaveCount(0, { timeout: 90_000 })
    await expect(page.locator('.large-file-scroll-control')).toHaveAttribute('aria-valuenow', '50')
    const top = await page.locator('.editor-component .mu-container > p').first().evaluate(p => {
      p.setAttribute('data-midpoint', '')
      return p.getBoundingClientRect().top
    })
    const seekMs = Date.now() - seekStart
    await measure('start')
    const deep = await measure('giant', 'click', true)
    expect(deep).toMatchObject({ frames: 1, reads: 0, cache: 'rendered' })
    const restored = await page.locator('[data-midpoint]').evaluate(p => p.getBoundingClientRect().top)
    expect(Math.abs(restored - top)).toBeLessThan(2)
    console.info('first seek and return', { seekMs, deep })
    await page.locator('.large-file-scrollbar').evaluate(el => { el.scrollTop = 0 })
    await expect(page.locator('.editor-component h1')).toContainText('giant')

    const names = ['small', 'large', 'giant']
    for (const name of [...names, 'start']) await measure(name)
    const timings = new Map<string, number[]>()
    for (let visit = 0; visit < 10; visit++) {
      for (const name of names) {
        const frame = await measure(name)
        expect(frame, name).toMatchObject({ frames: 1, reads: 0, cache: 'rendered' })
        const samples = timings.get(name) ?? []
        samples.push(frame.layoutMs)
        timings.set(name, samples)
        await measure('start')
      }
    }
    let small = 0
    for (const [name, samples] of timings) {
      samples.sort((a, b) => a - b)
      const medianMs = (samples[4] + samples[5]) / 2
      console.info(name, { medianMs, p90Ms: samples[8] })
      if (name === 'small') small = medianMs
      // Allow one frame of input/refresh jitter on shared runners.
      else expect(medianMs, name).toBeLessThanOrEqual(small * 1.5 + 1000 / 60)
    }
  } finally {
    await app.close()
  }
})
