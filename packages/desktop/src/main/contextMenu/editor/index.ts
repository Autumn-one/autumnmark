import { Menu, MenuItem, type BrowserWindow, type MenuItemConstructorOptions } from 'electron'
import {
  getCUT,
  getCOPY,
  getPASTE,
  getCopyAlternateNewlines,
  getCopyAsRich,
  getCopyAsHtml,
  getCopyForAi,
  getPasteAsPlainText,
  getLookUp,
  SEPARATOR,
  getInsertBefore,
  getInsertAfter
} from './menuItems'
import spellcheckMenuBuilder from './spellcheck'
import { t } from '../../i18n'
import { isOsx } from '../../config'

interface ContextMenuParams {
  isEditable: boolean
  hasImageContents?: boolean
  selectionText: string
  inputFieldType?: string
  editFlags: {
    canCut: boolean
    canCopy: boolean
    canPaste: boolean
    canEditRichly: boolean
  }
  misspelledWord?: string
  dictionarySuggestions?: string[]
  x: number
  y: number
}

const getContextItems = (
  copyParagraphNewlines: 'double' | 'single' = 'double'
): MenuItemConstructorOptions[] => [
  getInsertBefore(),
  getInsertAfter(),
  SEPARATOR,
  getCUT(),
  getCOPY(),
  getPASTE(),
  SEPARATOR,
  getCopyAlternateNewlines(copyParagraphNewlines),
  getCopyAsRich(),
  getCopyAsHtml(),
  getCopyForAi(),
  getPasteAsPlainText()
]

const isInsideEditor = (params: ContextMenuParams): boolean => {
  const { isEditable, editFlags, inputFieldType } = params
  // WORKAROUND for Electron#32102: `params.spellcheckEnabled` is always false. Try to detect the editor container via other information.
  return isEditable && !inputFieldType && !!editFlags.canEditRichly
}

export const buildEditorContextMenu = (
  selectionText: string,
  spellcheckerEnabled: boolean,
  canCopy = true,
  misspelledWord?: string,
  dictionarySuggestions?: string[],
  copyParagraphNewlines: 'double' | 'single' = 'double',
  bufferedSelection?: { cut: boolean; formatted: boolean },
  translationEnabled = true
): Menu => {
  const menu = new Menu()
  const hasText = selectionText.trim().length > 0
  if (translationEnabled && hasText && !bufferedSelection) {
    menu.append(new MenuItem({
      label: t('translation.title'),
      click: (_item, win) => (win as BrowserWindow | undefined)?.webContents.send('mt::editor-edit-action', 'translateSelection')
    }))
  }
  if (hasText || bufferedSelection) {
    for (const kind of ['basic', 'cloze', 'ai']) {
      menu.append(new MenuItem({
        label: t('study.from' + kind),
        click: (_item, win) => (win as BrowserWindow | undefined)?.webContents.send('mt::study::selection', kind, selectionText)
      }))
    }
  }
  if (isOsx && hasText) {
    menu.append(new MenuItem(getLookUp(selectionText)))
    menu.append(new MenuItem(SEPARATOR))
  }
  if (spellcheckerEnabled) {
    // Electron's native context-menu event supplies spelling suggestions on Windows.
    const submenu = spellcheckMenuBuilder(!!selectionText && !!misspelledWord, misspelledWord, dictionarySuggestions)
    menu.append(new MenuItem({ label: t('contextMenu.spelling'), submenu: submenu as MenuItemConstructorOptions[] }))
    menu.append(new MenuItem(SEPARATOR))
  }
  const copyItemIds = new Set([
    'cutMenuItem',
    'copyMenuItem',
    'copyAlternateNewlinesMenuItem',
    'copyAsHtmlMenuItem',
    'copyAsRichMenuItem'
  ])
  for (const item of getContextItems(copyParagraphNewlines)) {
    if (item.id && copyItemIds.has(item.id)) {
      if (!bufferedSelection) item.enabled = hasText && canCopy
      else if (item.id === 'cutMenuItem') item.enabled = bufferedSelection.cut
      else item.enabled = item.id === 'copyMenuItem' || bufferedSelection.formatted
    }
    menu.append(new MenuItem(item))
  }
  return menu
}

export const showEditorContextMenu = (
  win: BrowserWindow,
  params: ContextMenuParams,
  spellcheckerEnabled: boolean,
  copyParagraphNewlines: 'double' | 'single' = 'double',
  translationEnabled = true
): void => {
  if (!isInsideEditor(params) || params.hasImageContents) return
  const menu = buildEditorContextMenu(
    params.selectionText,
    spellcheckerEnabled,
    params.editFlags.canCut && params.editFlags.canCopy,
    params.misspelledWord,
    params.dictionarySuggestions,
    copyParagraphNewlines,
    undefined,
    translationEnabled
  )
  menu.append(new MenuItem(SEPARATOR))
  menu.append(new MenuItem({ label: t('drawing.insert'), click: () => win.webContents.send('mt::execute-command-by-id', 'drawing.insert') }))
  menu.popup({ window: win, x: params.x, y: params.y })
}
