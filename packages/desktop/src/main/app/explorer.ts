import path from 'node:path'
import { containsPath } from 'common/filesystem/paths'
import { StartupAction } from '@shared/types/preferences'
import type { StartupPath } from '../applicationState/sessionHost'

export const isExplorerRequest = (args: Record<string, unknown>) =>
  !args['--new-window'] && (args['--add-folder'] === true || args['--reuse-window'] === true)

export function explorerTargets(
  args: { _: string[]; [flag: string]: unknown },
  cwd: string,
  normalize: (pathname: string) => StartupPath | null
): StartupPath[] {
  const targets: StartupPath[] = []
  for (const name of args._) {
    if (name.startsWith('--')) continue
    const target = normalize(path.resolve(cwd, name))
    if (!target || !args[target.isDir ? '--add-folder' : '--reuse-window']) continue
    targets.push(args['--read-only'] === true ? { ...target, readOnly: true } : target)
  }
  return targets
}

export function explorerStartup(action: StartupAction): StartupAction {
  return action === StartupAction.RESTORE_ALL || action === StartupAction.RESTORE_LAST_WINDOW
    ? action : StartupAction.BLANK
}

interface Candidate {
  projectRoots: { roots: readonly { key: string }[] }
}

export function explorerDestination<T extends Candidate>(
  editors: T[],
  active: T | undefined,
  canonicalPath: string,
  isDir: boolean,
  hasTab: (editor: T) => boolean
): T | undefined {
  const ordered = active ? [active, ...editors.filter(editor => editor !== active)] : editors
  const exact = isDir
    ? ordered.find(editor => editor.projectRoots.roots.some(root => path.relative(root.key, canonicalPath) === ''))
    : ordered.find(hasTab)
  return exact ?? ordered.find(editor =>
    editor.projectRoots.roots.some(root => containsPath(root.key, canonicalPath))
  ) ?? ordered[0]
}

export function explorerFolderAction(roots: readonly { key: string; pathname: string }[], key: string) {
  const containing = roots.find(root => containsPath(root.key, key))
  if (containing) return { kind: 'reveal', pathname: containing.pathname } as const
  if (roots.some(root => containsPath(key, root.key))) return { kind: 'overlap' } as const
  return { kind: 'add' } as const
}

// A second instance can arrive before the first one has created any windows.
export class ExplorerQueue {
  private pending: StartupPath[] = []
  private running = false
  private ready = false

  constructor(
    private readonly open: (target: StartupPath) => Promise<void>,
    private readonly report: (error: unknown) => void
  ) {}

  enqueue(targets: StartupPath[]): void {
    this.pending.push(...targets)
    void this.drain()
  }

  start(initial: StartupPath[]): void {
    this.pending.unshift(...initial)
    this.ready = true
    void this.drain()
  }

  private async drain(): Promise<void> {
    if (!this.ready || this.running) return
    this.running = true
    try {
      while (this.pending.length) {
        const target = this.pending.shift()
        if (!target) break
        try {
          await this.open(target)
        } catch (error) {
          this.report(error)
        }
      }
    } finally {
      this.running = false
    }
  }
}
