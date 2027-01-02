import log from 'electron-log/renderer'
import muyaLogger from '@muyajs/core/utils/logger'
import { listenForGlass } from './util/glass'
import RendererPaths from './node/paths'
import { reportRendererError } from './util/rendererError'
import type { UserPreferences } from '@shared/types/preferences'

export { extractRendererError, reportRendererError } from './util/rendererError'

const configureLogger = (): void => {
  const isDev = window.electron?.process?.env?.NODE_ENV === 'development'
  log.transports.console.level = isDev ? 'info' : false
  muyaLogger.level(isDev ? 'log' : 'warn')
  muyaLogger.setSink((level, ...args) => {
    if (level === 'warn' || level === 'error') {
      log[level]('[muya]', ...args)
    }
  })
}

interface UrlArgs {
  type: string | null
  debug: boolean
  userDataPath: string | null
  windowId: number
  micaTitleBar: boolean
  titleBarStyle: UserPreferences['titleBarStyle']
  initialState: {
    codeFontFamily: string | null
    codeFontSize: string | null
    hideScrollbar: boolean
    theme: string | null
  }
}

const parseUrlArgs = (): UrlArgs => {
  const params = new URLSearchParams(window.location.search)
  const codeFontFamily = params.get('cff')
  const codeFontSize = params.get('cfs')
  const debug = params.get('debug') === '1'
  const hideScrollbar = params.get('hsb') === '1'
  const theme = params.get('theme')
  const titleBarStyle = params.get('tbs') === 'native' ? 'native' : 'custom'
  const userDataPath = params.get('udp')
  const windowId = Number(params.get('wid'))
  const type = params.get('type')

  if (Number.isNaN(windowId)) {
    throw new Error('Error while parsing URL arguments: windowId!')
  }

  return {
    type,
    debug,
    userDataPath,
    windowId,
    micaTitleBar: params.get('micaTitleBar') === '1',
    titleBarStyle,
    initialState: {
      codeFontFamily,
      codeFontSize,
      hideScrollbar,
      theme
    }
  }
}

const bootstrapRenderer = (): void => {
  window.addEventListener('error', event => reportRendererError(event.error ?? event.message, 'error', !event.error))
  window.addEventListener('unhandledrejection', event => reportRendererError(event.reason, 'unhandledrejection'))

  const { debug, initialState, userDataPath, windowId, type, micaTitleBar, titleBarStyle } = parseUrlArgs()
  // RendererPaths throws when userDataPath is missing; preserve that runtime check.
  const paths = new RendererPaths(userDataPath as string)
  const marktext = {
    initialState,
    env: {
      debug,
      paths,
      windowId,
      type,
      micaTitleBar,
      titleBarStyle
    },
    paths
  }
  // `global` is not available in a sandboxed renderer — attach to window.
  // RendererPaths has no string index signature, so widen through `unknown`.
  window.marktext = marktext as unknown as Window['marktext']

  listenForGlass()
  configureLogger()
}

export default bootstrapRenderer
