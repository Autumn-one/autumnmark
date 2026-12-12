import { shallowRef } from 'vue'
import { t } from '@/i18n'
import type { ImageFormat } from '@/util/imageConversion'
import type { ImageStorage } from '@/services/batchMedia'

export interface BatchMediaTarget {
  pathname: string
  isDirectory: boolean
  format?: ImageFormat
  storage?: ImageStorage
}

export const batchMediaTarget = shallowRef<BatchMediaTarget | null>(null)

export function batchMediaMenuItems(target: { pathname: string; isDirectory?: boolean }, disabled = false) {
  const item = (id: string, label: string, storage?: ImageStorage) => ({
    id,
    label,
    enabled: !disabled,
    click: () => {
      if (disabled || batchMediaTarget.value) return
      batchMediaTarget.value = { pathname: target.pathname, isDirectory: !!target.isDirectory, storage }
    }
  })
  return [
    item('embedBatchMedia', t('batchMedia.title')),
    item('convertToBase64', t('mediaConversion.base64'), 'base64'),
    item('convertToCompact', t('mediaConversion.compact'), 'compact')
  ]
}
