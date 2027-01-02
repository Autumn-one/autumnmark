import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { appOn, crashReporterStart, ipcMainOn, logError } = vi.hoisted(() => ({
  appOn: vi.fn(),
  crashReporterStart: vi.fn(),
  ipcMainOn: vi.fn(),
  logError: vi.fn()
}))

vi.mock('electron', () => ({
  app: { getVersion: vi.fn(() => '0.30.25'), isReady: vi.fn(() => true), on: appOn },
  clipboard: { writeText: vi.fn() },
  crashReporter: { start: crashReporterStart },
  dialog: { showErrorBox: vi.fn(), showMessageBox: vi.fn() },
  ipcMain: { on: ipcMainOn }
}))

vi.mock('electron-log', () => ({
  default: { error: logError }
}))

vi.mock('../../../src/main/i18n', () => ({
  t: (key: string) => key
}))

vi.mock('../../../src/main/utils/createGitHubIssue', () => ({
  createAndOpenGitHubIssueUrl: vi.fn()
}))

import setupExceptionHandler, { initExceptionLogger } from '../../../src/main/exceptionHandler'

type OutputErrorHandler = (error: NodeJS.ErrnoException) => void
type ProcessListener = (...args: unknown[]) => void

describe('main process exception and output error handling', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    initExceptionLogger()
  })

  afterEach(() => vi.restoreAllMocks())

  it('ignores revoked-pipe EIO errors without hiding unrelated output failures', () => {
    let stdoutHandler: OutputErrorHandler | undefined

    vi.spyOn(process.stdout, 'on').mockImplementation(((event: string, listener: OutputErrorHandler) => {
      if (event === 'error') stdoutHandler = listener
      return process.stdout
    }) as typeof process.stdout.on)
    vi.spyOn(process.stderr, 'on').mockImplementation((() => process.stderr) as typeof process.stderr.on)
    vi.spyOn(process, 'on').mockImplementation((() => process) as typeof process.on)

    setupExceptionHandler()
    if (!stdoutHandler) throw new Error('stdout error handler was not registered')
    const handleOutputError = stdoutHandler

    const eio = Object.assign(new Error('write EIO'), { code: 'EIO' })
    const enospc = Object.assign(new Error('write ENOSPC'), { code: 'ENOSPC' })
    expect(() => handleOutputError(eio)).not.toThrow()
    expect(() => handleOutputError(enospc)).toThrow(enospc)
    expect(crashReporterStart).toHaveBeenCalledOnce()
    expect(crashReporterStart).toHaveBeenCalledWith(expect.objectContaining({ uploadToServer: false }))
  })

  it('logs main unhandled rejections once using only whitelisted fields and logs abnormal child exits', () => {
    const processListeners = new Map<string, ProcessListener>()
    vi.spyOn(process.stdout, 'on').mockImplementation((() => process.stdout) as typeof process.stdout.on)
    vi.spyOn(process.stderr, 'on').mockImplementation((() => process.stderr) as typeof process.stderr.on)
    vi.spyOn(process, 'on').mockImplementation(((event: string, listener: ProcessListener) => {
      processListeners.set(event, listener)
      return process
    }) as typeof process.on)

    setupExceptionHandler()

    const unhandledRejection = processListeners.get('unhandledRejection')
    if (!unhandledRejection) throw new Error('unhandledRejection listener was not registered')

    const reason = {
      name: 'RejectionError',
      message: 'main rejection detail',
      secret: 'should-not-appear',
      get stack() { throw new Error('getter failed') }
    }
    unhandledRejection(reason)
    expect(logError).toHaveBeenCalledOnce()
    const logged = String(logError.mock.calls[0][0])
    expect(logged).toContain('Name: RejectionError')
    expect(logged).toContain('Message: main rejection detail')
    expect(logged).not.toContain('should-not-appear')

    const childGoneCall = appOn.mock.calls.find(([event]) => event === 'child-process-gone')
    if (!childGoneCall) throw new Error('child-process-gone listener was not registered')
    const onChildGone = childGoneCall[1] as (event: unknown, details: { type: string; reason: string; exitCode: number }) => void

    logError.mockClear()
    onChildGone({}, { type: 'Utility', reason: 'clean-exit', exitCode: 0 })
    expect(logError).not.toHaveBeenCalled()

    onChildGone({}, { type: 'GPU', reason: 'crashed', exitCode: 139 })
    expect(logError).toHaveBeenCalledExactlyOnceWith('[child-process] gone type=GPU reason=crashed exitCode=139')
  })
})
