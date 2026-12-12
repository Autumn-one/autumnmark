import { t } from '@/i18n'
import { useEditorStore } from '@/store/editor'
import { isDrawingPath } from '@/util/drawingPaths'
import { convertStillImage, imageFormats } from '@/util/imageConversion'
import { embedImage } from '@/util/embedImage'
import { copyImageSource } from '@/util/diskImage'
import { escape as escapeHtml } from 'lodash'
import bus from '@/bus'
import notice from '@/services/notification'
import type { ContextMenuItem } from './popupMenu'
import { batchMediaTarget } from './batchMedia'

const action = (operation: () => Promise<void>) => () => {
  void operation().catch(error => notice.notify({
    type: 'error', title: t('mediaConversion.convert'), message: escapeHtml(error instanceof Error ? error.message : String(error))
  }).catch(() => {}))
}

function completed(pathname: string) {
  void notice.notify({ type: 'info', title: t('mediaConversion.created'), message: escapeHtml(pathname),
    actions: [{ label: t('contextMenu.tabs.showInFolder'), onClick: () => window.electron.shell.showItemInFolder(pathname) }]
  }).catch(() => {})
}

export function documentConversionMenu(pathname: string, readOnly = false): ContextMenuItem {
  return {
    label: t('mediaConversion.images'),
    id: 'documentImageFormat',
    enabled: !readOnly,
    submenu: imageFormats.map(format => ({
      label: format.toUpperCase(), click: () => {
        if (!batchMediaTarget.value) batchMediaTarget.value = { pathname, isDirectory: false, format }
      }
    }))
  }
}

export function imageFileMenu(pathname: string): ContextMenuItem[] {
  const store = useEditorStore()
  const tab = store.currentFile
  return [
    { label: t('mediaConversion.images'), submenu: imageFormats.map(format => ({
      label: format.toUpperCase(), click: action(async() => {
        const file = await convertStillImage(pathname, pathname, format)
        completed(await window.electron.ipcRenderer.invoke('mt::media::write-image-copy', pathname, format, new Uint8Array(await file.arrayBuffer())))
      })
    })) },
    { label: t('mediaConversion.insert'),
      enabled: !!tab && !tab.readOnly && !tab.modeChanging && !isDrawingPath(tab.pathname || tab.filename),
      click: action(async() => {
        if (!tab || store.currentFile?.id !== tab.id || tab.readOnly || tab.modeChanging) return
        const src = await embedImage(pathname, tab.pathname)
        if (store.currentFile?.id === tab.id && !tab.readOnly && !tab.modeChanging) bus.emit('insert-image', src)
      }) },
    { label: t('mediaConversion.copyBase64'), click: action(async() => {
      const written = await copyImageSource(await embedImage(pathname))
      if (!written) throw new Error(t('embeddedImage.copyFailed'))
    }) }
  ]
}
