import { isDarkThemeId, pineInkTheme, themeBaseId, usesGlassTheme, violetDiaryTheme } from 'common/theme'
import { isCatalogThemeSource, type CatalogThemeSource, type LocalTheme } from '@shared/localTheme'
import { ONLINE_THEME_ACCESS_DENIED } from '@shared/stargazer'
import { DONATION_THEME_ACCESS_DENIED, ThemeDonations } from './themeDonations'
import type { UserPreferences, UserPreferencesPatch } from '@shared/types/preferences'

const slots = ['theme', 'lightModeTheme', 'darkModeTheme'] as const

const matchesRelease = (source: CatalogThemeSource | undefined, entry: CatalogThemeSource): boolean =>
  source?.id === entry.id && source.revision === entry.revision && !!source.donationOnly === !!entry.donationOnly

/** Keep locked entries on disk while the renderer edits only the visible part of the library. */
export class ThemeAccess {
  private readonly hidden: LocalTheme[]
  private readonly hiddenIds: Set<string>
  private readonly originals: Map<string, LocalTheme>

  constructor(
    private readonly plugins: ReadonlyMap<string, boolean>,
    library: LocalTheme[],
    private readonly donations = new ThemeDonations(),
    private readonly starred = false
  ) {
    const entries = library.filter(item => item && typeof item.id === 'string' && typeof item.base === 'string')
    this.originals = new Map(entries.map(item => [item.id, item]))
    this.hidden = entries.filter(item => this.restricted(item))
    this.hiddenIds = new Set(this.hidden.map(item => item.id))
  }

  private restricted(item: LocalTheme): boolean {
    if (this.donations.blocksTheme(item)) return true
    return !this.starred && (usesGlassTheme(item) || !!item.catalog || this.plugins.has(item.base) ||
      (!!item.experience && this.plugins.has(item.experience)))
  }

  private locked(id: string): boolean {
    if (this.hiddenIds.has(id) || this.donations.blocksBase(id)) return true
    if (id.startsWith('local:') && !this.originals.get(id)?.catalog && this.donations.blocked('local', id)) return true
    return !this.starred && (usesGlassTheme(id) || this.plugins.has(themeBaseId(id)))
  }

  requireAccess(id: string, input?: LocalTheme): void {
    const existing = this.originals.get(id)
    if (existing && this.donations.blocksTheme(existing)) throw new Error(DONATION_THEME_ACCESS_DENIED)
    if (input && this.donations.blocksTheme(input)) throw new Error(DONATION_THEME_ACCESS_DENIED)
    if (!existing && id.startsWith('local:') && this.donations.blocked('local', id)) {
      throw new Error(DONATION_THEME_ACCESS_DENIED)
    }
    this.donations.requireBase(id)
    if (this.locked(id) || (input && this.restricted(input))) throw new Error(ONLINE_THEME_ACCESS_DENIED)
  }

  fallback(prefs: UserPreferences): UserPreferencesPatch {
    const next: UserPreferencesPatch = {}
    for (const key of slots) {
      const id = prefs[key]
      if (!this.locked(id)) continue
      const dark = key === 'darkModeTheme' ||
        (key === 'theme' && (this.plugins.get(themeBaseId(id)) ?? isDarkThemeId(id)))
      const fallback = dark ? violetDiaryTheme.id : pineInkTheme.id
      next[key] = this.locked(fallback) ? (dark ? 'dark' : 'light') : fallback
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

  prepare(patch: UserPreferencesPatch, installation?: CatalogThemeSource): UserPreferencesPatch | null {
    for (const key of slots) {
      const id = patch[key]
      if (typeof id === 'string' && this.locked(id)) return null
    }
    if (!Array.isArray(patch.localThemes)) return patch
    for (const item of patch.localThemes) {
      if (!item || typeof item.id !== 'string' || typeof item.base !== 'string' ||
        (item.experience !== undefined && typeof item.experience !== 'string') ||
        (item.catalog !== undefined && !isCatalogThemeSource(item.catalog)) ||
        this.locked(item.id) || this.restricted(item)) return null
      // Only the catalog installer can change the published identity of an existing copy.
      const original = this.originals.get(item.id)?.catalog
      if (original && !matchesRelease(item.catalog, original)) {
        if (!installation || installation.id !== original.id || installation.revision <= original.revision ||
          !matchesRelease(item.catalog, installation)) return null
      }
    }
    // A previously hidden release is absent from the installer's visible library.
    // Only a matching, trusted upgrade may replace that copy on disk.
    const retained = installation && patch.localThemes.some(item => matchesRelease(item.catalog, installation))
      ? this.hidden.filter(item => item.catalog?.id !== installation.id || item.catalog.revision >= installation.revision)
      : this.hidden
    return { ...patch, localThemes: [...patch.localThemes, ...retained] }
  }
}
