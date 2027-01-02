import { t } from '@/i18n'
import type { PrefSelectOption } from '@/prefComponents/common/types'

export const getPageSizeList = (): PrefSelectOption<string>[] => [
  {
    label: t('exportSettings.options.pageSizes.a3'),
    value: 'A3'
  },
  {
    label: t('exportSettings.options.pageSizes.a4'),
    value: 'A4'
  },
  {
    label: t('exportSettings.options.pageSizes.a5'),
    value: 'A5'
  },
  {
    label: t('exportSettings.options.pageSizes.legal'),
    value: 'Legal'
  },
  {
    label: t('exportSettings.options.pageSizes.letter'),
    value: 'Letter'
  },
  {
    label: t('exportSettings.options.pageSizes.tabloid'),
    value: 'Tabloid'
  },
  {
    label: t('exportSettings.options.pageSizes.custom'),
    value: 'custom'
  }
]

export const getHeaderFooterTypes = (): PrefSelectOption<number>[] => [
  {
    label: t('exportSettings.options.headerFooterTypes.none'),
    value: 0
  },
  {
    label: t('exportSettings.options.headerFooterTypes.singleCell'),
    value: 1
  },
  {
    label: t('exportSettings.options.headerFooterTypes.threeCells'),
    value: 2
  }
]

export const getHeaderFooterStyles = (): PrefSelectOption<number>[] => [
  {
    label: t('exportSettings.options.headerFooterStyles.default'),
    value: 0
  },
  {
    label: t('exportSettings.options.headerFooterStyles.simple'),
    value: 1
  },
  {
    label: t('exportSettings.options.headerFooterStyles.styled'),
    value: 2
  }
]

export const getExportThemeList = (type?: string): PrefSelectOption<string>[] => [
  {
    label: t('exportSettings.options.themes.academic'),
    value: 'academic'
  },
  {
    label: t(type === 'pdf' || type === 'styledHtml' || type === 'png' ? 'exportSettings.options.themes.editor' : 'exportSettings.options.themes.default'),
    value: 'default'
  },
  {
    label: t('exportSettings.options.themes.liber'),
    value: 'liber'
  }
]

export const getPptxAspectRatioList = (): PrefSelectOption<string>[] => [
  {
    label: t('exportSettings.pptx.aspectRatios.widescreen16x9'),
    value: '16x9'
  },
  {
    label: t('exportSettings.pptx.aspectRatios.widescreen16x10'),
    value: '16x10'
  },
  {
    label: t('exportSettings.pptx.aspectRatios.standard4x3'),
    value: '4x3'
  }
]

export const getPptxHeadingLevelList = (): PrefSelectOption<number>[] => [
  {
    label: t('exportSettings.pptx.headingLevels.h1'),
    value: 1
  },
  {
    label: t('exportSettings.pptx.headingLevels.h2'),
    value: 2
  },
  {
    label: t('exportSettings.pptx.headingLevels.h3'),
    value: 3
  }
]

export const getPptxThemeList = (): PrefSelectOption<string>[] => [
  {
    label: t('exportSettings.pptx.themes.light'),
    value: 'light'
  },
  {
    label: t('exportSettings.pptx.themes.dark'),
    value: 'dark'
  },
  {
    label: t('exportSettings.pptx.themes.academic'),
    value: 'academic'
  },
  {
    label: t('exportSettings.pptx.themes.ocean'),
    value: 'ocean'
  }
]

// Retained for backward compatibility
export const pageSizeList = getPageSizeList()
export const headerFooterTypes = getHeaderFooterTypes()
export const headerFooterStyles = getHeaderFooterStyles()
export const exportThemeList = getExportThemeList()
