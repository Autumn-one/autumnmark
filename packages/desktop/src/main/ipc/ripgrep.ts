import { spawn, type ChildProcess } from 'child_process'
import { ipcMain, type WebContents } from 'electron'
import { rgPath as bundledRgPath } from '@vscode/ripgrep'
import { runRipgrepTextSearch, searchFilterArgs, type SearchOptions } from './ripgrepTextSearch'

const resolveRgPath = (): string => {
  if (process.env.MARKTEXT_RIPGREP_PATH) return process.env.MARKTEXT_RIPGREP_PATH
  return bundledRgPath.replace(/\bapp\.asar\b/, 'app.asar.unpacked')
}

interface ActiveSearch {
  sender: WebContents
  cancel: () => void
}

const activeSearches = new Map<string, ActiveSearch>()

const sendIfAlive = (
  sender: WebContents | null | undefined,
  channel: string,
  ...args: unknown[]
): void => {
  try {
    if (sender && !sender.isDestroyed()) sender.send(channel, ...args)
  } catch {
    /* sender destroyed mid-send */
  }
}

const observedSenders = new WeakSet<WebContents>()
const cleanupAtSenderDestroy = (sender: WebContents | null | undefined): void => {
  if (!sender || observedSenders.has(sender)) return
  observedSenders.add(sender)
  const handler = (): void => {
    for (const [id, entry] of activeSearches.entries()) {
      if (entry.sender === sender) {
        entry.cancel()
        activeSearches.delete(id)
      }
    }
  }
  sender.once('destroyed', handler)
}

const startTextSearch = (
  sender: WebContents, searchId: string, directories: string[], pattern: string, options: SearchOptions
): void => {
  const controller = new AbortController()
  let completed = false
  let paths = 0
  const cancel = () => {
    controller.abort()
    if (completed) return
    completed = true
    activeSearches.delete(searchId)
    sendIfAlive(sender, 'mt::rg::cancelled', { searchId })
  }
  activeSearches.set(searchId, { sender, cancel })
  void runRipgrepTextSearch(resolveRgPath(), directories, pattern, options, controller.signal, payload => {
    paths++
    sendIfAlive(sender, 'mt::rg::progress', { searchId, num: paths })
    sendIfAlive(sender, 'mt::rg::match', { searchId, payload })
  }).then(status => {
    if (completed) return
    completed = true
    activeSearches.delete(searchId)
    sendIfAlive(sender, 'mt::rg::done', { searchId, ...status })
  }, error => {
    if (completed) return
    completed = true
    activeSearches.delete(searchId)
    sendIfAlive(sender, 'mt::rg::error', { searchId, error: error instanceof Error ? error.message : String(error) })
  })
}

const startFileSearch = (
  sender: WebContents,
  searchId: string,
  directories: string[],
  options: SearchOptions
): void => {
  const rgPath = resolveRgPath()
  const children: ChildProcess[] = []
  let cancelled = false
  let pendingPaths = 0
  let pendingDirs = directories.length
  let finished = false
  const errors: string[] = []

  const finishIfDone = (err?: unknown): void => {
    if (finished) return
    if (err) errors.push(err instanceof Error ? err.message : String(err))
    if (pendingDirs === 0) {
      finished = true
      activeSearches.delete(searchId)
      if (errors.length) {
        sendIfAlive(sender, 'mt::rg::error', {
          searchId,
          error: errors.join('\n')
        })
      } else {
        sendIfAlive(sender, 'mt::rg::done', { searchId })
      }
    }
  }

  const cancel = (): void => {
    cancelled = true
    for (const child of children) {
      try {
        child.kill()
      } catch {
        /* already dead */
      }
    }
    if (!finished) {
      finished = true
      activeSearches.delete(searchId)
      sendIfAlive(sender, 'mt::rg::cancelled', { searchId })
    }
  }
  activeSearches.set(searchId, { sender, cancel })

  finishIfDone()
  for (const directoryPath of directories) {
    const args = ['--files', ...searchFilterArgs(options, directoryPath)]
    args.push('--')
    args.push(directoryPath)

    let child: ChildProcess
    try {
      child = spawn(rgPath, args, { cwd: directoryPath, stdio: ['pipe', 'pipe', 'pipe'] })
    } catch (err) {
      pendingDirs--
      finishIfDone(err)
      continue
    }
    children.push(child)

    let buffer = ''
    let bufferError = ''
    let settled = false
    const settle = (error?: unknown): void => {
      if (settled) return
      settled = true
      pendingDirs--
      finishIfDone(error)
    }
    const publish = (line: string) => {
      const pathname = line.replace(/\r$/, '')
      if (!pathname || cancelled || finished || settled) return
      pendingPaths++
      sendIfAlive(sender, 'mt::rg::progress', { searchId, num: pendingPaths })
      sendIfAlive(sender, 'mt::rg::match', { searchId, payload: pathname })
    }
    child.on('close', (code) => {
      publish(buffer)
      settle(code !== null && code > 1 ? new Error(bufferError || 'Ripgrep exited with code ' + code) : undefined)
    })
    child.on('error', settle)
    child.stderr?.setEncoding('utf8').on('data', (chunk: string) => {
      bufferError += chunk
    })
    child.stdout?.setEncoding('utf8').on('data', (chunk: string) => {
      if (cancelled || finished || settled) return
      const lines = (buffer + chunk).split('\n')
      buffer = lines.pop() ?? ''
      for (const line of lines) publish(line)
    })
  }
}

interface RipgrepRequest {
  searchId: string
  mode: 'files' | 'text'
  directories: string[]
  pattern: string
  options: SearchOptions
}

export const registerRipgrepHandlers = (): void => {
  ipcMain.handle('mt::rg::start', (event, req: RipgrepRequest) => {
    const { searchId, mode, directories, pattern, options } = req
    cleanupAtSenderDestroy(event.sender)
    if (mode === 'files') startFileSearch(event.sender, searchId, directories, options || {})
    else startTextSearch(event.sender, searchId, directories, pattern, options || {})
    return true
  })
  ipcMain.on('mt::rg::cancel', (_event, searchId: string) => {
    const entry = activeSearches.get(searchId)
    if (entry) entry.cancel()
  })
}
