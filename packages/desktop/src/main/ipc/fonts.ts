import { ipcMain } from 'electron'
import log from 'electron-log'

interface FontListShape {
  getFonts?: () => Promise<string[]>
  default?: { getFonts?: () => Promise<string[]> }
}

async function readFonts(): Promise<string[]> {
  const fontList = (await import('font-list')) as FontListShape
  const getFonts = fontList.getFonts || fontList.default?.getFonts
  return getFonts?.() ?? []
}

export function createFontList(read = readFonts) {
  let cached: string[] | undefined
  let expires = 0
  let pending: Promise<string[]> | undefined
  return (refresh = false): Promise<string[]> => {
    if (pending) return pending
    if (!refresh && cached && Date.now() < expires) return Promise.resolve(cached)
    cached = undefined
    pending = read().then(fonts => {
      if (fonts.length) {
        cached = fonts
        expires = Date.now() + 60_000
      }
      return fonts
    }).catch(err => {
      log.error('font-list failed:', err)
      return []
    }).finally(() => { pending = undefined })
    return pending
  }
}

export const registerFontsHandlers = (): void => {
  const list = createFontList()
  ipcMain.handle('mt::fonts::list', (_event, refresh) => list(refresh === true))
}
