import { expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from 'playwright'
import * as fs from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  selectEditorTheme,
  launchWithMarkdown,
  waitForMenuReady,
  sendIpcToRenderer
} from './helpers'

// Item 231 — PDF export to a real file via the Electron menu (smoke).
//
// The full path is: File › Export › Export PDF →
//   main `exportFile()` sends `mt::show-export-dialog` →
//   renderer export-settings dialog → confirm →
//   renderer renders styled HTML into the hidden print webview and sends
//   `mt::response-export` (store/editor.ts EXPORT) →
//   main `handleResponseForExport` → showSaveDialog → webContents.printToPDF →
//   writeFile → `mt::export-success`.
//
// The native save dialog is the only non-headless seam: we stub
// `electron.dialog.showSaveDialog` in the MAIN process to return a temp path,
// then drive the REAL renderer export pipeline. We assert a non-empty file
// beginning with the `%PDF-` magic bytes is written and that `mt::export-success`
// fires back to the renderer. Pixel/layout fidelity stays a manual check.

const PDF_DOC =
  '# Export Smoke\n\n' +
  'First paragraph with **bold** and *italic* text.\n\n' +
  'Second paragraph for a multi-block document.\n\n' +
  '- list item one\n- list item two\n'

// Install a main-process stub for `dialog.showSaveDialog` that returns the
// supplied path (no native picker). Returns nothing; the renderer success
// listener and on-disk polling confirm the rest.
const stubSaveDialog = async(app: ElectronApplication, targetPath: string): Promise<void> => {
  await app.evaluate(async({ dialog }, savePath) => {
    const g = global as unknown as {
      __mt_orig_showSaveDialog__?: typeof dialog.showSaveDialog
    }
    if (!g.__mt_orig_showSaveDialog__) {
      g.__mt_orig_showSaveDialog__ = dialog.showSaveDialog.bind(dialog)
    }
    // Override with a resolved temp path so handleResponseForExport proceeds
    // straight to printToPDF + writeFile.
    ;(dialog as unknown as { showSaveDialog: unknown }).showSaveDialog = async() => ({
      canceled: false,
      filePath: savePath
    })
  }, targetPath)
}

const restoreSaveDialog = async(app: ElectronApplication): Promise<void> => {
  await app.evaluate(({ dialog }) => {
    const g = global as unknown as {
      __mt_orig_showSaveDialog__?: typeof dialog.showSaveDialog
    }
    if (g.__mt_orig_showSaveDialog__) {
      ;(dialog as unknown as { showSaveDialog: unknown }).showSaveDialog =
        g.__mt_orig_showSaveDialog__
    }
  })
}

// Attach a renderer-side listener on `mt::export-success` recording the payload
// into a window global the spec can read back. Mirrors the app's own
// LISTEN_FOR_EXPORT_SUCCESS handler but is observable from the test.
const installExportSuccessProbe = async(page: Page): Promise<void> => {
  await page.evaluate(() => {
    const w = window as unknown as {
      __mt_export_success__?: Array<{ type?: string; filePath?: string }>
      __mt_export_probe_installed__?: boolean
    }
    if (w.__mt_export_probe_installed__) return
    w.__mt_export_probe_installed__ = true
    const sink: Array<{ type?: string; filePath?: string }> = []
    w.__mt_export_success__ = sink
    window.electron.ipcRenderer.on('mt::export-success', (_e: unknown, payload: unknown) => {
      sink.push((payload ?? {}) as { type?: string; filePath?: string })
    })
  })
}

const getExportSuccesses = async(
  page: Page
): Promise<Array<{ type?: string; filePath?: string }>> => {
  return await page.evaluate(() => {
    const w = window as unknown as { __mt_export_success__?: Array<{ type?: string; filePath?: string }> }
    return (w.__mt_export_success__ ?? []).slice()
  })
}

const clearExportSuccesses = async(page: Page): Promise<void> => {
  await page.evaluate(() => {
    const w = window as unknown as { __mt_export_success__?: Array<unknown> }
    if (w.__mt_export_success__) w.__mt_export_success__.length = 0
  })
}

// Drive the real renderer export dialog: send the same IPC the menu item sends
// (`mt::show-export-dialog`), wait for the export-settings dialog to render,
// then click its primary "Export" button. That runs the renderer pipeline that
// renders the print webview and emits `mt::response-export` to main.
const triggerPdfExportViaDialog = async(app: ElectronApplication, page: Page): Promise<void> => {
  await sendIpcToRenderer(app, 'mt::show-export-dialog', 'pdf')
  const confirm = page.locator('.print-settings-dialog .button-primary')
  await confirm.waitFor({ state: 'visible', timeout: 10000 })
  await confirm.click()
}

