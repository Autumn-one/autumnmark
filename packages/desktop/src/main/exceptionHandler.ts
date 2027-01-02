// Based on electron-unhandled by sindresorhus:
//
// MIT License
// Copyright (c) Sindre Sorhus <sindresorhus@gmail.com> (sindresorhus.com)
// Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
// The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

import { app, clipboard, crashReporter, dialog, ipcMain } from 'electron'
import os from 'os'
import log from 'electron-log'
import { t } from './i18n'
import { APP_NAME } from '@shared/brand'

type ErrorType = 'main' | 'renderer'
type Logger = (s: string) => void

const EXIT_ON_ERROR = !!process.env.MARKTEXT_EXIT_ON_ERROR
const SHOW_ERROR_DIALOG = !process.env.MARKTEXT_ERROR_INTERACTION
const ERROR_MSG_MAIN = (): string => t('error.unexpectedMainProcess')
const ERROR_MSG_RENDERER = (): string => t('error.unexpectedRendererProcess')

let logger: Logger = (s) => console.error(s)

const getOSInformation = (): string => {
  return `${os.type()} ${os.arch()} ${os.release()} (${os.platform()})`
}

const MAX_NAME_LENGTH = 120
const MAX_MESSAGE_LENGTH = 1000
const MAX_STACK_LENGTH = 4000

const truncate = (value: string, limit: number): string =>
  value.length > limit ? `${value.slice(0, limit)}...` : value

const readWhitelistedString = (
  value: object,
  key: 'name' | 'message' | 'stack',
  limit: number
): string | undefined => {
  try {
    const field = Reflect.get(value, key)
    if (typeof field !== 'string') return undefined
    const trimmed = field.trim()
    return trimmed ? truncate(trimmed, limit) : undefined
  } catch {
    return undefined
  }
}

const normalizeError = (cause: unknown): Error => {
  if (typeof cause === 'string') {
    const trimmed = cause.trim()
    const error = new Error(trimmed ? truncate(trimmed, MAX_MESSAGE_LENGTH) : 'Unknown error')
    error.stack = undefined
    return error
  }
  if (cause && typeof cause === 'object') {
    const error = new Error(readWhitelistedString(cause, 'message', MAX_MESSAGE_LENGTH) ?? 'Unknown error')
    error.name = readWhitelistedString(cause, 'name', MAX_NAME_LENGTH) ?? 'Error'
    error.stack = readWhitelistedString(cause, 'stack', MAX_STACK_LENGTH)
    return error
  }
  const error = new Error('Unknown error')
  error.stack = undefined
  return error
}

const exceptionToString = (error: Error, type: ErrorType): string => {
  const { name, message, stack } = error
  const version = typeof MARKTEXT_VERSION_STRING !== 'undefined' && MARKTEXT_VERSION_STRING
    ? MARKTEXT_VERSION_STRING
    : app.getVersion()
  return (
    `Version: ${version}\n` +
    `OS: ${getOSInformation()}\n` +
    `Type: ${type}\n` +
    `Date: ${new Date().toUTCString()}\n` +
    `Name: ${name}\n` +
    `Message: ${message}\n` +
    `Stack: ${stack}\n`
  )
}

const handleError = async(title: string, error: Error, type: ErrorType, logOnly = false): Promise<void> => {
  const { stack } = error

  logger(exceptionToString(error, type))
  if (logOnly) return

  if (EXIT_ON_ERROR) {
    console.log(t('error.terminatedDueToError'))
    process.exit(1)
    // eslint, don't lie to me, the return statement is important!
    return
  } else if (
    !SHOW_ERROR_DIALOG ||
    ((global as unknown as { MARKTEXT_IS_STABLE?: boolean }).MARKTEXT_IS_STABLE &&
      type === 'renderer')
  ) {
    return
  }

  if (app.isReady()) {
    const { response } = await dialog.showMessageBox({
      type: 'error',
      buttons: [
        t('common.ok'),
        t('error.copyError')
      ],
      defaultId: 0,
      noLink: true,
      message: title,
      detail: stack
    })

    switch (response) {
      case 1: {
        await clipboard.writeText(`${title}\n${stack}`)
        break
      }
      // The Report button is disabled because stack-only reports flooded the tracker without reproduction steps (#5356).
    }
  } else {
    dialog.showErrorBox(title, stack ?? '')
    process.exit(1)
  }
}

const setupExceptionHandler = (): void => {
  // macOS reports EIO for revoked terminal descriptors; other platforms
  // commonly report EPIPE for the same closed-output condition.
  const ignoreBrokenOutputPipe = (err: NodeJS.ErrnoException): void => {
    if (err.code !== 'EPIPE' && err.code !== 'EIO') throw err
  }
  process.stdout.on('error', ignoreBrokenOutputPipe)
  process.stderr.on('error', ignoreBrokenOutputPipe)

  process.on('uncaughtException', (error: unknown) => {
    void handleError(ERROR_MSG_MAIN(), normalizeError(error), 'main')
  })

  process.on('unhandledRejection', (reason: unknown) => {
    void handleError(ERROR_MSG_MAIN(), normalizeError(reason), 'main', true)
  })

  app.on('child-process-gone', (_event, details) => {
    if (details.reason === 'clean-exit') return
    logger(`[child-process] gone type=${details.type} reason=${details.reason} exitCode=${details.exitCode}`)
  })

  ipcMain.on('mt::handle-renderer-error', (_e, error: unknown, logOnly?: boolean) => {
    void handleError(ERROR_MSG_RENDERER(), normalizeError(error), 'renderer', logOnly)
  })

  crashReporter.start({
    companyName: APP_NAME,
    productName: APP_NAME,
    submitURL: 'http://0.0.0.0/',
    uploadToServer: false,
    compress: true
  })
}

export const initExceptionLogger = (): void => {
  logger = log.error as unknown as Logger
}

export default setupExceptionHandler
