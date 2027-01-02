import { expect, test } from '@playwright/test'
import type { ElectronApplication } from 'playwright'
import type * as FileSystem from 'node:fs'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type {
  ApplicationState,
  WindowCheckpointRequest
} from '../../src/shared/types/applicationState'
import { applyMarkdownEdits } from '../../src/shared/markdownEdits'
import type { LargeFileDraft } from '../../src/shared/largeFile'
import { launchElectron, showOutline, sendIpcToRenderer } from './helpers'

let directory: string
let profile: string
let running: ElectronApplication | null = null
test.beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'mt-close-view-race-'))
  profile = join(directory, 'profile')
})
test.afterEach(async() => {
  if (running) await running.close()
  running = null
  rmSync(directory, { recursive: true, force: true })
})
const state = (): ApplicationState =>
  JSON.parse(readFileSync(join(profile, 'state', 'application-state.json'), 'utf8'))
const launch = async(firstText: string, secondText: string) => {
  const first = join(directory, 'first.md')
  const second = join(directory, 'second.md')
  writeFileSync(first, firstText)
  writeFileSync(second, secondText)
  const launched = await launchElectron([first, second], {
    userDataDir: profile,
    preferences: { language: 'en', autoSave: false, openFilesInNewWindow: false },
    suppressErrorDialog: true
  })
  running = launched.app
  await expect(launched.page.locator('.tabs-container > li')).toHaveCount(2)
  return launched
}

for (const dirty of [false, true]) {
  for (const stage of ['recovery', 'metadata', 'cleanup'] as const) {
    test(`batch close preserves edits received during ${stage} IO (dirty=${dirty})`, async() => {
      const { app, page } = await launch('First clean file', 'Second clean file')
      await sendIpcToRenderer(app, 'mt::switch-tab-by-index', 1)
      await expect(page.getByRole('textbox', { name: 'Document', exact: true })).toContainText('Second clean file')
      if (dirty) {
        await page
          .getByRole('textbox', { name: 'Document', exact: true })
          .fill('Approved earlier draft')
        await expect
          .poll(() => state().session.windows[0].documents[1].content.kind)
          .toBe('recovery')
      }
      const before = state().session.windows[0]
      const firstId = before.documents[0].id
      const secondId = before.documents[1].id
      await app.evaluate(
        ({ ipcMain, dialog }, { firstId, secondId, windowId, stage }) => {
          const audit = globalThis as unknown as {
            held: boolean
            received: boolean
            release: () => void
          }
          audit.held = false
          audit.received = false
          dialog.showMessageBox = async() => ({ response: 1, checkboxChecked: false })
          const filesystem = process.getBuiltinModule('fs') as typeof FileSystem
          const promises = process.getBuiltinModule('fs/promises') as typeof FileSystem.promises
          if (stage === 'recovery') {
            // Recovery records stream into a random temporary file before the atomic replacement.
            const open = promises.open
            promises.open = async(...args) => {
              const file = await open(...args)
              if (args[1] === 'wx' && String(args[0]).endsWith('.tmp') && String(args[0]).includes(windowId)) {
                const sync = file.sync.bind(file)
                file.sync = async() => {
                  const record = JSON.parse(filesystem.readFileSync(args[0], 'utf8'))
                  if (!audit.held && record.documentId === firstId && record.status === 'discarded') {
                    audit.held = true
                    await new Promise<void>(resolve => { audit.release = resolve })
                  }
                  await sync()
                }
              }
              return file
            }
          }
          if (stage === 'cleanup') {
            const unlink = promises.unlink
            promises.unlink = async(pathname) => {
              if (!audit.held && String(pathname).endsWith(`${firstId}.json`)) {
                audit.held = true
                await new Promise<void>((resolve) => {
                  audit.release = resolve
                })
              }
              await unlink(pathname)
            }
          }
          const rename = filesystem.rename
          filesystem.rename = ((source, target, callback) => {
            let closingTarget = false
            if (stage === 'metadata' && String(target).endsWith('application-state.json')) {
              const candidate = JSON.parse(
                filesystem.readFileSync(source, 'utf8')
              ) as ApplicationState
              const window = candidate.session.windows.find((entry) => entry.id === windowId)
              closingTarget =
                !!window && !window.documents.some((document) => document.id === firstId)
            }
            if (!audit.held && closingTarget) {
              audit.held = true
              audit.release = () => rename(source, target, callback)
              return
            }
            rename(source, target, callback)
          }) as typeof rename
          const handlers = (
            ipcMain as unknown as {
              _invokeHandlers: Map<string, (...args: unknown[]) => Promise<unknown>>
            }
          )._invokeHandlers
          const checkpoint = handlers.get('mt::state::checkpoint')
          if (!checkpoint) throw new Error('Missing checkpoint handler')
          handlers.set('mt::state::checkpoint', (...args) => {
            const request = args[1] as WindowCheckpointRequest
            if (
              request.dirtyContents.some(
                (update) =>
                  update.documentId === secondId &&
                  update.markdown?.includes('New draft')
              )
            )
              audit.received = true
            return checkpoint(...args)
          })
        },
        { firstId, secondId, windowId: before.id, stage }
      )
      await page.evaluate(() => {
        const root = document.querySelector('#app') as Element & {
          __vue_app__: {
            config: {
              globalProperties: { $pinia: { _s: Map<string, { CLOSE_ALL_TABS(): void }> } }
            }
          }
        }
        root.__vue_app__.config.globalProperties.$pinia._s.get('editor')?.CLOSE_ALL_TABS()
      })
      await expect
        .poll(() => app.evaluate(() => (globalThis as unknown as { held: boolean }).held))
        .toBe(true)
      await page
        .getByRole('textbox', { name: 'Document', exact: true })
        .fill('New draft during close')
      await expect
        .poll(() => app.evaluate(() => (globalThis as unknown as { received: boolean }).received))
        .toBe(true)
      await app.evaluate(() => (globalThis as unknown as { release: () => void }).release())
      const recovered = () => {
        const record = JSON.parse(readFileSync(join(profile, 'recovery', before.id, `${secondId}.json`), 'utf8'))
        const draft: LargeFileDraft = JSON.parse(record.markdown)
        const markdown = applyMarkdownEdits('Second clean file', draft.pages.map(([, edit]) => edit))
        return { status: record.status, markdown }
      }
      await expect
        .poll(() => {
          try {
            return recovered().markdown.trim()
          } catch {
            return null
          }
        })
        .toBe('New draft during close')
      await expect
        .poll(
          () =>
            state().session.windows[0].documents.find((document) => document.id === secondId)
              ?.content.kind
        )
        .toBe('recovery')
      expect(state().session.windows[0].documents.map((document) => document.id)).toEqual([
        firstId,
        secondId
      ])
      await expect(page.getByRole('textbox', { name: 'Document', exact: true })).toContainText(
        'New draft during close'
      )
      const body = recovered()
      expect(body.status).toBe('dirty')
      expect(body.markdown).toContain('New draft during close')
    })
  }
}

