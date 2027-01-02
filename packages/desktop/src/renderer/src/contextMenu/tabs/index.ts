import { createCardsItem } from '../study'
import {
  SEPARATOR,
  getCloseThis,
  getCloseOthers,
  getCloseSaved,
  getCloseAll,
  getRENAME,
  getCopyPath
} from './menuItems'
import { useEditorStore } from '@/store/editor'
import { syncTabItems } from '@pro/sync'
import { canSplitPane } from '@shared/editorPanes'
import { t } from '../../i18n'
import { popupContextMenu } from '../popupMenu'
import { getFileLocationMenuItems } from '../fileLocation'
import { documentMediaMenuItem } from '../batchMedia'
import type { IFileState } from '@shared/types/files'
import { isCodePath } from '@shared/sourceView'
import { isPdfPath } from '@shared/pdf'
import { isImageViewerPath } from '@shared/imageViewer'
import { isDrawingPath } from '@/util/drawingPaths'

type MenuItemShape = {
  type?: string
  click?: (...args: unknown[]) => void
  enabled?: boolean
  [key: string]: unknown
}

const wrapClick = (item: MenuItemShape, tabId: string, paneId?: string): MenuItemShape => {
  if (!item || item.type === 'separator') return item
  const click = item.click
  return {
    ...item,
    click: click ? () => click({ _tabId: tabId, _paneId: paneId }, null) : undefined
  }
}

interface ContextMenuClickEvent {
  clientX: number
  clientY: number
}

export const showContextMenu = (
  event: ContextMenuClickEvent,
  tab: IFileState,
  paneId?: string
): void => {
  const store = useEditorStore()
  const resolvedPaneId = paneId ?? store.getPaneIdForTab(tab.id) ?? store.activePaneId
  const paneTabs = store.getPaneTabs(resolvedPaneId)
  const leaves = store.paneLeaves
  const otherLeaves = leaves.filter((leaf) => leaf.id !== resolvedPaneId)
  const hasMultipleTabsInPane = paneTabs.length > 1
  const canRight = canSplitPane(store.paneLayout, resolvedPaneId, 'right')
  const canDown = canSplitPane(store.paneLayout, resolvedPaneId, 'bottom')

  const splitItems: MenuItemShape[] = []
  if (otherLeaves.length === 1) {
    const targetPane = otherLeaves[0]!
    splitItems.push({
      id: 'moveToOtherPane',
      label: t('contextMenu.tabs.moveToOtherPane'),
      click: () => {
        store.MOVE_TAB_TO_PANE({ tabId: tab.id, targetPaneId: targetPane.id })
      }
    })
  } else if (otherLeaves.length > 1) {
    for (const targetPane of otherLeaves) {
      const paneNumber = leaves.findIndex((leaf) => leaf.id === targetPane.id) + 1
      const activeTargetFile = store.getPaneActiveFile(targetPane.id)
      const label = activeTargetFile?.filename
        ? t('contextMenu.tabs.moveToPaneNamed', { index: paneNumber, name: activeTargetFile.filename })
        : t('contextMenu.tabs.moveToPane', { index: paneNumber })
      splitItems.push({
        id: `moveToPane-${targetPane.id}`,
        label,
        click: () => {
          store.MOVE_TAB_TO_PANE({ tabId: tab.id, targetPaneId: targetPane.id })
        }
      })
    }
  }

  if (hasMultipleTabsInPane) {
    splitItems.push(
      {
        id: 'splitRightMove',
        label: t('contextMenu.tabs.splitRightMove'),
        enabled: canRight,
        click: () => {
          store.SPLIT_PANE_WITH_TAB({ tabId: tab.id, targetPaneId: resolvedPaneId, side: 'right' })
        }
      },
      {
        id: 'splitDownMove',
        label: t('contextMenu.tabs.splitDownMove'),
        enabled: canDown,
        click: () => {
          store.SPLIT_PANE_WITH_TAB({ tabId: tab.id, targetPaneId: resolvedPaneId, side: 'bottom' })
        }
      }
    )
  } else {
    splitItems.push(
      {
        id: 'splitRightNew',
        label: t('contextMenu.tabs.splitRightNew'),
        enabled: canRight,
        click: () => {
          store.SPLIT_PANE_NEW_TAB({ targetPaneId: resolvedPaneId, side: 'right' })
        }
      },
      {
        id: 'splitDownNew',
        label: t('contextMenu.tabs.splitDownNew'),
        enabled: canDown,
        click: () => {
          store.SPLIT_PANE_NEW_TAB({ targetPaneId: resolvedPaneId, side: 'bottom' })
        }
      }
    )
  }

  if (leaves.length > 1) {
    splitItems.push(
      {
        id: 'mergeAllPanes',
        label: t('contextMenu.tabs.mergeAllPanes'),
        click: () => {
          store.MERGE_ALL_PANES()
        }
      },
      {
        id: 'closePane',
        label: t('contextMenu.tabs.closePane'),
        click: () => {
          store.CLOSE_PANE(resolvedPaneId)
        }
      }
    )
  }

  const closeThis = getCloseThis()
  const closeOthers = getCloseOthers()
  const closeSaved = getCloseSaved()
  const closeAll = getCloseAll()
  const enabled = !!tab.pathname

  const reading = isPdfPath(tab.pathname) || isImageViewerPath(tab.pathname) ? [] : [
    {
      label: t(tab.readOnly ? 'readingMode.unlock' : 'readingMode.lock'),
      enabled: !tab.modeChanging,
      click: () => {
        void store.SET_READ_ONLY(tab.id, !tab.readOnly)
      }
    },
    SEPARATOR
  ]
  const items = [
    ...reading,
    ...splitItems,
    SEPARATOR,
    closeThis,
    closeOthers,
    closeSaved,
    closeAll,
    SEPARATOR,
    ...syncTabItems(tab),
    { ...getRENAME(), enabled },
    { ...getCopyPath(), enabled }
  ].map((item) => wrapClick(item as MenuItemShape, tab.id, resolvedPaneId))

  const media = isPdfPath(tab.pathname) || isImageViewerPath(tab.pathname) || isCodePath(tab.pathname) || isDrawingPath(tab.pathname || tab.filename) ? [] : [documentMediaMenuItem(tab)]
  popupContextMenu([...items, ...(/\.md$/i.test(tab.pathname) ? [createCardsItem(tab.pathname)] : []), ...media, ...getFileLocationMenuItems(tab)], { x: event.clientX, y: event.clientY })
}
