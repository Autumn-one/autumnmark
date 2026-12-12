import { expect, test } from '@playwright/test'
import { enterSourceMode, expectNoRendererErrors, getMarkdownContent, launchWithDoc, launchWithMarkdown, sendIpcToRenderer } from './helpers'
import type { Editor } from '../../src/renderer/src/codeMirror'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { encodeCompactImage } from '../../src/main/filesystem/compactImage/codec'

const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a8oUAAAAASUVORK5CYII='
const source = `before ![needle](${png} "needle") after needle\n`

for (const mode of ['source', 'rich'] as const) {
  test(`${mode} search shows malformed-media failures and disables replacement`, async() => {
    const markdown = 'needle before\n\ndata:image/' + 'a'.repeat(9000) + '\n'
    const { app, page } = await launchWithMarkdown(markdown, { preferences: { language: 'en', autoSave: false } })
    try {
      if (mode === 'source') await enterSourceMode(page, app)
      await sendIpcToRenderer(app, 'mt::editor-edit-action', 'replace')
      const bar = page.locator('.search-bar')
      await bar.locator('.search input').fill('needle')
      await expect(bar.locator('.input-wrapper.error')).toBeVisible()
      await expect(bar.getByRole('button', { name: 'Replace All', exact: true })).toBeDisabled()
      expect(await getMarkdownContent(page, app)).toBe(markdown)
    } finally { await app.close() }
  })

  test(`${mode} search replaces media labels without altering attachments, including undo and redo`, async() => {
    const { app, page } = await launchWithMarkdown(source, { preferences: { language: 'en', autoSave: false } })
    try {
      if (mode === 'source') await enterSourceMode(page, app)
      await sendIpcToRenderer(app, 'mt::editor-edit-action', 'replace')
      const bar = page.locator('.search-bar')
      await expect(bar).toBeVisible()
      const find = bar.locator('.search input')
      await find.fill('iVBOR')
      await expect(bar.locator('.search-result')).toContainText('0')
      await find.fill('needle')
      await expect(bar.locator('.search-result')).toContainText('3')
      const chip = mode === 'source' ? '.embedded-image-chip.media-search-match' : '.mu-embedded-image.mu-media-search-match'
      await expect(page.locator(chip).first()).toBeVisible()
      await bar.locator('.replace input').fill('changed')
      await bar.getByRole('button', { name: 'Replace All', exact: true }).click()
      const markdown = async() => mode === 'source' ? page.evaluate(() => {
        const node = document.querySelector('.source-code .CodeMirror') as (HTMLElement & { CodeMirror?: Editor }) | null
        return node?.CodeMirror?.getValue() ?? ''
      }) : getMarkdownContent(page, app)
      await expect.poll(markdown).toBe(source.replaceAll('needle', 'changed'))
      await sendIpcToRenderer(app, 'mt::editor-edit-action', 'undo')
      await expect.poll(markdown).toBe(source)
      await sendIpcToRenderer(app, 'mt::editor-edit-action', 'redo')
      await expect.poll(markdown).toBe(source.replaceAll('needle', 'changed'))
    } finally {
      await app.close()
    }
  })

  test(`${mode} replaces one selected media label precisely`, async() => {
    const { app, page } = await launchWithMarkdown(`![needle](${png}) after\n`, { preferences: { language: 'en', autoSave: false } })
    try {
      if (mode === 'source') await enterSourceMode(page, app)
      await sendIpcToRenderer(app, 'mt::editor-edit-action', 'replace')
      const bar = page.locator('.search-bar')
      await bar.locator('.search input').fill('needle')
      await expect(bar.locator('.search-result')).toContainText('1')
      await bar.locator('.replace input').fill('changed')
      await bar.locator('.replace .button:not(.right)').click()
      await expect.poll(() => getMarkdownContent(page, app)).toBe(`![changed](${png}) after\n`)
    } finally { await app.close() }
  })
}