const pollForPdfFile = async(filePath: string, timeoutMs = 20000): Promise<Buffer> => {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath)
      if (data.length > 0) return data
    }
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error(`PDF file was not written within ${timeoutMs}ms: ${filePath}`)
}

test.describe('PDF export to a real file (item 231)', () => {
  let app: ElectronApplication
  let page: Page

  test.beforeAll(async() => {
    const launched = await launchWithMarkdown(PDF_DOC)
    app = launched.app
    page = launched.page
    await waitForMenuReady(app)
    await installExportSuccessProbe(page)
  })

  test.afterAll(async() => {
    if (app) {
      await restoreSaveDialog(app)
      await app.close()
    }
  })

  test('writes a non-empty file beginning with the %PDF- magic bytes', async() => {
    const out = '/tmp/marktext-e2e-export-' + Date.now() + '-a.pdf'
    if (fs.existsSync(out)) fs.rmSync(out)
    await clearExportSuccesses(page)
    await stubSaveDialog(app, out)

    await triggerPdfExportViaDialog(app, page)

    const data = await pollForPdfFile(out)
    expect(data.length).toBeGreaterThan(0)
    expect(data.subarray(0, 5).toString('latin1')).toBe('%PDF-')

    fs.rmSync(out, { force: true })
  })

  test('fires mt::export-success with type "pdf" and the written file path', async() => {
    const out = '/tmp/marktext-e2e-export-' + Date.now() + '-b.pdf'
    if (fs.existsSync(out)) fs.rmSync(out)
    await clearExportSuccesses(page)
    await stubSaveDialog(app, out)

    await triggerPdfExportViaDialog(app, page)

    await pollForPdfFile(out)

    await expect
      .poll(async() => (await getExportSuccesses(page)).length, { timeout: 10000 })
      .toBeGreaterThan(0)

    const successes = await getExportSuccesses(page)
    const match = successes.find((s) => s.filePath === out)
    expect(match, 'export-success payload should reference the written path').toBeTruthy()
    expect(match?.type).toBe('pdf')

    fs.rmSync(out, { force: true })
  })

  test('canceling the save dialog writes no file and fires no export-success', async() => {
    const out = '/tmp/marktext-e2e-export-' + Date.now() + '-c.pdf'
    if (fs.existsSync(out)) fs.rmSync(out)
    await clearExportSuccesses(page)
    // Stub the save dialog to report cancellation — main must skip printToPDF.
    await app.evaluate(({ dialog }) => {
      ;(dialog as unknown as { showSaveDialog: unknown }).showSaveDialog = async() => ({
        canceled: true,
        filePath: undefined
      })
    })

    await triggerPdfExportViaDialog(app, page)

    // Give main a generous window to (not) write the file.
    await page.waitForTimeout(2000)

    expect(fs.existsSync(out)).toBe(false)
    const successes = await getExportSuccesses(page)
    expect(successes.find((s) => s.filePath === out)).toBeFalsy()
  })

  test('the renderer EXPORT path round-trips a second export to a fresh path', async() => {
    // Re-export to a different path to prove the print service is re-armed and
    // the wiring is not single-shot.
    const out = '/tmp/marktext-e2e-export-' + Date.now() + '-d.pdf'
    if (fs.existsSync(out)) fs.rmSync(out)
    await clearExportSuccesses(page)
    await stubSaveDialog(app, out)

    await triggerPdfExportViaDialog(app, page)

    const data = await pollForPdfFile(out)
    expect(data.subarray(0, 5).toString('latin1')).toBe('%PDF-')

    await expect
      .poll(async() => (await getExportSuccesses(page)).some((s) => s.filePath === out), {
        timeout: 10000
      })
      .toBe(true)

    fs.rmSync(out, { force: true })
  })
})

for (const { size, landscape, width, height } of [
  { size: 'Custom', landscape: false, width: 148, height: 197 },
  { size: 'Custom', landscape: true, width: 197, height: 148 },
  { size: 'A4', landscape: false, width: 210, height: 297 }
]) {
  test(`PDF page size ${size} exports ${width} × ${height} mm`, async() => {
    const { app, page } = await launchWithMarkdown(PDF_DOC, { preferences: { language: 'en' } })
    try {
      await waitForMenuReady(app)
      const out = test.info().outputPath('page-size.pdf')
      await stubSaveDialog(app, out)
      await sendIpcToRenderer(app, 'mt::show-export-dialog', 'pdf')
      const dialog = page.locator('.print-settings-dialog')
      const settings = dialog.locator('#pane-page')
      await settings.locator('.page-size-select .el-select__wrapper').click()
      await page.getByRole('option', { name: size }).click()
      if (size === 'Custom') {
        const dimensions = settings.locator('.row').filter({ hasText: 'Width/Height in mm' }).getByRole('spinbutton')
        await dimensions.first().fill('148')
        await dimensions.last().fill('197')
        await dimensions.last().blur()
      }
      if (landscape) {
        await settings.locator('.el-switch__core').click()
      }
      await dialog.locator('.button-primary').click()
      const notice = page.locator('.mt-notification').filter({ hasText: /Exported successfully|Export failure/ })
      await expect(notice).toContainText('Exported successfully', { timeout: 10000 })

      const pdf = fs.readFileSync(out, 'latin1')
      const box = pdf.match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/)
      expect(box).not.toBeNull()
      // Chromium rounds the page bounds to within one PDF point (1/72 inch).
      expect(Math.abs(Number(box?.[1]) - width * 72 / 25.4)).toBeLessThan(1)
      expect(Math.abs(Number(box?.[2]) - height * 72 / 25.4)).toBeLessThan(1)
    } finally {
      await app.close()
    }
  })
}

