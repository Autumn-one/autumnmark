import { expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from 'playwright'
import { mkdtempSync, rmSync, writeFileSync, existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readPdfInfoTitle } from '../helpers/pdfInfo'
import {
  expectNoRendererErrors,
  launchWithMarkdown,
  sendIpcToRenderer,
  waitForMenuReady
} from './helpers'

interface PdfRenderProbe {
  url: string
  csp: string
  titleTagCount: number
  documentTitle: string
}

const installProbes = async(app: ElectronApplication, page: Page): Promise<void> => {
  await page.evaluate(() => {
    const w = window as unknown as {
      __mt_pdf_exports__?: Array<{ type?: string; filePath?: string }>
      __mt_pdf_clearups__?: number
    }
    w.__mt_pdf_exports__ = []
    w.__mt_pdf_clearups__ = 0
    window.electron.ipcRenderer.on('mt::export-success', (_e: unknown, payload: unknown) => {
      w.__mt_pdf_exports__?.push((payload ?? {}) as { type?: string; filePath?: string })
    })
    window.electron.ipcRenderer.on('mt::print-service-clearup', () => {
      w.__mt_pdf_clearups__ = (w.__mt_pdf_clearups__ ?? 0) + 1
    })
  })

  await app.evaluate(({ app }) => {
    const g = globalThis as unknown as { __mt_pdf_probes__?: PdfRenderProbe[] }
    g.__mt_pdf_probes__ = []
    app.on('browser-window-created', (_event, win) => {
      const contents = win.webContents
      const originalPrint = contents.printToPDF.bind(contents)
      contents.printToPDF = async options => {
        const probe = await contents.executeJavaScript(`({
          url: location.href,
          csp: document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute('content') ?? '',
          titleTagCount: document.querySelectorAll('title').length,
          documentTitle: document.title
        })`)
        g.__mt_pdf_probes__?.push(probe as PdfRenderProbe)
        return originalPrint(options)
      }
    })
  })
}

const stubSaveDialog = async(
  app: ElectronApplication,
  result: { canceled: boolean; filePath?: string }
): Promise<void> => {
  await app.evaluate(({ dialog }, next) => {
    ;(dialog as unknown as { showSaveDialog: unknown }).showSaveDialog = async() => next
  }, result)
}

const exportCount = async(page: Page): Promise<number> =>
  page.evaluate(() => ((window as unknown as { __mt_pdf_exports__?: unknown[] }).__mt_pdf_exports__ ?? []).length)

const clearupCount = async(page: Page): Promise<number> =>
  page.evaluate(() => (window as unknown as { __mt_pdf_clearups__?: number }).__mt_pdf_clearups__ ?? 0)

const probeCount = async(app: ElectronApplication): Promise<number> =>
  app.evaluate(() => ((globalThis as unknown as { __mt_pdf_probes__?: PdfRenderProbe[] }).__mt_pdf_probes__ ?? []).length)

const lastProbe = async(app: ElectronApplication): Promise<PdfRenderProbe | undefined> =>
  app.evaluate(() => ((globalThis as unknown as { __mt_pdf_probes__?: PdfRenderProbe[] }).__mt_pdf_probes__ ?? []).at(-1))

const expectPdfTitleHintVisible = async(page: Page, expectedHint: string): Promise<void> => {
  const titleInput = page.locator('.print-settings-dialog #pane-page input[type="text"]').first()
  await titleInput.waitFor({ state: 'visible', timeout: 10000 })
  const describedBy = await titleInput.getAttribute('aria-describedby')
  expect(describedBy).toBeTruthy()

  const layout = await page.evaluate(noteId => {
    const note = noteId ? document.getElementById(noteId) : null
    const container = document.querySelector('.print-settings-dialog .el-tabs__content')
    if (!note || !container) return null
    const noteRect = note.getBoundingClientRect()
    const containerRect = container.getBoundingClientRect()
    const style = getComputedStyle(note)
    return {
      text: note.textContent?.trim() ?? '',
      scrollWidth: note.scrollWidth,
      clientWidth: note.clientWidth,
      scrollHeight: note.scrollHeight,
      clientHeight: note.clientHeight,
      noteLeft: noteRect.left,
      noteRight: noteRect.right,
      noteHeight: noteRect.height,
      containerLeft: containerRect.left,
      containerRight: containerRect.right,
      whiteSpace: style.whiteSpace,
      textOverflow: style.textOverflow,
      overflowX: style.overflowX
    }
  }, describedBy)

  expect(layout).not.toBeNull()
  expect(layout?.text).toBe(expectedHint)
  expect(layout?.noteHeight).toBeGreaterThan(0)
  expect(layout?.scrollWidth).toBeLessThanOrEqual((layout?.clientWidth ?? 0) + 1)
  expect(layout?.scrollHeight).toBeLessThanOrEqual((layout?.clientHeight ?? 0) + 1)
  expect(layout?.noteLeft).toBeGreaterThanOrEqual((layout?.containerLeft ?? 0) - 1)
  expect(layout?.noteRight).toBeLessThanOrEqual((layout?.containerRight ?? 0) + 1)
  expect(layout?.whiteSpace).not.toBe('nowrap')
  expect(layout?.textOverflow).not.toBe('ellipsis')
}

const triggerPdfExport = async(
  app: ElectronApplication,
  page: Page,
  customTitle?: string
): Promise<void> => {
  await sendIpcToRenderer(app, 'mt::show-export-dialog', 'pdf')
  const dialog = page.locator('.print-settings-dialog')
  const titleInput = dialog.locator('#pane-page input[type="text"]').first()
  await titleInput.waitFor({ state: 'visible', timeout: 10000 })
  await expect(titleInput).toHaveValue('')
  await expectPdfTitleHintVisible(page, 'Leave empty to use the exported file name')
  if (customTitle !== undefined) {
    await titleInput.fill(customTitle)
  }
  await dialog.locator('.button-primary').click()
}

const dismissExportNotice = async(page: Page) => {
  // On small desktops the previous export notice covers the next dialog's Export button.
  const notice = page.locator('.mt-notification.mt-confirm').filter({ hasText: 'Exported successfully' })
  await notice.locator('.el-notification__closeBtn').click()
  await expect(notice).toHaveCount(0)
}

const waitForPdfExport = async(page: Page, previousCount: number, expectedFile: string): Promise<Buffer> => {
  await expect.poll(() => exportCount(page), { timeout: 30000 }).toBeGreaterThan(previousCount)
  await dismissExportNotice(page)
  await expect.poll(() => existsSync(expectedFile), { timeout: 10000 }).toBe(true)
  return readFileSync(expectedFile)
}

test('PDF /Title metadata across buffered streaming, non-streaming, snapshot, custom, reset, cancel, and HTML/Print isolation', async() => {
  test.setTimeout(120000)
  const streamingMarkdown = '# Heading Alpha (Bookmark Only)\n\nBody paragraph for streamed PDF export.\n'
  // A non-definition `]:` makes pdfStreamDefinitions return null so renderBufferedPDF uses non-streaming render().
  const nonStreamingMarkdown = '# NonStream Heading Only\n\nLiteral marker]: not a link definition.\n'

  const { app, page } = await launchWithMarkdown(streamingMarkdown, {
    preferences: { language: 'en', autoSave: false, autoGuessEncoding: false }
  })
  const outputDir = mkdtempSync(join(tmpdir(), 'autumnmark-pdf-title-'))
  try {
    await waitForMenuReady(app)
    const streamSource = join(outputDir, 'internal-source-draft.md')
    writeFileSync(streamSource, streamingMarkdown, 'utf8')
    await page.evaluate(file => window.electron.ipcRenderer.send('mt::open-file', file, { preview: false }), streamSource)
    await expect(page.locator('.editor-component h1')).toContainText('Heading Alpha')
    await installProbes(app, page)

    // 1. Buffered streaming path: default title uses exported filename (CJK + parens + & + multi-dot), not source name or H1.
    const defaultOut = join(outputDir, '年度报告 (2026) & v1.2.pdf')
    let count = await exportCount(page)
    await stubSaveDialog(app, { canceled: false, filePath: defaultOut })
    await triggerPdfExport(app, page)
    const defaultPdf = await waitForPdfExport(page, count, defaultOut)
    const streamProbe = await lastProbe(app)
    expect(streamProbe?.url).toMatch(/\/pdf-export\.html$/)
    expect(streamProbe?.csp).toContain("default-src 'self'")
    expect(streamProbe?.titleTagCount).toBe(1)
    expect(readPdfInfoTitle(defaultPdf)).toBe('年度报告 (2026) & v1.2')

    // 2. Explicit custom title overrides exported filename, source name, and H1 (including <> and &).
    const customOut = join(outputDir, 'ignored-output-name.pdf')
    count = await exportCount(page)
    await stubSaveDialog(app, { canceled: false, filePath: customOut })
    await triggerPdfExport(app, page, '自定义标题 (Final) <C & D>')
    const customPdf = await waitForPdfExport(page, count, customOut)
    expect(readPdfInfoTitle(customPdf)).toBe('自定义标题 (Final) <C & D>')

    // 3. Reopening resets PDF title; whitespace-only input falls back to extensionless output name.
    const extensionlessTarget = join(outputDir, 'release.v1.2')
    const extensionlessActual = `${extensionlessTarget}.pdf`
    count = await exportCount(page)
    await stubSaveDialog(app, { canceled: false, filePath: extensionlessTarget })
    await triggerPdfExport(app, page, '   ')
    const whitespacePdf = await waitForPdfExport(page, count, extensionlessActual)
    expect(readPdfInfoTitle(whitespacePdf)).toBe('release.v1.2')

    // 4. Buffered non-streaming path: render() via document.write.
    const nonStreamSource = join(outputDir, 'buffered-nonstream-source.md')
    writeFileSync(nonStreamSource, nonStreamingMarkdown, 'utf8')
    await page.evaluate(file => window.electron.ipcRenderer.send('mt::open-file', file, { preview: false }), nonStreamSource)
    await expect(page.locator('.editor-component h1')).toContainText('NonStream Heading Only')

    const nonStreamOut = join(outputDir, '非流式报告 & (2026).pdf')
    count = await exportCount(page)
    await stubSaveDialog(app, { canceled: false, filePath: nonStreamOut })
    await triggerPdfExport(app, page)
    const nonStreamPdf = await waitForPdfExport(page, count, nonStreamOut)
    const nonStreamProbe = await lastProbe(app)
    expect(nonStreamProbe?.url).toMatch(/\/pdf-export\.html$/)
    expect(nonStreamProbe?.csp).toMatch(/^script-src 'none'/)
    expect(readPdfInfoTitle(nonStreamPdf)).toBe('非流式报告 & (2026)')

    // 5. Normal HTML-snapshot path (renderExportPDF): unsaved tab has no disk buffer so editor renders HTML snapshot.
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, '# Snapshot Heading Only\n\nSnapshot body paragraph.\n')
    await expect(page.locator('.editor-component h1')).toContainText('Snapshot Heading Only')

    const snapshotOut = join(outputDir, '快照导出 (2026).pdf')
    count = await exportCount(page)
    await stubSaveDialog(app, { canceled: false, filePath: snapshotOut })
    await triggerPdfExport(app, page)
    const snapshotPdf = await waitForPdfExport(page, count, snapshotOut)
    const snapshotProbe = await lastProbe(app)
    expect(snapshotProbe?.url).toMatch(/\/document\.html$/)
    expect(readPdfInfoTitle(snapshotPdf)).toBe('快照导出 (2026)')

    const snapshotCustomOut = join(outputDir, 'snapshot-ignored.pdf')
    count = await exportCount(page)
    await stubSaveDialog(app, { canceled: false, filePath: snapshotCustomOut })
    await triggerPdfExport(app, page, 'Snapshot Custom <X & Y>')
    const snapshotCustomPdf = await waitForPdfExport(page, count, snapshotCustomOut)
    expect((await lastProbe(app))?.url).toMatch(/\/document\.html$/)
    expect(readPdfInfoTitle(snapshotCustomPdf)).toBe('Snapshot Custom <X & Y>')

    // 6. Cancel in save dialog completes the main cancel branch without printing or writing even if filePath is populated.
    const canceledOut = join(outputDir, 'should-not-exist.pdf')
    const probesBeforeCancel = await probeCount(app)
    const exportsBeforeCancel = await exportCount(page)
    const clearupsBeforeCancel = await clearupCount(page)
    await stubSaveDialog(app, { canceled: true, filePath: canceledOut })
    await triggerPdfExport(app, page, 'Canceled Title')
    await expect.poll(() => clearupCount(page), { timeout: 10000 }).toBeGreaterThan(clearupsBeforeCancel)
    expect(await probeCount(app)).toBe(probesBeforeCancel)
    expect(await exportCount(page)).toBe(exportsBeforeCancel)
    expect(existsSync(canceledOut)).toBe(false)

    // 7. HTML export keeps its own htmlTitle field (unpolluted by PDF title); PDF remains unaffected by persisted HTML title.
    await sendIpcToRenderer(app, 'mt::show-export-dialog', 'styledHtml')
    const htmlInput = page.locator('.print-settings-dialog #pane-page input[type="text"]').first()
    await htmlInput.waitFor({ state: 'visible', timeout: 10000 })
    await expect(htmlInput).toHaveValue('')
    await htmlInput.fill('HTML Page Title')
    const htmlOut = join(outputDir, 'exported-page.html')
    count = await exportCount(page)
    await stubSaveDialog(app, { canceled: false, filePath: htmlOut })
    await page.locator('.print-settings-dialog .button-primary').click()
    await expect.poll(() => exportCount(page), { timeout: 15000 }).toBeGreaterThan(count)
    await dismissExportNotice(page)
    expect(readFileSync(htmlOut, 'utf8')).toContain('<title>HTML Page Title</title>')

    const afterHtmlOut = join(outputDir, 'post-html-export.pdf')
    count = await exportCount(page)
    await stubSaveDialog(app, { canceled: false, filePath: afterHtmlOut })
    await triggerPdfExport(app, page)
    const afterHtmlPdf = await waitForPdfExport(page, count, afterHtmlOut)
    expect(readPdfInfoTitle(afterHtmlPdf)).toBe('post-html-export')

    // 8. Print dialog does not expose PDF/HTML title inputs.
    await app.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()[0]?.webContents.send('mt::show-export-dialog', 'print')
    })
    await page.locator('.print-settings-dialog .button-primary').waitFor({ state: 'visible', timeout: 10000 })
    await expect(page.locator('.print-settings-dialog #pane-page input[type="text"]')).toHaveCount(0)

    await expectNoRendererErrors(app)
  } finally {
    await app.close()
    rmSync(outputDir, { recursive: true, force: true })
  }
})

test('PDF title hint wraps completely without truncation in long-text locale (ru)', async() => {
  test.setTimeout(60000)
  const { app, page } = await launchWithMarkdown('# Heading\n\nBody.\n', {
    preferences: { language: 'ru', autoSave: false }
  })
  try {
    await waitForMenuReady(app)
    await sendIpcToRenderer(app, 'mt::show-export-dialog', 'pdf')
    await expectPdfTitleHintVisible(page, 'Оставьте пустым, чтобы использовать имя экспортированного файла')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})
