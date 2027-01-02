import { expect, test } from '@playwright/test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { encodeCompactImage } from '../../src/main/filesystem/compactImage/codec'
import { launchElectron, sendIpcToRenderer } from './helpers'

test('sidebar cold and warm media searches keep IPC bounded through the first rendered results', async() => {
  test.setTimeout(120_000)
  const directory = await mkdtemp(path.join(os.tmpdir(), 'autumnmark-search-ui-'))
  const pathname = path.join(directory, 'note.md')
  await writeFile(pathname, '# benchmark\n')
  const { app, page } = await launchElectron([directory], { preferences: { language: 'en' }, windowLayout: { showSideBar: true } })
  const rows: object[] = []
  try {
    await sendIpcToRenderer(app, 'mt::editor-edit-action', 'findInFolder')
    const input = page.locator('.side-bar-search .search-input')
    await expect(input).toBeVisible()
    for (const kind of ['image/png', 'video/mp4', 'compact']) {
      for (const mib of [2, 12]) {
        const size = mib * 1024 ** 2
        const src = kind === 'compact'
          ? encodeCompactImage(createHash('shake256', { outputLength: size }).update('benchmark').digest(), 'image/png')
          : 'data:' + kind + ';base64,' + 'a'.repeat(size)
        const note = '# needle\n\n![needle](' + src + ') after needle\n'
        if (kind === 'compact') await writeFile(pathname, '\ufeff' + note, 'utf16le')
        else await writeFile(pathname, note)
        for (const phase of ['cold', 'warm']) {
          const before = await app.evaluate(({ app }) => app.getAppMetrics().map(item => ({ type: item.type, cpu: item.cpu.cumulativeCPUUsage })))
          const result = page.evaluate(() => new Promise<{ totalMs: number; firstResultMs: number; firstPaintMs: number; ipcBytes: number; count: number }>((resolve, reject) => {
            const started = performance.now()
            let firstResultMs = 0
            let ipcBytes = 0
            let count = 0
            let searchId = ''
            const offMatch = window.ripgrep.onMatch(raw => {
              const event = raw as { searchId: string; payload?: { matches?: unknown[] } }
              if (!event.payload?.matches) return
              searchId = event.searchId
              if (!firstResultMs) firstResultMs = performance.now() - started
              ipcBytes += new TextEncoder().encode(JSON.stringify(event)).length
              count += event.payload.matches.length
            })
            const offDone = window.ripgrep.onDone(raw => {
              const event = raw as { searchId: string; limited?: boolean }
              if (searchId && event.searchId !== searchId) return
              const totalMs = performance.now() - started
              cleanup()
              if (event.limited) { reject(new Error('Unexpected limited search')); return }
              requestAnimationFrame(() => requestAnimationFrame(() => {
                const painted = document.querySelectorAll('.search-result-item .matches li').length
                if (painted !== count) { reject(new Error('Search results were not rendered')); return }
                resolve({ totalMs, firstResultMs, firstPaintMs: performance.now() - started, ipcBytes, count })
              }))
            })
            const offError = window.ripgrep.onError(raw => { cleanup(); reject(new Error(JSON.stringify(raw))) })
            const cleanup = () => { offMatch(); offDone(); offError() }
          }))
          await input.fill('needle')
          const timing = await result
          const after = await app.evaluate(({ app }) => app.getAppMetrics().map(item => ({ type: item.type, cpu: item.cpu.cumulativeCPUUsage })))
          const cpuMs = (type: string) => 1000 * (after.filter(item => item.type === type).reduce((sum, item) => sum + (item.cpu ?? 0), 0)
            - before.filter(item => item.type === type).reduce((sum, item) => sum + (item.cpu ?? 0), 0))
          expect(timing.count).toBe(3)
          expect(timing.ipcBytes).toBeLessThan(2000)
          rows.push({ kind, mib, phase, ...timing, mainCpuMs: cpuMs('Browser'), rendererCpuMs: cpuMs('Tab') })
        }
      }
    }
    console.log('MEDIA_SEARCH_UI_METRICS ' + JSON.stringify(rows))
  } finally {
    await app.close()
    if (path.dirname(directory) === os.tmpdir() && path.basename(directory).startsWith('autumnmark-search-ui-'))
      await rm(directory, { recursive: true, force: true })
  }
})
