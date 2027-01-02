import { expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from 'playwright'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  launchElectron,
  sendIpcToRenderer,
  showOutline
} from './helpers'

const MOD = process.platform === 'darwin' ? 'Meta' : 'Control'

async function waitForTabCount(page: Page, count: number): Promise<void> {
  await expect(page.locator('.tabs-container > li')).toHaveCount(count, { timeout: 10000 })
}

async function waitForPaneCount(page: Page, count: number): Promise<void> {
  await expect(page.locator('.editor-pane-slot')).toHaveCount(count, { timeout: 10000 })
}

async function focusAndTypeInPane(page: Page, paneId: string, text: string): Promise<void> {
  const editor = page.locator(`.editor-pane-slot[data-pane-id="${paneId}"] .mu-editor`)
  await expect(editor).toBeVisible({ timeout: 10000 })
  const paragraph = editor.locator('p, h1, h2').last()
  await paragraph.click()
  await page.keyboard.press('End')
  await page.keyboard.type(text, { delay: 12 })
}

async function paneText(page: Page, paneId: string): Promise<string> {
  return page.locator(`.editor-pane-slot[data-pane-id="${paneId}"] .mu-editor`).innerText()
}

async function callEditorStore(
  page: Page,
  action: string,
  ...args: unknown[]
): Promise<unknown> {
  return page.evaluate(
    ({ actionName, actionArgs }) => {
      const root = document.querySelector('#app') as
        | (Element & { __vue_app__?: { config?: { globalProperties?: Record<string, unknown> } } })
        | null
      const pinia = root?.__vue_app__?.config?.globalProperties?.$pinia as
        | { _s?: Map<string, Record<string, (...a: unknown[]) => unknown>> }
        | undefined
      const store = pinia?._s?.get('editor')
      if (!store || typeof store[actionName] !== 'function') {
        throw new Error(`Missing editor store action: ${actionName}`)
      }
      return store[actionName](...actionArgs)
    },
    { actionName: action, actionArgs: args }
  )
}

async function getPaneSnapshot(page: Page): Promise<{
  activePaneId: string
  panes: Array<{ id: string; tabIds: string[]; activeTabId: string | null }>
  tabs: Array<{ id: string; filename: string; isPreview: boolean; isSaved: boolean }>
}> {
  return page.evaluate(() => {
    const root = document.querySelector('#app') as
      | (Element & { __vue_app__?: { config?: { globalProperties?: Record<string, unknown> } } })
      | null
    const pinia = root?.__vue_app__?.config?.globalProperties?.$pinia as
      | { _s?: Map<string, Record<string, unknown>> }
      | undefined
    const store = pinia?._s?.get('editor') as {
      activePaneId: string
      paneLeaves: Array<{ id: string; tabIds: string[]; activeTabId: string | null }>
      tabs: Array<{ id: string; filename: string; isPreview: boolean; isSaved: boolean }>
    }
    return {
      activePaneId: store.activePaneId,
      panes: store.paneLeaves.map((leaf) => ({
        id: leaf.id,
        tabIds: [...leaf.tabIds],
        activeTabId: leaf.activeTabId
      })),
      tabs: store.tabs.map((tab) => ({
        id: tab.id,
        filename: tab.filename,
        isPreview: !!tab.isPreview,
        isSaved: !!tab.isSaved
      }))
    }
  })
}

async function dragPointer(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
  onBeforeRelease?: () => Promise<void>
): Promise<void> {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + 12, from.y + 4, { steps: 3 })
  await page.mouse.move(to.x, to.y, { steps: 10 })
  if (onBeforeRelease) await onBeforeRelease()
  await page.mouse.up()
}

