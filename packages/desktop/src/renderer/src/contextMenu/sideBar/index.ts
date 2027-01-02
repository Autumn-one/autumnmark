import { createCardsItem } from '../study'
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
import { batchMediaMenuItem } from '../batchMedia'
import { syncDirectoryItem } from '@pro/sync'
import { donorAccessGranted } from '@/services/license'
import { mimeFromImagePath } from '@shared/embeddedImage'
import type { TreeFileNode, TreeFolderNode } from '@/components/sideBar/types'
import { popupContextMenu, type ContextMenuItem } from '../popupMenu'

export const showContextMenu = async(
  event: { clientX: number; clientY: number },
  hasPathCache: boolean,
  target: TreeFileNode | TreeFolderNode
): Promise<void> => {
  const conversions: ContextMenuItem[] = []
  if (target.isDirectory || target.isMarkdown) {
    conversions.push(createCardsItem(target.pathname), batchMediaMenuItem(target))
  } else if (mimeFromImagePath(target.pathname)) {
    const { imageFileMenu } = await import('../documentMedia')
    conversions.push(...imageFileMenu(target.pathname))
  }
  const splitOpenItems: ContextMenuItem[] = !target.isDirectory
    ? [
      {
        label: t('contextMenu.sideBar.openInRightSplit'),
        click: () => {
          void import('@/store/editor').then(({ getSessionActions, useEditorStore }) => {
            const store = useEditorStore()
            getSessionActions()?.openFileInSplit?.(target.pathname, store.activePaneId, 'right')
          })
        }
      },
      {
        label: t('contextMenu.sideBar.openInDownSplit'),
        click: () => {
          void import('@/store/editor').then(({ getSessionActions, useEditorStore }) => {
            const store = useEditorStore()
            getSessionActions()?.openFileInSplit?.(target.pathname, store.activePaneId, 'bottom')
          })
        }
      },
      SEPARATOR
    ]
    : []

  const contextItems: ContextMenuItem[] = [
    ...splitOpenItems,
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
    ...(donorAccessGranted.value ? [syncDirectoryItem(target.pathname, !target.isDirectory)] : []),
    getCopyPath(),
    getShowInFolder()
  ]

  const pasteIndex = contextItems.findIndex((item) => item?.id === 'pasteMenuItem')
  if (pasteIndex >= 0) contextItems[pasteIndex]!.enabled = hasPathCache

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
    ? [getNewFile(), getNewDirectory(), { ...paste, enabled: hasClipboard }, SEPARATOR, createCardsItem(folder.pathname), batchMediaMenuItem(folder), SEPARATOR]
    : [{ label: t('sideBar.tree.retryFolder'), click: retry }, SEPARATOR]
  if (ready && donorAccessGranted.value) items.push(syncDirectoryItem(folder.pathname))
  items.push(getCopyPath(), getShowInFolder(), SEPARATOR, { label: t('sideBar.tree.removeFolder'), click: remove })
  popupContextMenu(items.map(item => {
    if (!item || item.type === 'separator') return item
    const click = item.click
    return { ...item, click: click ? () => click(null, null) : undefined }
  }), { x: event.clientX, y: event.clientY })
}
