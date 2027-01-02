// @vitest-environment node
import { spawn } from 'node:child_process'
import { editOfflineFile, readOfflineFile } from '../../../src/skill/offlineFiles'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SkillDocument, SkillWindowRequest, SkillWindowResponse } from '@shared/autumnmarkSkill'
import { applySkillTextEdits, projectSkillMedia, restoreSkillMedia } from '@shared/skillMedia'
import { encodeCompactImage } from 'main_renderer/filesystem/compactImage/codec'

type IpcOnListener = (event: unknown, ...args: unknown[]) => void
type IpcHandleListener = (event: unknown, ...args: unknown[]) => unknown

const ipcOnListeners = new Map<string, IpcOnListener>()
const ipcHandleListeners = new Map<string, IpcHandleListener>()
const appListeners = new Map<string, ((...args: unknown[]) => void)[]>()

vi.mock('electron', () => ({
  BrowserWindow: { fromWebContents: () => ({ id: 1 }) },
  app: {
    whenReady: () => Promise.resolve(),
    getPath: () => tmpdir(),
    on: (event: string, listener: (...args: unknown[]) => void) => {
      const list = appListeners.get(event) ?? []
      list.push(listener)
      appListeners.set(event, list)
    },
    once: (event: string, listener: (...args: unknown[]) => void) => {
      const list = appListeners.get(event) ?? []
      list.push(listener)
      appListeners.set(event, list)
    }
  },
  ipcMain: {
    on: (channel: string, listener: IpcOnListener) => { ipcOnListeners.set(channel, listener) },
    handle: (channel: string, listener: IpcHandleListener) => { ipcHandleListeners.set(channel, listener) }
  }
}))

vi.mock('electron-log', () => ({
  default: { warn: vi.fn() }
}))

import { registerAutumnMarkSkill } from 'main_renderer/ipc/autumnmarkSkill'
import { WindowLifecycle, WindowType } from 'main_renderer/windows/base'

const pngBytes = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64'
)
const pngDataUrl = 'data:image/png;base64,' + pngBytes.toString('base64')
const bridgePath = path.resolve(__dirname, '../../../static/skills/autumnmark/bridge.cjs')
const sha256 = (text: string) => createHash('sha256').update(text, 'utf8').digest('hex')

async function runBridge(
  home: string,
  args: string[],
  input?: Record<string, unknown>
): Promise<{ code: number | null; body: Record<string, unknown> }> {
  const child = spawn(process.execPath, [bridgePath, ...args], {
    env: { ...process.env, MARKTEXT_TEST_SKILL_HOME: home },
    windowsHide: true
  })
  const closed = once(child, 'close')
  let stdout = ''
  let stderr = ''
  child.stdout.setEncoding('utf8').on('data', chunk => { stdout += chunk })
  child.stderr.setEncoding('utf8').on('data', chunk => { stderr += chunk })
  child.stdin.end(input ? JSON.stringify(input) : '')
  const [code] = await closed as [number | null]
  if (!stdout) throw new Error(stderr || 'bridge.cjs produced no output')
  return { code, body: JSON.parse(stdout) as Record<string, unknown> }
}