test('interaction while restore hashing is delayed preserves current outline folds', async() => {
  const markdown = '# A\n\n## B\n\n### Child\n\n## C\n'
  const first = await launch(markdown, '# Other file\n')
  await showOutline(first.app, first.page)
  await expect(first.page.locator('.side-bar-toc .el-tree-node__label:visible')).toHaveText([
    'A',
    'B',
    'Child',
    'C'
  ])
  await sendIpcToRenderer(first.app, 'mt::switch-tab-by-index', 1)
  await expect.poll(() => {
    const snapshot = state().session.windows[0]
    return !!snapshot.documents[0].view && snapshot.activeDocumentId === snapshot.documents[1].id
  }).toBe(true)
  // In-session switches reuse the hash. Restart with the second tab active to exercise a real pending restore.
  await first.app.close()
  running = null
  const { app, page } = await launchElectron([], { userDataDir: profile, suppressErrorDialog: true })
  running = app
  await showOutline(app, page)
  await expect(page.locator('.side-bar-toc .el-tree-node__label:visible')).toHaveText([
    'Other file'
  ])
  await page.evaluate((markdown) => {
    const audit = window as unknown as { held: boolean; release: () => void; finished: boolean }
    audit.held = false
    audit.finished = false
    const digest = window.crypto.subtle.digest.bind(window.crypto.subtle)
    window.crypto.subtle.digest = async(algorithm, data) => {
      const input = new TextDecoder().decode(data as ArrayBuffer)
      if (!audit.held && input.trim() === markdown.trim()) {
        audit.held = true
        await new Promise<void>((resolve) => {
          audit.release = resolve
        })
        const result = await digest(algorithm, data)
        audit.finished = true
        return result
      }
      return digest(algorithm, data)
    }
  }, markdown)
  await sendIpcToRenderer(app, 'mt::switch-tab-by-index', 0)
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { held: boolean }).held))
    .toBe(true)
  const content = page
    .locator('.side-bar-toc .el-tree-node__content')
    .filter({ has: page.locator('.el-tree-node__label', { hasText: /^B$/ }) })
  await content.locator(':scope > .el-tree-node__expand-icon').click()
  await expect(page.locator('.side-bar-toc .el-tree-node__label:visible')).toHaveText([
    'A',
    'B',
    'C'
  ])
  await page.evaluate(() => (window as unknown as { release: () => void }).release())
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { finished: boolean }).finished))
    .toBe(true)
  await expect
    .poll(() => state().session.windows[0].documents[0].view?.collapsedOutlineKeys.length)
    .toBe(1)
  await expect(page.locator('.side-bar-toc .el-tree-node__label:visible')).toHaveText([
    'A',
    'B',
    'C'
  ])
})
