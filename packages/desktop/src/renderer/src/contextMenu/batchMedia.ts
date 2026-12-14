import { shallowRef } from 'vue'
import { t } from '@/i18n'
import type { IFileState } from '@shared/types/files'

export type BatchMediaTarget =
  | { scope: 'batch'; pathname: string; isDirectory: boolean }
  | { scope: 'document'; pathname: string; filename: string; tabId: string }

export const batchMediaTarget = shallowRef<BatchMediaTarget | null>(null)

function conversionMenuItem(target: BatchMediaTarget, disabled = false) {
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
