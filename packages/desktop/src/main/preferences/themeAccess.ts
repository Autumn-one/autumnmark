import { isDarkThemeId, pineInkTheme, themeBaseId, violetDiaryTheme } from 'common/theme'
import type { LocalTheme } from '@shared/localTheme'
import type { UserPreferences, UserPreferencesPatch } from '@shared/types/preferences'

const slots = ['theme', 'lightModeTheme', 'darkModeTheme'] as const

/** Keep locked entries on disk while the renderer edits only the visible part of the library. */
export class ThemeAccess {
  private readonly hidden: LocalTheme[]
  private readonly hiddenIds: Set<string>

  constructor(private readonly plugins: ReadonlyMap<string, boolean>, library: LocalTheme[]) {
    this.hidden = library.filter(item => item && (item.catalog || plugins.has(item.base) ||
      (item.experience && plugins.has(item.experience))))
    this.hiddenIds = new Set(this.hidden.map(item => item.id))
  }

  private locked(id: string): boolean {
    return this.hiddenIds.has(id) || this.plugins.has(themeBaseId(id))
  }

  fallback(prefs: UserPreferences): UserPreferencesPatch {
    const next: UserPreferencesPatch = {}
    for (const key of slots) {
      const id = prefs[key]
      if (!this.locked(id)) continue
      const dark = key === 'darkModeTheme' ||
        (key === 'theme' && (this.plugins.get(themeBaseId(id)) ?? isDarkThemeId(id)))
      next[key] = dark ? violetDiaryTheme.id : pineInkTheme.id
    }
    return next
  }

  visible<T extends UserPreferences>(prefs: T): T {
    return {
      ...prefs,
      ...this.fallback(prefs),
      localThemes: (prefs.localThemes ?? []).filter(item => !this.hiddenIds.has(item?.id))
    }
  }

  prepare(patch: UserPreferencesPatch): UserPreferencesPatch | null {
    for (const key of slots) {
      const id = patch[key]
      if (typeof id === 'string' && this.locked(id)) return null
    }
    if (!Array.isArray(patch.localThemes)) return patch
    for (const item of patch.localThemes) {
      if (!item || typeof item.id !== 'string' || item.catalog || this.locked(item.id) ||
        this.plugins.has(item.base) || (item.experience && this.plugins.has(item.experience))) return null
    }
    return { ...patch, localThemes: [...patch.localThemes, ...this.hidden] }
  }
}