test('the default PDF uses the current editor theme after switching themes', async() => {
  const markdown = [
    '# Themed document', '## Section', 'Body text with **emphasis** and `inline code`.', '> A quotation.',
    '| Header |\n| --- |\n| Value |', '```ts\nconst value: number = 1\n```'
  ].join('\n\n')
  const localTheme = {
    version: 1, id: 'local:violet-diary:12345678-1234-4567-8234-123456789012', name: 'PDF local theme',
    base: 'violet-diary', values: { background: '#252030' }, css: '.mu-container .mu-paragraph { color: #eddcef; }'
  }
  const { app, page } = await launchWithMarkdown(markdown, {
    preferences: { language: 'en', theme: 'pine-ink', followSystemTheme: false, localThemes: [localTheme] }
  })
  const directory = fs.mkdtempSync(join(tmpdir(), 'autumnmark-pdf-theme-'))
  try {
    await waitForMenuReady(app)
    await app.evaluate(({ app }) => {
      app.on('browser-window-created', (_event, window) => {
        const contents = window.webContents
        const print = contents.printToPDF.bind(contents)
        contents.printToPDF = async options => {
          const styles = await contents.executeJavaScript(`(() => {
            const get = selector => getComputedStyle(document.querySelector(selector))
            const keyword = document.querySelector('pre .token.keyword')
            return {
              background: get('body').backgroundColor,
              heading: get('h2').backgroundImage,
              paragraph: get('article > p').color,
              code: get('pre').backgroundColor,
              keyword: keyword ? getComputedStyle(keyword).color : null,
              quote: get('blockquote').borderRadius,
              headerCell: get('th').backgroundColor,
              bodyCell: get('td').backgroundColor
            }
          })()`)
          Reflect.set(globalThis, 'pdfThemeStyles', styles)
          return print(options)
        }
      })
    })
    const variants = [
      {
        theme: 'pine-ink', background: 'rgb(250, 247, 239)', paragraph: 'rgb(41, 55, 47)',
        code: 'rgb(27, 53, 47)', keyword: 'rgb(164, 227, 203)', quote: '7px', headerCell: 'rgb(220, 232, 217)'
      },
      {
        theme: 'violet-diary', background: 'rgb(34, 30, 46)', paragraph: 'rgb(229, 219, 234)',
        code: 'rgb(42, 35, 55)', keyword: 'rgb(239, 171, 200)', quote: '12px', headerCell: 'rgb(50, 39, 57)'
      },
      {
        theme: localTheme.id, background: 'rgb(37, 32, 48)', paragraph: 'rgb(237, 220, 239)',
        code: 'rgb(42, 35, 55)', keyword: 'rgb(239, 171, 200)', quote: '12px', headerCell: 'rgb(50, 39, 57)'
      }
    ]
    for (const { theme, ...styles } of variants) {
      await selectEditorTheme(page, theme)
      await expect(page.locator('.editor-component .mu-paragraph').first()).toHaveCSS('color', styles.paragraph)
      const name = theme === localTheme.id ? 'local-theme' : theme
      const out = join(directory, `${name}.pdf`)
      await stubSaveDialog(app, out)
      await triggerPdfExportViaDialog(app, page)
      expect((await pollForPdfFile(out)).subarray(0, 5).toString()).toBe('%PDF-')
      await test.info().attach(`${name}.pdf`, { path: out, contentType: 'application/pdf' })
      expect(await app.evaluate(() => Reflect.get(globalThis, 'pdfThemeStyles'))).toMatchObject({
        ...styles, bodyCell: 'rgba(0, 0, 0, 0)', heading: expect.stringContaining('radial-gradient')
      })
    }
  } finally {
    await app.close()
    fs.rmSync(directory, { recursive: true, force: true })
  }
})