test.describe('Multi-pane simultaneous WYSIWYG editing', () => {
  for (const scenario of ['close in left pane', 'insert middle pane', 'close in same pane']) {
    test(`keeps an untitled draft editable after ${scenario}`, async() => {
      const tempDir = mkdtempSync(join(tmpdir(), 'autumnmark-pane-draft-'))
      const files = (scenario === 'close in left pane' ? ['a.md', 'b.md'] : ['a.md'])
        .map(name => join(tempDir, name))
      for (const file of files) writeFileSync(file, 'Saved document\n')

      let app: ElectronApplication | undefined
      try {
        const launched = await launchElectron(files, {
          windowLayout: { showTabBar: true },
          preferences: { autoSave: false, language: 'en' }
        })
        app = launched.app
        const { page } = launched
        await waitForTabCount(page, files.length)
        const initial = await getPaneSnapshot(page)
        const split = { targetPaneId: initial.panes[0].id, side: 'right' }
        if (scenario === 'close in same pane') {
          await callEditorStore(page, 'NEW_UNTITLED_TAB', { markdown: '', selected: true })
        } else {
          await callEditorStore(page, 'SPLIT_PANE_NEW_TAB', split)
        }
        await waitForTabCount(page, files.length + 1)
        const draft = (await getPaneSnapshot(page)).panes.at(-1)
        if (!draft?.activeTabId) throw new Error('Expected an active draft')
        expect(initial.tabs.map(tab => tab.id)).not.toContain(draft.activeTabId)
        const pane = page.locator(`.editor-pane-slot[data-pane-id="${draft.id}"]`)
        await focusAndTypeInPane(page, draft.id, 'draft')
        await expect(pane.locator('.mu-editor')).toContainText('draft')

        if (scenario === 'insert middle pane') {
          await callEditorStore(page, 'SPLIT_PANE_NEW_TAB', split)
          await waitForPaneCount(page, 3)
        } else {
          await callEditorStore(page, 'CLOSE_TABS', [initial.tabs[0].id])
          await waitForTabCount(page, files.length)
        }
        await expect(pane.locator('.document-opening')).toHaveCount(0)
        await expect(pane.locator('.document-body')).toHaveAttribute('data-document-id', draft.activeTabId)
        await focusAndTypeInPane(page, draft.id, ' continued')
        await expect(pane.locator('.mu-editor')).toContainText('draft continued')
      } finally {
        if (app) await app.close()
        rmSync(tempDir, { recursive: true, force: true })
      }
    })
  }

  test('keeps paged search, outline, scroll and saved undo with the document across a reverse move', async() => {
    test.setTimeout(60000)
    const tempDir = mkdtempSync(join(tmpdir(), 'autumnmark-split-pages-'))
    const large = join(tempDir, 'pages.md')
    const small = join(tempDir, 'notes.md')
    writeFileSync(large, '# Needle start\n\n' + 'Filler for distant pages.\n\n'.repeat(40000) + '# Needle end\n\nTail text\n')
    writeFileSync(small, '# Notes\n\nOther pane\n')
    const { app, page } = await launchElectron([small, large], {
      preferences: { autoSave: false, language: 'en' },
      windowLayout: { showTabBar: true, showSideBar: true }
    })
    try {
      await waitForTabCount(page, 2)
      const initial = await getPaneSnapshot(page)
      const tab = initial.tabs.find(item => item.filename === 'pages.md')
      if (!tab) throw new Error('Missing paged document')
      const root = initial.activePaneId
      await callEditorStore(page, 'SPLIT_PANE_WITH_TAB', { tabId: tab.id, targetPaneId: root, side: 'right' })
      await waitForPaneCount(page, 2)
      const right = page.locator('.editor-pane-slot').filter({ has: page.locator('[data-document-id="' + tab.id + '"]') })
      const left = page.locator('.editor-pane-slot[data-pane-id="' + root + '"]')
      const heading = right.locator('.editor-component[data-large-file] h1')
      await expect(heading).toContainText('Needle start')
      await expect(right.locator('.large-file-scrollbar')).toHaveCount(1)
      await expect(page.locator('#code-block-theme-menu')).toHaveCount(1)
      await showOutline(app, page)
      const labels = page.locator('#sidebar-panel-outline .el-tree-node__label')
      await expect(labels).toHaveText(['Needle start', 'Needle end'])
      await sendIpcToRenderer(app, 'mt::editor-edit-action', 'find')
      const query = right.locator('.search-bar .find-query').first()
      await query.fill('Needle')
      await expect(right.locator('.search-result')).toHaveText('1 / 2')
      await query.press('Enter')
      await expect(heading).toContainText('Needle end')
      await expect.poll(() => left.evaluate(async pane => {
        const sizes = new Set<string>()
        for (let i = 0; i < 6; i++) {
          await new Promise(resolve => requestAnimationFrame(resolve))
          const { width, height } = pane.getBoundingClientRect()
          sizes.add(width + 'x' + height)
        }
        return sizes.size
      })).toBe(1)
      await left.locator('.mu-editor p').first().click()
      await expect(right.locator('.search-bar')).toBeHidden()
      await expect(right.locator('.mu-highlight')).toHaveCount(0)
      await expect(labels).toHaveText(['Notes'])
      await expect(left).toHaveClass(/\bactive\b/)
      await right.locator('.mu-editor p').filter({ hasText: 'Tail text' }).click()
      await expect(labels).toHaveText(['Needle start', 'Needle end'])
      await page.keyboard.press('End')
      await page.keyboard.insertText(' saved-edit')
      await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
      await expect.poll(() => readFileSync(large, 'utf8').endsWith('Tail text saved-edit\n')).toBe(true)
      await expect.poll(async() => (await getPaneSnapshot(page)).tabs.find(item => item.id === tab.id)?.isSaved).toBe(true)
      await callEditorStore(page, 'MOVE_TAB_TO_PANE', { tabId: tab.id, targetPaneId: root })
      await waitForPaneCount(page, 1)
      await expect(left.locator('.mu-editor h1')).toContainText('Needle end')
      await expect(labels).toHaveText(['Needle start', 'Needle end'])
      await expect(left.locator('.mu-editor')).toContainText('Tail text saved-edit')
      await sendIpcToRenderer(app, 'mt::editor-edit-action', 'undo')
      await expect(left.locator('.mu-editor')).not.toContainText('saved-edit')
      await expect(left.locator('.mu-editor')).toContainText('Tail text')
      await callEditorStore(page, 'SPLIT_PANE_WITH_TAB', { tabId: tab.id, targetPaneId: root, side: 'right' })
      await waitForPaneCount(page, 2)
      await expect(heading).toContainText('Needle end')
      await callEditorStore(page, 'MERGE_ALL_PANES')
      await waitForPaneCount(page, 1)
      await expect(labels).toHaveText(['Needle start', 'Needle end'])
      await expect(heading).toContainText('Needle end')
    } finally {
      await app.close()
      rmSync(tempDir, { recursive: true, force: true })
    }
  })

  test('tracks format menu availability by pane and applies a theme to both source editors', async() => {
    const tempDir = mkdtempSync(join(tmpdir(), 'autumnmark-split-modes-'))
    const note = join(tempDir, 'note.md')
    const code = join(tempDir, 'config.json')
    writeFileSync(note, 'Plain text\n')
    writeFileSync(code, '{}\n')
    const { app, page } = await launchElectron([note, code], {
      preferences: { language: 'en', followSystemTheme: false },
      windowLayout: { showTabBar: true }
    })
    try {
      await waitForTabCount(page, 2)
      const initial = await getPaneSnapshot(page)
      const tab = initial.tabs.find(item => item.filename === 'config.json')
      if (!tab) throw new Error('Missing code document')
      await callEditorStore(page, 'SPLIT_PANE_WITH_TAB', { tabId: tab.id, side: 'right' })
      await waitForPaneCount(page, 2)
      const enabled = () => app.evaluate(({ Menu }) => Menu.getApplicationMenu()?.getMenuItemById('strongMenuItem')?.enabled)
      await expect.poll(enabled).toBe(false)
      await page.locator('.editor-pane-slot.inactive .mu-editor p').first().click()
      await expect.poll(enabled).toBe(true)
      await page.locator('.editor-pane-slot.inactive .CodeMirror').click()
      await expect.poll(enabled).toBe(false)
      await sendIpcToRenderer(app, 'mt::user-preference', { editorLayout: 'split' })
      await expect(page.locator('.source-code .CodeMirror')).toHaveCount(2)
      await sendIpcToRenderer(app, 'mt::user-preference', { theme: 'one-dark' })
      await expect(page.locator('.source-code .CodeMirror.cm-s-one-dark')).toHaveCount(2)
    } finally {
      await app.close()
      rmSync(tempDir, { recursive: true, force: true })
    }
  })

  test('edits two ordinary markdown files simultaneously across split panes, preserves undo across move, and saves to disk', async() => {
    const tempDir = mkdtempSync(join(tmpdir(), 'autumnmark-split-edit-'))
    const dirA = join(tempDir, 'alpha')
    const dirB = join(tempDir, 'beta')
    mkdirSync(dirA, { recursive: true })
    mkdirSync(dirB, { recursive: true })
    const fileA = join(dirA, 'left.md')
    const fileB = join(dirB, 'right.md')
    writeFileSync(fileA, 'Left initial\n', 'utf8')
    writeFileSync(fileB, 'Right initial\n', 'utf8')

    let app: ElectronApplication | undefined
    try {
      const launched = await launchElectron([fileA, fileB], {
        windowLayout: { showTabBar: true },
        preferences: { autoSave: false, language: 'en' }
      })
      app = launched.app
      const { page } = launched

      await waitForTabCount(page, 2)
      const beforeSplit = await getPaneSnapshot(page)
      const tabLeft = beforeSplit.tabs.find((t) => t.filename === 'left.md')!
      const tabRight = beforeSplit.tabs.find((t) => t.filename === 'right.md')!
      const rootPaneId = beforeSplit.panes[0]!.id

      // Split the inactive tab into a right pane (same store path as right-clicking an inactive tab).
      const inactiveTab = beforeSplit.panes[0]!.activeTabId === tabLeft.id ? tabRight : tabLeft
      const activeTab = inactiveTab.id === tabLeft.id ? tabRight : tabLeft
      await callEditorStore(page, 'SPLIT_PANE_WITH_TAB', {
        tabId: inactiveTab.id,
        targetPaneId: rootPaneId,
        side: 'right'
      })

      await waitForPaneCount(page, 2)
      const afterSplit = await getPaneSnapshot(page)
      const leftPane = afterSplit.panes.find((p) => p.tabIds.includes(activeTab.id))!
      const rightPane = afterSplit.panes.find((p) => p.tabIds.includes(inactiveTab.id))!
      expect(leftPane.id).not.toBe(rightPane.id)

      // Both panes are visibly side-by-side.
      const leftBox = await page.locator(`.editor-pane-slot[data-pane-id="${leftPane.id}"]`).boundingBox()
      const rightBox = await page.locator(`.editor-pane-slot[data-pane-id="${rightPane.id}"]`).boundingBox()
      expect(leftBox).not.toBeNull()
      expect(rightBox).not.toBeNull()
      expect(leftBox!.x + leftBox!.width).toBeLessThanOrEqual(rightBox!.x + 2)

      // Alternating rapid WYSIWYG typing across both panes.
      const leftPaneDocIsA = activeTab.id === tabLeft.id
      await focusAndTypeInPane(page, leftPane.id, ' L1')
      await focusAndTypeInPane(page, rightPane.id, ' R1')
      await focusAndTypeInPane(page, leftPane.id, ' L2')
      await focusAndTypeInPane(page, rightPane.id, ' R2')

      await expect.poll(() => paneText(page, leftPane.id)).toContain('L1 L2')
      await expect.poll(() => paneText(page, rightPane.id)).toContain('R1 R2')

      // Undo in rightPane must ONLY undo rightPane, leaving leftPane and earlier rightPane edits untouched.
      const rightEditor = page.locator(`.editor-pane-slot[data-pane-id="${rightPane.id}"] .mu-editor`)
      await rightEditor.locator('p, h1, h2').last().click()
      await page.keyboard.press('End')
      await page.keyboard.press('Enter')
      await page.keyboard.type('UNDO_ME', { delay: 12 })
      await expect.poll(() => paneText(page, rightPane.id)).toContain('UNDO_ME')
      await page.keyboard.press(`${MOD}+z`)
      await expect.poll(() => paneText(page, rightPane.id)).not.toContain('UNDO_ME')
      await expect.poll(() => paneText(page, rightPane.id)).toContain('R1 R2')
      await expect.poll(() => paneText(page, leftPane.id)).toContain('L1 L2')

      // Save both panes and verify disk files contain exact edits.
      await page.locator(`.editor-pane-slot[data-pane-id="${leftPane.id}"] .mu-editor`).click()
      await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
      const expectedLeftDisk = leftPaneDocIsA ? fileA : fileB
      const expectedRightDisk = leftPaneDocIsA ? fileB : fileA
      await expect.poll(() => readFileSync(expectedLeftDisk, 'utf8')).toContain('L1 L2')

      await page.locator(`.editor-pane-slot[data-pane-id="${rightPane.id}"] .mu-editor`).click()
      await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
      await expect.poll(() => readFileSync(expectedRightDisk, 'utf8')).toContain('R1 R2')

      // Type a fresh edit on a new line in rightPane, move the tab into leftPane (collapsing rightPane), and verify undo still works.
      await rightEditor.locator('p, h1, h2').last().click()
      await page.keyboard.press('End')
      await page.keyboard.press('Enter')
      await page.keyboard.type('AFTER_MOVE_UNDO', { delay: 12 })
      await expect.poll(() => paneText(page, rightPane.id)).toContain('AFTER_MOVE_UNDO')
      await callEditorStore(page, 'MOVE_TAB_TO_PANE', {
        tabId: inactiveTab.id,
        targetPaneId: leftPane.id
      })
      await waitForPaneCount(page, 1)
      await expect.poll(() => paneText(page, leftPane.id)).toContain('AFTER_MOVE_UNDO')
      await page.locator(`.editor-pane-slot[data-pane-id="${leftPane.id}"] .mu-editor`).click()
      await page.keyboard.press(`${MOD}+z`)
      await expect.poll(() => paneText(page, leftPane.id)).not.toContain('AFTER_MOVE_UNDO')
    } finally {
      if (app) await app.close()
      rmSync(tempDir, { recursive: true, force: true })
    }
  })

  test('supports pointer drag cross-pane & vertical split, divider resize, last-tab collapse, and session restart restoration', async() => {
    const tempDir = mkdtempSync(join(tmpdir(), 'autumnmark-split-drag-'))
    const userDataDir = mkdtempSync(join(tmpdir(), 'autumnmark-split-userdata-'))
    const fileA = join(tempDir, 'a.md')
    const fileB = join(tempDir, 'b.md')
    const fileC = join(tempDir, 'c.md')
    writeFileSync(fileA, '# Doc A\n', 'utf8')
    writeFileSync(fileB, '# Doc B\n', 'utf8')
    writeFileSync(fileC, '# Doc C\n', 'utf8')

    let app: ElectronApplication | undefined
    try {
      const launched = await launchElectron([fileA, fileB, fileC], {
        userDataDir,
        windowLayout: { showTabBar: true },
        preferences: { autoSave: false, language: 'en' }
      })
      app = launched.app
      const { page } = launched

      await waitForTabCount(page, 3)
      const initial = await getPaneSnapshot(page)
      const rootPaneId = initial.panes[0]!.id
      const tabB = initial.tabs.find((t) => t.filename === 'b.md')!
      const tabC = initial.tabs.find((t) => t.filename === 'c.md')!

      // 1. Real pointer drag of b.md to the right edge of Pane 1 -> creates horizontal split.
      const tabBEl = page.locator(`.editor-pane-slot[data-pane-id="${rootPaneId}"] li[data-id="${tabB.id}"]`)
      const pane1El = page.locator(`.editor-pane-slot[data-pane-id="${rootPaneId}"]`)
      const tabBBox = (await tabBEl.boundingBox())!
      const pane1Box = (await pane1El.boundingBox())!
      await dragPointer(
        page,
        { x: tabBBox.x + tabBBox.width / 2, y: tabBBox.y + tabBBox.height / 2 },
        { x: pane1Box.x + pane1Box.width - 24, y: pane1Box.y + pane1Box.height / 2 },
        async() => {
          await expect(page.locator('.pane-drop-overlay.zone-right')).toBeVisible()
        }
      )
      await waitForPaneCount(page, 2)

      // 2. Real pointer drag of c.md to the bottom edge of Pane 2 -> creates vertical nested split (3 panes total).
      const afterH = await getPaneSnapshot(page)
      const pane2 = afterH.panes.find((p) => p.tabIds.includes(tabB.id))!
      const tabCEl = page.locator(`.editor-pane-slot[data-pane-id="${rootPaneId}"] li[data-id="${tabC.id}"]`)
      const pane2El = page.locator(`.editor-pane-slot[data-pane-id="${pane2.id}"]`)
      const tabCBox = (await tabCEl.boundingBox())!
      const pane2Box = (await pane2El.boundingBox())!
      await dragPointer(
        page,
        { x: tabCBox.x + tabCBox.width / 2, y: tabCBox.y + tabCBox.height / 2 },
        { x: pane2Box.x + pane2Box.width / 2, y: pane2Box.y + pane2Box.height - 24 },
        async() => {
          await expect(page.locator('.pane-drop-overlay.zone-bottom')).toBeVisible()
        }
      )
      await waitForPaneCount(page, 3)

      const afterV = await getPaneSnapshot(page)
      const pane3 = afterV.panes.find((p) => p.tabIds.includes(tabC.id))!
      const pane2AfterV = (await page.locator(`.editor-pane-slot[data-pane-id="${pane2.id}"]`).boundingBox())!
      const pane3AfterV = (await page.locator(`.editor-pane-slot[data-pane-id="${pane3.id}"]`).boundingBox())!
      expect(pane2AfterV.y + pane2AfterV.height).toBeLessThanOrEqual(pane3AfterV.y + 2)

      // 3. Close the sole tab in Pane 3 -> Pane 3 collapses automatically back to 2 panes.
      await page.locator(`.editor-pane-slot[data-pane-id="${pane3.id}"] li[data-id="${tabC.id}"] .close-icon`).click({ force: true })
      await waitForPaneCount(page, 2)

      // 4. Persist session via clean window close and verify 2-pane split restores on relaunch.
      const divider = page.locator('.pane-split-divider.horizontal').first()
      await expect(divider).toBeVisible()
      await divider.focus()
      const beforeVal = await divider.getAttribute('aria-valuenow')
      await divider.press('ArrowRight')
      await expect(divider).not.toHaveAttribute('aria-valuenow', beforeVal ?? '')

      // Wait for persisted editorPanes checkpoint in application-state.json, then relaunch.
      const statePath = join(userDataDir, 'state', 'application-state.json')
      await expect.poll(() => {
        if (!existsSync(statePath)) return 0
        try {
          const parsed = JSON.parse(readFileSync(statePath, 'utf8'))
          const layout = parsed?.session?.windows?.[0]?.layout?.editorPanes
          return layout?.root?.type === 'split' ? layout.root.children.length : 0
        } catch {
          return 0
        }
      }, { timeout: 10000 }).toBe(2)

      await app.close()
      app = undefined

      const relaunched = await launchElectron([], {
        userDataDir,
        preferences: { autoSave: false, language: 'en' }
      })
      app = relaunched.app
      await waitForPaneCount(relaunched.page, 2)
      const restored = await getPaneSnapshot(relaunched.page)
      expect(restored.panes).toHaveLength(2)
      expect(restored.tabs.map((t) => t.filename).sort()).toEqual(['a.md', 'b.md'])

      // Merge all panes consolidates all tabs into 1 pane without closing any document.
      await callEditorStore(relaunched.page, 'MERGE_ALL_PANES')
      await waitForPaneCount(relaunched.page, 1)
      await waitForTabCount(relaunched.page, 2)
    } finally {
      if (app) await app.close()
      rmSync(tempDir, { recursive: true, force: true })
      rmSync(userDataDir, { recursive: true, force: true })
    }
  })

  test('supports read-only isolation per pane and single-tab split creating a new untitled document', async() => {
    const tempDir = mkdtempSync(join(tmpdir(), 'autumnmark-split-single-'))
    const fileA = join(tempDir, 'only.md')
    writeFileSync(fileA, 'Solo document\n', 'utf8')

    let app: ElectronApplication | undefined
    try {
      const launched = await launchElectron([fileA], {
        windowLayout: { showTabBar: true },
        preferences: { autoSave: false, language: 'en' }
      })
      app = launched.app
      const { page } = launched

      await waitForTabCount(page, 1)
      await waitForPaneCount(page, 1)

      // Single-tab split right creates a new untitled document in a right pane.
      await page.locator('.editor-tabs .pane-menu-btn').click({ force: true })
      await page.locator('.pane-actions-menu .split-right-btn').click()
      await waitForPaneCount(page, 2)
      await waitForTabCount(page, 2)

      const snap = await getPaneSnapshot(page)
      const soloPane = snap.panes.find((p) => p.tabIds.some((id) => snap.tabs.find((t) => t.id === id)?.filename === 'only.md'))!
      const newPane = snap.panes.find((p) => p.id !== soloPane.id)!

      // Lock soloPane as read-only; newPane remains editable!
      await callEditorStore(page, 'SET_READ_ONLY', soloPane.activeTabId, true)
      await focusAndTypeInPane(page, newPane.id, 'Editable in right pane')
      await expect.poll(() => paneText(page, newPane.id)).toContain('Editable in right pane')
    } finally {
      if (app) await app.close()
      rmSync(tempDir, { recursive: true, force: true })
    }
  })

  test('hands real DOM focus to target pane on programmatic split and pane-focus in both WYSIWYG and Source mode', async() => {
    const tempDir = mkdtempSync(join(tmpdir(), 'autumnmark-split-focus-'))
    const fileA = join(tempDir, 'a.md')
    const fileB = join(tempDir, 'b.md')
    const fileC = join(tempDir, 'c.md')
    writeFileSync(fileA, 'Alpha body\n', 'utf8')
    writeFileSync(fileB, 'Beta body\n', 'utf8')
    writeFileSync(fileC, 'Gamma body\n', 'utf8')

    let app: ElectronApplication | undefined
    try {
      const launched = await launchElectron([fileA, fileB, fileC], {
        windowLayout: { showTabBar: true },
        preferences: { autoSave: false, language: 'en' }
      })
      app = launched.app
      const { page } = launched

      await waitForTabCount(page, 3)
      const initial = await getPaneSnapshot(page)
      const rootPaneId = initial.panes[0]!.id
      const tabA = initial.tabs.find((t) => t.filename === 'a.md')!
      const tabB = initial.tabs.find((t) => t.filename === 'b.md')!

      // Focus a.md editor body first.
      await callEditorStore(page, 'UPDATE_CURRENT_FILE', tabA)
      await focusAndTypeInPane(page, rootPaneId, ' START')
      await expect.poll(() => paneText(page, rootPaneId)).toContain('START')

      // Split b.md right programmatically and type immediately WITHOUT clicking pane 2.
      await callEditorStore(page, 'SPLIT_PANE_WITH_TAB', {
        tabId: tabB.id,
        targetPaneId: rootPaneId,
        side: 'right'
      })
      await waitForPaneCount(page, 2)
      const afterSplit = await getPaneSnapshot(page)
      const rightPane = afterSplit.panes.find((p) => p.tabIds.includes(tabB.id))!
      await expect.poll(() =>
        page.evaluate((paneId) => {
          const active = document.activeElement
          return active?.closest('.editor-pane-slot')?.getAttribute('data-pane-id') ?? null
        }, rightPane.id)
      ).toBe(rightPane.id)

      await page.keyboard.type('DIRECT_WYSIWYG', { delay: 12 })
      await expect.poll(() => paneText(page, rightPane.id)).toContain('DIRECT_WYSIWYG')
      expect(await paneText(page, rootPaneId)).not.toContain('DIRECT_WYSIWYG')

      // The menu toggles only the active pane. Both editors must be in source mode for the focus handoff.
      await sendIpcToRenderer(app, 'mt::toggle-view-mode-entry', 'sourceCode')
      const leftSource = page.locator(`.editor-pane-slot[data-pane-id="${rootPaneId}"] .CodeMirror`)
      const rightSource = page.locator(`.editor-pane-slot[data-pane-id="${rightPane.id}"] .CodeMirror`)
      await expect(rightSource).toBeVisible({ timeout: 10000 })
      await expect(leftSource).toHaveCount(0)
      await page.locator(`.editor-pane-slot[data-pane-id="${rootPaneId}"] .source-toggle`).click()
      await expect(leftSource).toBeVisible({ timeout: 10000 })
      await expect(rightSource).toBeVisible()

      await leftSource.click()
      await expect.poll(() =>
        page.evaluate(() => document.activeElement?.closest('.editor-pane-slot')?.getAttribute('data-pane-id') ?? null)
      ).toBe(rootPaneId)

      await sendIpcToRenderer(app, 'mt::execute-command-by-id', 'view.focus-next-pane')
      await expect.poll(() =>
        page.evaluate(() => document.activeElement?.closest('.editor-pane-slot')?.getAttribute('data-pane-id') ?? null)
      ).toBe(rightPane.id)

      // Type directly WITHOUT clicking right CodeMirror!
      await page.keyboard.type('DIRECT_SOURCE', { delay: 12 })
      await expect.poll(() => rightSource.innerText()).toContain('DIRECT_SOURCE')
      expect(await leftSource.innerText()).not.toContain('DIRECT_SOURCE')
    } finally {
      if (app) await app.close()
      rmSync(tempDir, { recursive: true, force: true })
    }
  })

  test('guards pending tab switch race, sidebar inactive-pane reorder, merged tab order persistence, and 5-column min widths', async() => {
    const tempDir = mkdtempSync(join(tmpdir(), 'autumnmark-split-edge-'))
    const userDataDir = mkdtempSync(join(tmpdir(), 'autumnmark-split-edge-userdata-'))
    const files = ['f1.md', 'f2.md', 'f3.md', 'f4.md', 'f5.md'].map((name, idx) => {
      const full = join(tempDir, name)
      writeFileSync(full, `# File ${idx + 1}\n`, 'utf8')
      return full
    })

    let app: ElectronApplication | undefined
    try {
      const launched = await launchElectron(files, {
        userDataDir,
        windowLayout: { showTabBar: true },
        preferences: { autoSave: false, language: 'en' }
      })
      app = launched.app
      const { page } = launched

      await waitForTabCount(page, 5)
      const initial = await getPaneSnapshot(page)
      const rootPaneId = initial.panes[0]!.id
      const f1 = initial.tabs.find((t) => t.filename === 'f1.md')!
      const f2 = initial.tabs.find((t) => t.filename === 'f2.md')!
      const f3 = initial.tabs.find((t) => t.filename === 'f3.md')!
      const f4 = initial.tabs.find((t) => t.filename === 'f4.md')!
      const f5 = initial.tabs.find((t) => t.filename === 'f5.md')!

      // Split f2 into right pane so left has [f1, f3, f4, f5] and right has [f2].
      await callEditorStore(page, 'SPLIT_PANE_WITH_TAB', { tabId: f2.id, targetPaneId: rootPaneId, side: 'right' })
      await waitForPaneCount(page, 2)
      const twoPane = await getPaneSnapshot(page)
      const rightPaneId = twoPane.panes.find((p) => p.tabIds.includes(f2.id))!.id

      // 1. SELECT_TAB_AFTER_PAINT(f3, left) immediately followed by FOCUS_PANE(right) must NOT steal activePaneId.
      await page.evaluate(
        ({ leftId, rightId, tabId }) => {
          const root = document.querySelector('#app') as
            | (Element & { __vue_app__?: { config?: { globalProperties?: Record<string, unknown> } } })
            | null
          const pinia = root?.__vue_app__?.config?.globalProperties?.$pinia as
            | { _s?: Map<string, Record<string, (...a: unknown[]) => unknown>> }
            | undefined
          const store = pinia?._s?.get('editor')
          if (!store) throw new Error('Missing editor store')
          store.SELECT_TAB_AFTER_PAINT(tabId, undefined, leftId)
          store.FOCUS_PANE(rightId)
        },
        { leftId: rootPaneId, rightId: rightPaneId, tabId: f3.id }
      )
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))))
      const afterRace = await getPaneSnapshot(page)
      expect(afterRace.activePaneId).toBe(rightPaneId)

      // 2. Sidebar EXCHANGE_TABS_BY_ID on inactive left pane must NOT change activePaneId.
      await callEditorStore(page, 'EXCHANGE_TABS_BY_ID', { fromId: f1.id, toId: f4.id })
      const afterSidebarDrag = await getPaneSnapshot(page)
      expect(afterSidebarDrag.activePaneId).toBe(rightPaneId)

      // 3. Consecutive 5-column horizontal split keeps every pane >= 240px and scrollable-tabs visible.
      await callEditorStore(page, 'SPLIT_PANE_WITH_TAB', { tabId: f3.id, targetPaneId: rightPaneId, side: 'right' })
      const p3 = (await getPaneSnapshot(page)).panes.find((p) => p.tabIds.includes(f3.id))!.id
      await callEditorStore(page, 'SPLIT_PANE_WITH_TAB', { tabId: f4.id, targetPaneId: p3, side: 'right' })
      const p4 = (await getPaneSnapshot(page)).panes.find((p) => p.tabIds.includes(f4.id))!.id
      await callEditorStore(page, 'SPLIT_PANE_WITH_TAB', { tabId: f5.id, targetPaneId: p4, side: 'right' })
      await waitForPaneCount(page, 5)

      const paneMetrics = await page.evaluate(() =>
        Array.from(document.querySelectorAll<HTMLElement>('.editor-pane-slot')).map((slot) => {
          const rect = slot.getBoundingClientRect()
          const tabs = slot.querySelector<HTMLElement>('.scrollable-tabs')
          return {
            paneId: slot.dataset.paneId,
            width: rect.width,
            tabsWidth: tabs ? tabs.getBoundingClientRect().width : 0
          }
        })
      )
      expect(paneMetrics).toHaveLength(5)
      for (const metric of paneMetrics) {
        expect(metric.width).toBeGreaterThanOrEqual(239)
        expect(metric.tabsWidth).toBeGreaterThan(0)
      }

      // 4. MERGE_ALL_PANES syncs store.tabs order to the merged layout and persists across restart.
      await callEditorStore(page, 'MERGE_ALL_PANES')
      await waitForPaneCount(page, 1)
      const merged = await getPaneSnapshot(page)
      const mergedFilenames = merged.tabs.map((t) => t.filename)
      expect(merged.panes[0]!.tabIds).toEqual(merged.tabs.map((t) => t.id))

      const statePath = join(userDataDir, 'state', 'application-state.json')
      await expect.poll(() => {
        if (!existsSync(statePath)) return ''
        try {
          const parsed = JSON.parse(readFileSync(statePath, 'utf8'))
          const win = parsed?.session?.windows?.[0]
          if (win?.layout?.editorPanes) return 'still-split'
          return (win?.documents ?? []).map((doc: { title: string }) => doc.title).join(',')
        } catch {
          return ''
        }
      }, { timeout: 10000 }).toBe(mergedFilenames.join(','))

      await app.close()
      app = undefined

      const relaunched = await launchElectron([], {
        userDataDir,
        preferences: { autoSave: false, language: 'en' }
      })
      app = relaunched.app
      await waitForTabCount(relaunched.page, 5)
      const restored = await getPaneSnapshot(relaunched.page)
      expect(restored.tabs.map((t) => t.filename)).toEqual(mergedFilenames)
    } finally {
      if (app) await app.close()
      rmSync(tempDir, { recursive: true, force: true })
      rmSync(userDataDir, { recursive: true, force: true })
    }
  })

  test('correlates interleaved background untitled creation and split-pane creation independently', async() => {
    const tempDir = mkdtempSync(join(tmpdir(), 'autumnmark-split-interleave-'))
    const fileA = join(tempDir, 'a.md')
    writeFileSync(fileA, '# Doc A\n', 'utf8')

    let app: ElectronApplication | undefined
    try {
      const launched = await launchElectron([fileA], {
        windowLayout: { showTabBar: true },
        preferences: { autoSave: false, language: 'en' }
      })
      app = launched.app
      const { page } = launched

      await waitForTabCount(page, 1)
      await waitForPaneCount(page, 1)
      const initial = await getPaneSnapshot(page)
      const rootPaneId = initial.panes[0]!.id
      const tabA = initial.tabs[0]!

      // Fire background untitled creation and split-right new-tab creation in the exact same tick.
      await page.evaluate((paneId) => {
        const root = document.querySelector('#app') as
          | (Element & { __vue_app__?: { config?: { globalProperties?: Record<string, unknown> } } })
          | null
        const pinia = root?.__vue_app__?.config?.globalProperties?.$pinia as
          | { _s?: Map<string, Record<string, (...a: unknown[]) => unknown>> }
          | undefined
        const store = pinia?._s?.get('editor')
        if (!store) throw new Error('Missing editor store')
        store.NEW_UNTITLED_TAB({ markdown: 'Background', selected: false })
        store.SPLIT_PANE_NEW_TAB({ targetPaneId: paneId, side: 'right' })
      }, rootPaneId)

      await waitForTabCount(page, 3)
      await waitForPaneCount(page, 2)

      const details = await page.evaluate(() => {
        const root = document.querySelector('#app') as
          | (Element & { __vue_app__?: { config?: { globalProperties?: Record<string, unknown> } } })
          | null
        const pinia = root?.__vue_app__?.config?.globalProperties?.$pinia as
          | { _s?: Map<string, Record<string, unknown>> }
          | undefined
        const store = pinia?._s?.get('editor') as {
          activePaneId: string
          paneLeaves: Array<{ id: string; tabIds: string[]; activeTabId: string | null }>
          tabs: Array<{ id: string; filename: string; markdown: string }>
        }
        return {
          activePaneId: store.activePaneId,
          panes: store.paneLeaves.map((leaf) => ({
            id: leaf.id,
            activeTabId: leaf.activeTabId,
            tabs: leaf.tabIds.map((id) => {
              const tab = store.tabs.find((item) => item.id === id)
              return { id, filename: tab?.filename ?? '', markdown: tab?.markdown ?? '' }
            })
          }))
        }
      })

      expect(details.panes).toHaveLength(2)
      const leftPane = details.panes.find((p) => p.id === rootPaneId)!
      const rightPane = details.panes.find((p) => p.id !== rootPaneId)!
      expect(leftPane.tabs.map((t) => t.id)).toContain(tabA.id)
      expect(leftPane.tabs.some((t) => t.markdown === 'Background')).toBe(true)
      expect(leftPane.tabs).toHaveLength(2)

      expect(rightPane.tabs).toHaveLength(1)
      expect(rightPane.tabs[0]!.markdown).toBe('')
      expect(details.activePaneId).toBe(rightPane.id)
      expect(rightPane.activeTabId).toBe(rightPane.tabs[0]!.id)
    } finally {
      if (app) await app.close()
      rmSync(tempDir, { recursive: true, force: true })
    }
  })
})
