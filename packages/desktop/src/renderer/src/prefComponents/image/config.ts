import { t } from '../../i18n'
import type { ImageInsertAction } from '@/store/preferences'
import type { PrefSelectOption } from '../common/types'

export const getImageActions = (): PrefSelectOption<ImageInsertAction>[] => [
  {
    label: t('preferences.image.actions.upload'),
    value: 'upload'
  },
  {
    label: t('preferences.image.actions.folder'),
    value: 'folder'
  },
  {
    label: t('preferences.image.actions.path'),
    value: 'path'
  },
  {
    label: t('preferences.image.actions.embed'),
    value: 'embed'
  },
  {
    label: t('preferences.image.actions.compact'),
    value: 'compact'
  }
]