describe('AutumnMark Skill offline & media bridge commands', () => {
  let home = ''
  let workspace = ''

  it('refuses to replace a version changed while locating the editor', async() => {
    const target = path.join(workspace, 'race.md')
    writeFileSync(target, 'old')
    const { revision } = await readOfflineFile(target)
    const input = { path: target, revision, markdown: 'replacement' }
    await expect(editOfflineFile(input, async file => {
      writeFileSync(file, 'external')
      return undefined
    })).rejects.toThrow('file-changed')
    expect(readFileSync(target, 'utf8')).toBe('external')
  })

  it('accepts at most one concurrent edit based on the same revision', async() => {
    const target = path.join(workspace, 'pair.md')
    writeFileSync(target, 'old')
    const { revision } = await readOfflineFile(target)
    const changes = ['first', 'second'].map(markdown => editOfflineFile({ path: target, revision, markdown }))
    const results = await Promise.allSettled(changes)
    expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1)
    expect(results.filter(result => result.status === 'rejected')).toHaveLength(1)
    expect(['first', 'second']).toContain(readFileSync(target, 'utf8'))
  })

  beforeEach(() => {
    ipcOnListeners.clear()
    ipcHandleListeners.clear()
    appListeners.clear()
    home = mkdtempSync(path.join(tmpdir(), 'autumnmark-skill-offline-home-'))
    workspace = mkdtempSync(path.join(tmpdir(), 'autumnmark-skill-offline-ws-'))
    process.env.MARKTEXT_TEST_SKILL_HOME = home
    ;(globalThis as Record<string, unknown>).__static = path.resolve(__dirname, '../../../static')
  })

  afterEach(() => {
    for (const listener of appListeners.get('will-quit') ?? []) listener()
    delete process.env.MARKTEXT_TEST_SKILL_HOME
    rmSync(home, { recursive: true, force: true })
    rmSync(workspace, { recursive: true, force: true })
  })

  it('keeps the bundled bridge.cjs under the 128 KiB skillInstall cap', () => {
    expect(statSync(bridgePath).size).toBeLessThanOrEqual(128 * 1024)
  })

  it('reads, edits (full & targeted), extracts base64/am3: media, and searches offline without running AutumnMark', async() => {
    const compactUrl = encodeCompactImage(pngBytes, 'image/png')
    const filePath = path.join(workspace, 'report.md')
    const original = [
      '# Architecture Report',
      '',
      `![Base64 Diagram](${pngDataUrl})`,
      '',
      'Summary paragraph mentioning token-alpha.',
      '',
      `<img src="${compactUrl}" width="400">`
    ].join('\n')
    writeFileSync(filePath, original, 'utf8')

    // Read file without running AutumnMark
    const read = await runBridge(home, ['read-file', filePath])
    expect(read.code).toBe(0)
    expect(read.body.status).toBe('ok')
    expect(read.body.truncated).toBe(false)
    expect(read.body.totalLines).toBe(7)
    const markdown = read.body.markdown as string
    const media = read.body.media as { ref: string; kind: string; mime: string; encoding: string }[]
    expect(media).toHaveLength(2)
    expect(media[0]).toMatchObject({ kind: 'image', mime: 'image/png', encoding: 'base64' })
    expect(media[1]).toMatchObject({ kind: 'image', mime: 'image/png', encoding: 'compact' })
    expect(markdown).not.toContain('iVBORw0KGgo')
    expect(markdown).not.toContain(compactUrl)
    expect(markdown).toContain(media[0].ref)
    expect(markdown).toContain(media[1].ref)

    // Paginated read
    const page = await runBridge(home, ['read-file', filePath, '--start-line', '4', '--end-line', '5'])
    expect(page.body).toMatchObject({
      status: 'ok',
      startLine: 4,
      endLine: 5,
      truncated: true,
      markdown: '\nSummary paragraph mentioning token-alpha.'
    })

    // Targeted edit preserves both base64 and am3: payloads verbatim
    const targeted = await runBridge(home, ['edit-file'], {
      path: filePath,
      revision: read.body.revision,
      edits: [{ oldText: 'token-alpha', newText: 'token-beta' }]
    })
    expect(targeted.code).toBe(0)
    expect(targeted.body).toMatchObject({ status: 'ok', changed: true })
    expect(readFileSync(filePath, 'utf8')).toBe(original.replace('token-alpha', 'token-beta'))

    // Stale revision fails cleanly
    const stale = await runBridge(home, ['edit-file'], {
      path: filePath,
      revision: read.body.revision,
      edits: [{ oldText: 'token-beta', newText: 'token-gamma' }]
    })
    expect(stale.code).toBe(1)
    expect(stale.body).toMatchObject({ status: 'error', error: 'file-changed' })

    // Unknown media placeholder fails cleanly without modifying file
    const forged = await runBridge(home, ['edit-file'], {
      path: filePath,
      revision: targeted.body.revision,
      markdown: markdown.replace(media[0].ref, 'autumnmark-media:img-99-00000000')
    })
    expect(forged.code).toBe(1)
    expect(forged.body).toMatchObject({ status: 'error', error: 'unknown-media-reference' })
    expect(readFileSync(filePath, 'utf8')).toBe(original.replace('token-alpha', 'token-beta'))

    // Extract both Base64 and compact am3: images to real PNG files
    const outBase64 = path.join(workspace, 'extracted-base64.png')
    const outCompact = path.join(workspace, 'extracted-compact.png')
    const ext1 = await runBridge(home, ['extract-file-media', filePath, media[0].ref, '--out', outBase64])
    const ext2 = await runBridge(home, ['extract-file-media', filePath, media[1].ref, '--out', outCompact])
    expect(ext1.body).toMatchObject({ status: 'ok', mime: 'image/png', bytes: pngBytes.byteLength, path: outBase64 })
    expect(ext2.body).toMatchObject({ status: 'ok', mime: 'image/png', bytes: pngBytes.byteLength, path: outCompact })
    expect(readFileSync(outBase64).equals(pngBytes)).toBe(true)
    expect(readFileSync(outCompact).equals(pngBytes)).toBe(true)

    // Search ignores Base64 noise and finds clean prose matches
    mkdirSync(path.join(workspace, 'node_modules'), { recursive: true })
    writeFileSync(path.join(workspace, 'node_modules', 'ignored.md'), 'token-beta', 'utf8')
    const noiseSearch = await runBridge(home, ['search-files', workspace, 'iVBORw0KGgo'])
    expect(noiseSearch.body).toMatchObject({ status: 'ok', matches: [], filesSearched: 1 })
    const proseSearch = await runBridge(home, ['search-files', workspace, 'TOKEN-BETA', '--ignore-case'])
    expect(proseSearch.body.status).toBe('ok')
    expect(proseSearch.body.matches).toEqual([
      { path: read.body.path, line: 5, text: 'Summary paragraph mentioning token-beta.' }
    ])
  })

  it('preserves UTF-16LE BOM encoding when editing offline files', async() => {
    const filePath = path.join(workspace, 'utf16.md')
    const original = `# UTF16\r\n![img](${pngDataUrl})\r\nBody\r\n`
    const encoded = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(original, 'utf16le')])
    writeFileSync(filePath, encoded)

    const read = await runBridge(home, ['read-file', filePath])
    expect(read.body.status).toBe('ok')
    const edit = await runBridge(home, ['edit-file'], {
      path: filePath,
      revision: read.body.revision,
      edits: [{ oldText: 'Body', newText: 'Updated Body' }]
    })
    expect(edit.body).toMatchObject({ status: 'ok', changed: true })
    const diskBytes = readFileSync(filePath)
    expect(diskBytes[0]).toBe(0xff)
    expect(diskBytes[1]).toBe(0xfe)
    expect(diskBytes.subarray(2).toString('utf16le')).toBe(original.replace('Body', 'Updated Body'))
  })

  it.each(['c4e3bac3cac0bde72068656c6c6f', 'feff004100', 'fffe410000', 'efbbbf80'])('refuses lossy editing of %s', async hex => {
    const file = path.join(workspace, 'legacy.md')
    const bytes = Buffer.from(hex, 'hex')
    writeFileSync(file, bytes)
    const revision = createHash('sha256').update(bytes).digest('hex')
    const result = await runBridge(home, ['edit-file'], { path: file, revision, markdown: 'replacement' })
    expect(result.body.error).toBe('unsupported-encoding')
    expect(readFileSync(file)).toEqual(bytes)
  })

  it('guards offline edits against open AutumnMark tabs and supports online media extraction + large Base64 docs', async() => {
    const openPath = path.join(workspace, 'open.md')
    // Make raw markdown exceed 1_000_000 chars via embedded Base64 while prose stays tiny.
    const hugeFakeBase64 = 'data:image/png;base64,' + 'A'.repeat(1_050_000)
    const initialContent = `# Open Doc\n\n![Real](${pngDataUrl})\n![Huge](${hugeFakeBase64})\n`
    writeFileSync(openPath, initialContent, 'utf8')

    const tab = { id: 'tab-1', name: 'open.md', path: openPath, editable: true, markdown: initialContent }
    const sender = {
      id: 20,
      mainFrame: 'main',
      isDestroyed: () => false,
      send: (channel: string, requestId: string, request: SkillWindowRequest) => {
        if (channel !== 'mt::autumnmark-skill::request') return
        let response: SkillWindowResponse
        if (request.action === 'documents') {
          const docs: SkillDocument[] = [{
            id: tab.id, name: tab.name, path: tab.path, editable: tab.editable, active: true
          }]
          response = { ok: true, value: docs }
        } else if (request.action === 'read-document') {
          const projection = projectSkillMedia(tab.markdown)
          response = {
            ok: true,
            value: { markdown: projection.markdown, revision: sha256(tab.markdown), media: projection.media }
          }
        } else if (request.action === 'extract-document-media') {
          const projection = projectSkillMedia(tab.markdown)
          const span = projection.spans.find(item => item.ref === request.ref)
          response = span
            ? { ok: true, value: { ref: span.ref, kind: span.kind, mime: span.mime, source: tab.markdown.slice(span.start, span.end) } }
            : { ok: false, error: 'media-not-found' }
        } else if (request.action === 'edit-document') {
          if (sha256(tab.markdown) !== request.revision) {
            response = { ok: false, error: 'document-changed' }
          } else {
            const projection = projectSkillMedia(tab.markdown)
            const nextProjected = request.markdown !== undefined
              ? request.markdown
              : applySkillTextEdits(projection.markdown, request.edits ?? [])
            tab.markdown = restoreSkillMedia(nextProjected, tab.markdown, projection)
            response = { ok: true, value: { changed: true } }
          }
        } else {
          response = { ok: false, error: 'invalid-request' }
        }
        const listener = ipcOnListeners.get('mt::autumnmark-skill::response')
        queueMicrotask(() => listener?.({ sender, senderFrame: 'main' }, requestId, response))
      }
    }

    const fakeWin = {
      type: WindowType.EDITOR,
      lifecycle: WindowLifecycle.READY,
      browserWindow: { isDestroyed: () => false, webContents: sender }
    }
    const accessor = {
      windowManager: {
        get: () => fakeWin,
        getActiveEditorId: () => 1,
        getWindowsByType: (type: string) => type === WindowType.EDITOR ? [
          { id: 1, win: fakeWin },
          { id: 2, win: { ...fakeWin, lifecycle: WindowLifecycle.LOADING } }
        ] : []
      }
    }
    const appliedTheme = {
      read: () => ({ id: 'light', name: 'Light', base: 'light', scope: 'active' as const, css: '', revision: sha256('') }),
      edit: () => ({ changed: false })
    }
    registerAutumnMarkSkill(accessor as never, appliedTheme)
    await ipcHandleListeners.get('mt::autumnmark-skill::status')?.({ sender, senderFrame: 'main' })

    const partial = await runBridge(home, ['targets'])
    expect(partial.body.incomplete).toBe(true)
    expect((await runBridge(home, ['read-document'])).body.status).toBe('confirmation-required')
    const other = path.join(workspace, 'unknown.md')
    writeFileSync(other, 'old')
    expect((await runBridge(home, ['read-file', other])).body.markdown).toBe('old')
    const denied = await runBridge(home, ['edit-file'], { path: other, revision: sha256('old'), markdown: 'new' })
    expect(denied.body.error).toBe('window-not-ready')
    expect(readFileSync(other, 'utf8')).toBe('old')

    // Offline read reports openInAutumnMark hint; offline edit refuses without force.
    const offlineRead = await runBridge(home, ['read-file', openPath])
    expect(offlineRead.body.openInAutumnMark).toMatchObject({ editable: true })
    const blockedEdit = await runBridge(home, ['edit-file'], {
      path: openPath,
      revision: offlineRead.body.revision,
      edits: [{ oldText: '# Open Doc', newText: '# Clobbered' }]
    })
    expect(blockedEdit.code).toBe(1)
    expect(blockedEdit.body).toMatchObject({ status: 'error', error: 'document-open-in-autumnmark' })

    // Online read succeeds despite >1MB raw Base64, extracts real PNG, and edits via targeted edits.
    const onlineRead = await runBridge(home, ['read-document', '--editor'])
    expect(onlineRead.code).toBe(0)
    const onlineMedia = onlineRead.body.media as { ref: string }[]
    expect(onlineMedia).toHaveLength(2)
    expect((onlineRead.body.markdown as string).length).toBeLessThan(200)

    const outOnline = path.join(workspace, 'online-extracted.png')
    const extracted = await runBridge(home, [
      'extract-document-media', '--session', onlineRead.body.session as string, onlineMedia[0].ref, '--out', outOnline
    ])
    expect(extracted.code).toBe(0)
    expect(extracted.body).toMatchObject({ status: 'ok', mime: 'image/png', bytes: pngBytes.byteLength, path: outOnline })
    expect(readFileSync(outOnline).equals(pngBytes)).toBe(true)

    const onlineEdit = await runBridge(home, ['edit-document'], {
      target: onlineRead.body.target,
      confirmed: onlineRead.body.confirmed,
      revision: onlineRead.body.revision,
      session: onlineRead.body.session,
      edits: [{ oldText: '# Open Doc', newText: '# Online Edited' }]
    })
    expect(onlineEdit.code).toBe(0)
    expect(tab.markdown).toBe(initialContent.replace('# Open Doc', '# Online Edited'))
  })
})
