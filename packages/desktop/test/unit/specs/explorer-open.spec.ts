import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import parseArgs from 'main_renderer/cli/parser'
import {
  explorerDestination, explorerFolderAction, ExplorerQueue, explorerStartup, explorerTargets, isExplorerRequest
} from 'main_renderer/app/explorer'

const base = path.resolve('my notes')
const child = path.join(base, 'one')
const target = (name: string) => ({ isDir: false, path: name })

describe('Explorer launch', () => {
  it('isolates existing targets by type and keeps explicit new windows authoritative', () => {
    const file = path.join(base, '文档.txt')
    const normalize = (name: string) => {
      if (name === file) return target(file)
      if (name === child) return { path: name, isDir: true }
      return null
    }
    const args = parseArgs(['--reuse-window', '--read-only', '文档.txt', 'missing.md', 'one'])
    expect(isExplorerRequest(args)).toBe(true)
    expect(explorerTargets(args, base, normalize)).toEqual([{ ...target(file), readOnly: true }])
    const defaults = explorerTargets(parseArgs(['--reuse-window', '文档.txt']), base, normalize)
    expect(defaults).toEqual([target(file)])
    expect(defaults[0]).not.toHaveProperty('readOnly')
    const folders = parseArgs(['--add-folder', 'one', '文档.txt'])
    expect(explorerTargets(folders, base, normalize)).toEqual([{ path: child, isDir: true }])
    expect(isExplorerRequest(parseArgs(['-n', '--add-folder', 'one']))).toBe(false)
    expect(isExplorerRequest(parseArgs(['one']))).toBe(false)
  })

  it('uses existing tabs before projects and active editors, even for a later window', () => {
    const editor = (key: string) => ({ projectRoots: { roots: [{ key }] } })
    const active = editor(base + '-sibling')
    const project = editor(base)
    const existing = editor(child)
    const windows = [active, project, existing]
    const file = path.join(child, 'a.py')
    expect(explorerDestination(windows, active, file, false, win => win === existing)).toBe(existing)
    expect(explorerDestination(windows, active, file, false, () => false)).toBe(project)
    expect(explorerDestination(windows, active, child, true, () => false)).toBe(existing)
    expect(explorerDestination(windows, active, path.resolve('other'), true, () => false)).toBe(active)
    expect(explorerDestination([], undefined, file, false, () => false)).toBeUndefined()
  })

  it('reveals duplicates and children, and preserves the workspace for a parent', () => {
    const roots = [{ key: child, pathname: 'alias' }]
    const reveal = { kind: 'reveal', pathname: 'alias' }
    expect(explorerFolderAction(roots, child)).toEqual(reveal)
    expect(explorerFolderAction(roots, path.join(child, 'nested'))).toEqual(reveal)
    expect(explorerFolderAction(roots, base).kind).toBe('overlap')
    expect(explorerFolderAction(roots, child + '-sibling').kind).toBe('add')
  })

  it('keeps restoration and drains startup before concurrent launches, including after a failure', async() => {
    expect(explorerStartup('restoreAll')).toBe('restoreAll')
    expect(explorerStartup('restoreLastWindow')).toBe('restoreLastWindow')
    expect(explorerStartup('folder')).toBe('blank')
    expect(explorerStartup('openLastFolder')).toBe('blank')
    const report = vi.fn()
    const opened: string[] = []
    let release!: () => void
    const initialized = new Promise<void>(resolve => { release = resolve })
    const queue = new ExplorerQueue(async item => {
      opened.push(item.path)
      await initialized
      if (item.path === 'second') throw new Error('gone')
    }, report)
    queue.enqueue([target('second')])
    expect(opened).toEqual([])
    queue.start([target('first')])
    queue.enqueue([target('third')])
    expect(opened).toEqual(['first'])
    release()
    await vi.waitFor(() => expect(opened).toEqual(['first', 'second', 'third']))
    expect(report).toHaveBeenCalledOnce()
  })
})
