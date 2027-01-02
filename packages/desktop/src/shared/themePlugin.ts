export interface PluginFile {
  path: string
  bytes: number
  sha256: string
}

export interface PluginEntry {
  donationOnly?: boolean
  id: string
  name: string
  author: string
  keywords?: string
  revision: number
  minAppVersion: string
  api: number
  dark: boolean
  background: string
  preview: PluginFile
  manifest: PluginFile
}

export interface PluginCatalog {
  plugins: (PluginEntry & { compatible: boolean })[]
  status: 'ready' | 'cached' | 'unavailable'
}

export interface CoverLayout {
  slots: { item: string; first: string; after: string }[]
  lettering?: string
  matches?: { name: string; rule: string }[]
  fit?: boolean
  limit?: number
  long?: string
  vertical?: string
  all?: boolean
  fullWidth?: boolean
  wind?: boolean
  paper?: string
}

export interface PluginOptions {
  samples?: { en: string; zh: string }
  labels?: Record<string, { scores?: Record<string, string>; hint?: string; names?: Record<string, string>; compare?: string }>
  cover?: CoverLayout
  illustratedSample?: boolean
  sidebar?: number
  gallery?: 'compare' | 'replay'
  writing?: boolean
  reset?: string
  link?: string
  scene?: { music: string; ambient: string; effects: string; primary: string; secondary: string }
  cues?: Partial<Record<'wheel' | 'circle' | 'middle', string>>
}

export interface InstalledPlugin extends PluginEntry {
  options: PluginOptions
}

export interface PluginState {
  installed: InstalledPlugin[]
  missing: { id: string; dark: boolean }[]
}

export const pluginId = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= 80 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value) && !Object.hasOwn(Object.prototype, value)

// Main needs synchronous lookups before creating a window. Renderer lookups share the same API with a Vue ref.
let state = { value: { installed: [], missing: [] } as PluginState }
export function bindPluginState(target: { value: PluginState }) {
  target.value = state.value
  state = target
}
const observers = new Set<(value: PluginState) => void>()

export function setThemePlugins(value: PluginState) {
  state.value = value
  for (const fn of observers) fn(value)
}

export function observePlugins(fn: (value: PluginState) => void) {
  observers.add(fn)
  fn(state.value)
  return () => observers.delete(fn)
}

export function themePlugin(id?: string) {
  return state.value.installed.find(item => item.id === id)
}

export function missingPlugin(id?: string) {
  return state.value.missing.find(item => item.id === id)
}

export function pluginLabels(id: string, locale: string) {
  const labels = themePlugin(id)?.options.labels
  return labels?.[locale] ?? labels?.[locale.split('-')[0]] ?? labels?.en
}

if (typeof window !== 'undefined') {
  const ipc = window.electron?.ipcRenderer ?? window.parent?.electron?.ipcRenderer
  if (ipc?.sendSync) {
    const initial = ipc.sendSync('mt::theme::plugins')
    if (initial?.installed) setThemePlugins(initial)
    const off = ipc.on('mt::theme::plugins-changed', (_, next) => setThemePlugins(next))
    window.addEventListener('pagehide', off, { once: true })
  }
}
