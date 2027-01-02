import { isDarkThemeId, isFeaturedTheme, themeSortOrder } from 'common/theme'
import { localThemeList } from '@shared/localTheme'
import { getCurrentLanguage, t } from '@/i18n'
import { usePreferencesStore } from '@/store/preferences'
import { localThemeChoices } from './config'
import { themeThumbnailDocument, themeThumbnailSample } from './previews'
import { abandonSpeculativeFrames, prewarmParkedFrames } from './thumbnailFrames'

const prewarmCardCount = 8

export function prewarmThemeThumbnails(): void {
  const store = usePreferencesStore()
  const activeTone = isDarkThemeId(store.theme) ? 'dark' : 'light'
  const filter = store.followSystemTheme ? activeTone : 'all'
  const library = localThemeList(store.localThemes)
  const choices = localThemeChoices(library, t)
    .filter(item => filter === 'all' || (isDarkThemeId(item.base) ? 'dark' : 'light') === filter)
    .sort((a, b) => Number(isFeaturedTheme(b.id)) - Number(isFeaturedTheme(a.id)) ||
      themeSortOrder(a.base) - themeSortOrder(b.base))
    .slice(0, prewarmCardCount)

  const sample = themeThumbnailSample(t, getCurrentLanguage())
  prewarmParkedFrames(choices.map(choice => ({
    key: choice.key,
    renderHtml: () => themeThumbnailDocument(choice.base, choice.local, sample, store)
  })))
}

export function abandonThemeThumbnails(): void {
  abandonSpeculativeFrames()
}
