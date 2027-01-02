import { app, session, type OnBeforeRequestListenerDetails } from 'electron'

export type ViewerRequestCheck = (details: OnBeforeRequestListenerDetails) => boolean

const VIEWER_SCHEMES = ['am-pdf:', 'am-photo:'] as const
const VIEWER_URL_FILTERS = VIEWER_SCHEMES.map(scheme => `${scheme}//*/*`)

const guards = new Map<string, ViewerRequestCheck>()
let installed = false

export function shouldCancelViewerRequest(
  registry: ReadonlyMap<string, ViewerRequestCheck>,
  details: Pick<OnBeforeRequestListenerDetails, 'url' | 'webContentsId' | 'resourceType'>
): boolean {
  for (const [scheme, allow] of registry) {
    if (details.url.startsWith(scheme)) {
      return !allow(details as OnBeforeRequestListenerDetails)
    }
  }
  return true
}

/**
 * Electron keeps only the most recent webRequest.onBeforeRequest listener on a
 * session, so all internal viewer schemes share a single dispatcher here.
 */
export function registerViewerRequestGuard(scheme: typeof VIEWER_SCHEMES[number], allow: ViewerRequestCheck): void {
  guards.set(scheme, allow)
  if (installed) return
  installed = true
  void app.whenReady().then(() => {
    session.defaultSession.webRequest.onBeforeRequest({ urls: VIEWER_URL_FILTERS }, (details, respond) => {
      respond({ cancel: shouldCancelViewerRequest(guards, details) })
    })
  })
}