test('buffered search isolates cancellation and reuses the renderer projection between queries', async() => {
  const markdown = '# before needle\n\n' + 'A paragraph of ordinary text.\n\n'.repeat(20000) +
    '![cover](data:image/png;base64,' + 'a'.repeat(6 * 1024 ** 2) + ')\n\n# after needle\n'
  const { app, page } = await launchWithMarkdown(markdown, { preferences: { language: 'en', autoSave: false } })
  try {
    await expect(page.locator('.editor-component[data-virtual-document]')).toBeVisible()
    await app.evaluate(({ ipcMain }) => {
      const handlers = Reflect.get(ipcMain, '_invokeHandlers') as Map<string, (...args: unknown[]) => Promise<unknown>>
      const original = handlers.get('mt::large-file::search-projection')!
      Reflect.set(globalThis, 'mediaSearchProjectionCalls', 0)
      handlers.set('mt::large-file::search-projection', (...args) => {
        Reflect.set(globalThis, 'mediaSearchProjectionCalls', Reflect.get(globalThis, 'mediaSearchProjectionCalls') + 1)
        return original(...args)
      })
    })
    const cancelled = await page.evaluate(async() => {
      const root = document.querySelector('#app') as HTMLElement & {
        __vue_app__: { config: { globalProperties: { $pinia: { _s: Map<string, { currentFile: { id: string } }> } } } }
      }
      const id = root.__vue_app__.config.globalProperties.$pinia._s.get('editor')!.currentFile.id
      const ipc = window.electron.ipcRenderer
      const old = ipc.invoke('mt::large-file::search-projection', id, '', 'old')
      const current = ipc.invoke('mt::large-file::search-projection', id, '', 'current')
      await ipc.invoke('mt::large-file::cancel-search-projection', id, 'old')
      return { old: await old, current: (await current)?.kind }
    })
    expect(cancelled).toEqual({ old: null, current: 'snapshot' })
    await sendIpcToRenderer(app, 'mt::editor-edit-action', 'find')
    const bar = page.locator('.search-bar')
    await bar.locator('.search input').fill('needle')
    await expect(bar.locator('.search-result')).toHaveText('1 / 2')
    const calls = await app.evaluate(() => Reflect.get(globalThis, 'mediaSearchProjectionCalls'))
    expect(calls).toBe(3)
    await bar.locator('.search input').fill('before')
    await expect(bar.locator('.search-result')).toHaveText('1 / 1')
    await bar.locator('.search input').fill('after')
    await expect(bar.locator('.search-result')).toHaveText('1 / 1')
    expect(await app.evaluate(() => Reflect.get(globalThis, 'mediaSearchProjectionCalls'))).toBe(calls)
  } finally { await app.close() }
})

test('staged images keep private bytes out of repeated queries, replacement and undo', async() => {
  test.setTimeout(60_000)
  const content = '# before needle\n\n![cover](data:image/png;base64,' + 'a'.repeat(12 * 1024 ** 2) + ')\n\n# after needle\n'
  const { app, page, filePath } = await launchWithMarkdown(content, { preferences: { language: 'en', autoSave: false } })
  try {
    const initial = await getMarkdownContent(page, app)
    expect(initial).toMatch(/~ami-[a-f\d]{64}~/)
    await enterSourceMode(page, app)
    await sendIpcToRenderer(app, 'mt::editor-edit-action', 'replace')
    const bar = page.locator('.search-bar')
    const input = bar.locator('.search input')
    await input.fill('~ami-')
    await expect(bar.locator('.search-result')).toHaveText('0 / 0')
    await input.fill('aaaa')
    await input.fill('needle')
    await expect(bar.locator('.search-result')).toHaveText('1 / 2')
    await input.fill('after')
    await expect(bar.locator('.search-result')).toHaveText('1 / 1')
    await input.fill('needle')
    await expect(bar.locator('.search-result')).toHaveText('1 / 2')
    await bar.locator('.replace input').fill('edited')
    await bar.getByRole('button', { name: 'Replace All', exact: true }).click()
    await expect.poll(() => getMarkdownContent(page, app)).toBe(initial.replaceAll('needle', 'edited'))
    await sendIpcToRenderer(app, 'mt::editor-edit-action', 'undo')
    await expect.poll(() => getMarkdownContent(page, app)).toBe(initial)
    await sendIpcToRenderer(app, 'mt::editor-edit-action', 'redo')
    await expect.poll(() => getMarkdownContent(page, app)).toBe(initial.replaceAll('needle', 'edited'))
    await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
    await expect.poll(async() => (await readFile(filePath, 'utf8')) === content.replaceAll('needle', 'edited'), { timeout: 15_000 }).toBe(true)
  } finally { await app.close() }
})

test('buffered search clears viewport highlights when a later page has malformed media', async() => {
  const markdown = '# needle\n\n' + ('Ordinary body text. '.repeat(100) + '\n\n').repeat(300) +
    'data:image/' + 'a'.repeat(9000) + '\n'
  const { app, page } = await launchWithMarkdown(markdown, { preferences: { language: 'en', autoSave: false } })
  try {
    await expect(page.locator('.editor-component[data-virtual-document]')).toBeVisible()
    await sendIpcToRenderer(app, 'mt::editor-edit-action', 'replace')
    const bar = page.locator('.search-bar')
    await bar.locator('.search input').fill('needle')
    await expect(bar.locator('.input-wrapper.error')).toBeVisible()
    await expect(bar.getByRole('button', { name: 'Replace All', exact: true })).toBeDisabled()
    await expect(page.locator('.mu-highlight, .mu-selection, .mu-media-search-match')).toHaveCount(0)
  } finally { await app.close() }
})

