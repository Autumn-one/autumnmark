import {
  SEPARATOR,
  getNewFile,
  getNewDirectory,
  getCOPY,
  getCUT,
  getPASTE,
  getRENAME,
  getDELETE,
  getCopyPath,
  getShowInFolder
} from './menuItems'
import { t } from '../../i18n'
import { batchMediaMenuItems } from '../batchMedia'
import { mimeFromImagePath } from '@shared/embeddedImage'
import type { TreeFileNode, TreeFolderNode } from '@/components/sideBar/types'
import { popupContextMenu, type ContextMenuItem } from '../popupMenu'

export const showContextMenu = async(
  event: { clientX: number; clientY: number },
  hasPathCache: boolean,
  target: TreeFileNode | TreeFolderNode
): Promise<void> => {
  const conversions: ContextMenuItem[] = target.isDirectory || target.isMarkdown ? batchMediaMenuItems(target) : []
  if (!target.isDirectory && (target.isMarkdown || mimeFromImagePath(target.pathname))) {
    const { documentConversionMenu, imageFileMenu } = await import('../documentMedia')
    if (target.isMarkdown) conversions.push(documentConversionMenu(target.pathname))
    else conversions.push(...imageFileMenu(target.pathname))
  }
  const contextItems: ContextMenuItem[] = [
    getNewFile(),
    getNewDirectory(),
    SEPARATOR,
    getCOPY(),
    getCUT(),
    getPASTE(),
    SEPARATOR,
    getRENAME(),
    getDELETE(),
    SEPARATOR,
    ...(conversions.length ? [...conversions, SEPARATOR] : []),
    getCopyPath(),
    getShowInFolder()
  ]

  contextItems[5].enabled = hasPathCache

  const items: ContextMenuItem[] = contextItems.map((item) => {
    if (!item || item.type === 'separator') return item
    const click = item.click
    return {
      ...item,
      click: click ? () => click(null, null) : undefined
    }
  })

  popupContextMenu(items, { x: event.clientX, y: event.clientY })
}

export const showRootContextMenu = (
  event: { clientX: number; clientY: number },
  hasClipboard: boolean,
  ready: boolean,
  remove: () => void,
  retry: () => void,
  folder: TreeFolderNode
): void => {
  const paste = getPASTE()
  const items: ContextMenuItem[] = ready
    ? [getNewFile(), getNewDirectory(), { ...paste, enabled: hasClipboard }, SEPARATOR, ...batchMediaMenuItems(folder), SEPARATOR]
    : [{ label: t('sideBar.tree.retryFolder'), click: retry }, SEPARATOR]
  items.push(getCopyPath(), getShowInFolder(), SEPARATOR, { label: t('sideBar.tree.removeFolder'), click: remove })
  popupContextMenu(items.map(item => {
    if (!item || item.type === 'separator') return item
    const click = item.click
    return { ...item, click: click ? () => click(null, null) : undefined }
  }), { x: event.clientX, y: event.clientY })
}
