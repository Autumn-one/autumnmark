import { t } from '@/i18n'

export function createCardsItem(pathname: string) {
  return {
    label: t('study.generate'),
    click: () => {
      void import('@pro/study').then(({ useStudyStore }) => useStudyStore().openGeneration(pathname))
    }
  }
}

export function selectionCards(text: string) {
  return (['basic', 'cloze', 'ai'] as const).map(kind => ({
    label: t('study.from' + kind),
    click: () => {
      void import('@pro/study').then(({ useStudyStore }) => useStudyStore().fromSelection(kind, text))
    }
  }))
}
