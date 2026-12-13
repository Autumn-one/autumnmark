import { shallowRef } from 'vue'
import { t } from '@/i18n'
import type { IFileState } from '@shared/types/files'

export interface SingleImageTarget {
  scope: 'image'
  tabId: string
  pathname: string
  filename: string
  src: string
  current: () => boolean
  apply: (source: string) => void
}

export type BatchMediaTarget =
  | SingleImageTarget
  | { scope: 'batch'; pathname: string; isDirectory: boolean }
  | { scope: 'document'; pathname: string; filename: string; tabId: string }

export const batchMediaTarget = shallowRef<BatchMediaTarget | null>(null)

export function imageConversionMenuItem(
  tab: Pick<IFileState, 'id' | 'pathname' | 'filename' | 'readOnly' | 'modeChanging'> | null | undefined,
  src: string, current: () => boolean, apply: (source: string) => void
) {
  return {
    id: 'convertImage',
    label: t('embeddedImage.convert'),
    enabled: !!tab && !tab.readOnly && !tab.modeChanging,
    click: () => {
      if (!tab || tab.readOnly || tab.modeChanging || batchMediaTarget.value || !current()) return
      batchMediaTarget.value = { scope: 'image', tabId: tab.id, pathname: tab.pathname, filename: tab.filename, src, current, apply }
    }
  }
}

function conversionMenuItem(target: Exclude<BatchMediaTarget, SingleImageTarget>, disabled = false) {
  return {
    id: target.scope === 'batch' ? 'convertBatchMedia' : 'convertDocumentMedia',
    label: t(target.scope === 'batch' ? 'batchMedia.title' : 'mediaConversion.convert'),
    enabled: !disabled,
    click: () => {
      if (disabled || batchMediaTarget.value) return
      batchMediaTarget.value = target
    }
  }
}

export function batchMediaMenuItem({ pathname, isDirectory }: { pathname: string; isDirectory: boolean }) {
  return conversionMenuItem({ scope: 'batch', pathname, isDirectory })
}

export function documentMediaMenuItem(tab: Pick<IFileState, 'id' | 'pathname' | 'filename' | 'readOnly' | 'modeChanging'>, busy = false) {
  return conversionMenuItem(
    { scope: 'document', tabId: tab.id, pathname: tab.pathname, filename: tab.filename },
    tab.readOnly || tab.modeChanging || busy
  )
}
