const MAX_NAME_LENGTH = 120
const MAX_MESSAGE_LENGTH = 1000
const MAX_STACK_LENGTH = 4000

export interface SerializedRendererError {
  name: string
  message: string
  stack?: string
}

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

export const extractRendererError = (cause: unknown): SerializedRendererError => {
  if (typeof cause === 'string') {
    const trimmed = cause.trim()
    return {
      name: 'Error',
      message: trimmed ? truncate(trimmed, MAX_MESSAGE_LENGTH) : 'Unknown renderer error'
    }
  }
  if (cause && typeof cause === 'object') {
    const name = readWhitelistedString(cause, 'name', MAX_NAME_LENGTH) ?? 'Error'
    const message = readWhitelistedString(cause, 'message', MAX_MESSAGE_LENGTH) ?? 'Unknown renderer error'
    const stack = readWhitelistedString(cause, 'stack', MAX_STACK_LENGTH)
    return stack ? { name, message, stack } : { name, message }
  }
  return { name: 'Error', message: 'Unknown renderer error' }
}

export const reportRendererError = (cause: unknown, source: string, logOnly = true): void => {
  // Rejections can include arbitrary, non-cloneable objects. Forward only whitelisted strings.
  const { name, message, stack } = extractRendererError(cause)
  if (import.meta.env.DEV) console.error(`[${source}]`, cause)
  window.electron?.ipcRenderer?.send?.('mt::handle-renderer-error', {
    name,
    message: `[${source} window=${window.marktext?.env?.windowId}] ${message}`,
    stack
  }, logOnly)
}
