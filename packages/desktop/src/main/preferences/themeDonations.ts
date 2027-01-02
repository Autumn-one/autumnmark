import { themeBaseId } from 'common/theme'
import { bundledBases, type CatalogThemeSource, type LocalTheme } from '@shared/localTheme'
import type { PluginEntry } from '@shared/themePlugin'

export const DONATION_THEME_ACCESS_DENIED = 'DONATION_THEME_ACCESS_DENIED'

type Source = 'builtin' | 'local' | 'catalog' | 'plugin'
type Rules = Partial<Record<Source, readonly string[]>>
type Published = Pick<CatalogThemeSource, 'id' | 'donationOnly'>

// Use stable IDs, e.g. builtin: ['airmail'], catalog: ['author/paper'], plugin: ['comet'].
// A local rule uses the complete local:<base>:<uuid> ID. Names and revisions are not identities.
const donationOnlyThemes: Rules = {
  builtin: [],
  local: [],
  catalog: [],
  plugin: []
}

/** Donation eligibility belongs to the desktop main process and is independent of GitHub login. */
export class ThemeDonations {
  private readonly published = { catalog: new Set<string>(), plugin: new Set<string>() }
  private installed = new Map<string, PluginEntry>()
  onChange?: () => void

  // A future registration check supplies eligibility here. No renderer preference grants it.
  constructor(
    private readonly eligibility: 'open' | 'donor' | 'non-donor' = 'open',
    private readonly rules: Rules = donationOnlyThemes
  ) {}

  get enforcing(): boolean {
    return this.eligibility === 'non-donor'
  }

  setInstalled(entries: readonly PluginEntry[]): void {
    this.installed = new Map(entries.map(entry => [entry.id, entry]))
  }

  hasPlugin(id: string): boolean {
    return this.installed.has(id)
  }

  // A newer listing can restrict an older installed copy before the user downloads an update.
  setPublished(source: 'catalog' | 'plugin', entries: readonly Published[]): void {
    const next = new Set(entries.filter(item => item.donationOnly).map(item => item.id))
    const previous = this.published[source]
    if (previous.size === next.size && [...next].every(id => previous.has(id))) return
    this.published[source] = next
    if (this.enforcing) this.onChange?.()
  }

  blocked(source: Source, id: string, donationOnly = false): boolean {
    return this.enforcing && this.isDonationOnly(source, id, donationOnly)
  }

  isDonationOnly(source: Source, id: string, donationOnly = false): boolean {
    if (source === 'builtin' && (id === 'light' || id === 'dark')) return false
    if (donationOnly || this.rules[source]?.includes(id)) return true
    if (source === 'plugin' && this.installed.get(id)?.donationOnly) return true
    return (source === 'plugin' || source === 'catalog') && this.published[source].has(id)
  }

  blocksBase(id: string): boolean {
    if (!this.enforcing || typeof id !== 'string') return false
    const base = themeBaseId(id)
    return this.blocked(bundledBases.includes(base) ? 'builtin' : 'plugin', base)
  }

  blocksTheme(theme: LocalTheme): boolean {
    if (!this.enforcing) return false
    const source = theme.catalog
    return (source ? this.blocked('catalog', source.id, source.donationOnly) : this.blocked('local', theme.id)) ||
      this.blocksBase(theme.base) || (!!theme.experience && this.blocksBase(theme.experience))
  }

  requireBase(id: string): void {
    if (this.blocksBase(id)) throw new Error(DONATION_THEME_ACCESS_DENIED)
  }

  requireCatalog(entry: Published & { base: string }, experience?: string): void {
    if (this.blocked('catalog', entry.id, entry.donationOnly)) throw new Error(DONATION_THEME_ACCESS_DENIED)
    this.requireBase(entry.base)
    if (experience) this.requireBase(experience)
  }

  requirePlugin(entry: Published): void {
    if (this.blocked('plugin', entry.id, entry.donationOnly)) throw new Error(DONATION_THEME_ACCESS_DENIED)
  }
}