test('source search and Replace All stream past the snapshot capacity and preserve embedded media', async() => {
  test.setTimeout(90_000)
  const paragraph = 'Ordinary body text. '.repeat(100) + '\n\n'
  const markdown = '# needle before\n\n' + paragraph.repeat(Math.ceil(33 * 1024 ** 2 / paragraph.length)) +
    '![label](data:image/png;base64,bmVlZGxl)\n\n# needle after\n'
  const { app, page, filePath } = await launchWithMarkdown(markdown, { preferences: { language: 'en', autoSave: false } })
  try {
    await enterSourceMode(page, app)
    await sendIpcToRenderer(app, 'mt::editor-edit-action', 'replace')
    const bar = page.locator('.search-bar')
    await bar.locator('.search input').fill('needle')
    await expect(bar.locator('.search-result')).toHaveText('1 / 2', { timeout: 30_000 })
    await bar.locator('.search input').press('Enter')
    await expect(bar.locator('.search-result')).toHaveText('2 / 2', { timeout: 30_000 })
    await bar.locator('.replace input').fill('changed')
    await bar.getByRole('button', { name: 'Replace All', exact: true }).click()
    await expect(bar.locator('.search-result')).toHaveText('0 / 0', { timeout: 30_000 })
    await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
    await expect.poll(async() => (await readFile(filePath, 'utf8')) === markdown.replaceAll('needle', 'changed'), { timeout: 30_000 }).toBe(true)
  } finally { await app.close() }
})

for (const kind of ['image/png', 'video/mp4']) {
  test(`buffered ${kind} search reveals and replaces text after a cross-page attachment`, async() => {
    const url = `data:${kind};base64,${'a'.repeat(2 * 1024 ** 2)}`
    const media = kind.startsWith('image') ? `![cover](${url})` : `<video src="${url}" controls></video>`
    const initial = `# needle first\n\n${media}\n\n# needle last\n`
    const { app, page, filePath } = await launchWithMarkdown(initial, { preferences: { language: 'en', autoSave: false } })
    try {
      await sendIpcToRenderer(app, 'mt::editor-edit-action', 'replace')
      const bar = page.locator('.search-bar')
      const query = bar.locator('.search input')
      await query.fill('needle')
      await expect(bar.locator('.search-result')).toHaveText('1 / 2')
      await query.press('Enter')
      await expect(bar.locator('.search-result')).toHaveText('2 / 2')
      await expect(page.locator('.editor-component h1').last()).toContainText('needle last')
      await bar.locator('.replace input').fill('changed')
      await bar.locator('.replace .button:not(.right)').click()
      await expect(page.locator('.editor-component h1').last()).toContainText('changed last')
      await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
      await expect.poll(async() => (await readFile(filePath, 'utf8')) === initial.replace('needle last', 'changed last')).toBe(true)
    } finally { await app.close() }
  })
}

for (const mode of ['source', 'rich'] as const) {
  test(mode + ' replaces text in a compact document without changing stored image bytes', async() => {
    test.setTimeout(60_000)
    const file = test.info().outputPath('替换.md')
    const image = await readFile(resolve('static/logo-96px.png'))
    const encoded = encodeCompactImage(image, 'image/png')
    const note = '# 秋天 🍂\n\n观察 ![观察](' + encoded + ' "观察") 观察\n'
    await writeFile(file, '\ufeff' + note, 'utf16le')
    const { app, page } = await launchWithDoc(file, { preferences: { autoSave: false, language: 'en' }, suppressErrorDialog: true })
    try {
      if (mode === 'source') await enterSourceMode(page, app)
      await sendIpcToRenderer(app, 'mt::editor-edit-action', 'replace')
      const bar = page.locator('.search-bar')
      const query = bar.locator('.search input')
      await query.fill(image.toString('base64').slice(20, 40))
      await expect(bar.locator('.search-result')).toHaveText('0 / 0')
      await query.fill('观察')
      await expect(bar.locator('.search-result')).toHaveText('1 / 4')
      await bar.locator('.replace input').fill('检查')
      await bar.getByRole('button', { name: 'Replace All', exact: true }).click()
      await expect(bar.locator('.search-result')).toHaveText('0 / 0')
      await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
      const expected = '\ufeff' + note.replaceAll('观察', '检查')
      await expect.poll(async() => (await readFile(file, 'utf16le')) === expected, { timeout: 15_000 }).toBe(true)
      await expectNoRendererErrors(app)
    } finally { await app.close() }
  })
}
