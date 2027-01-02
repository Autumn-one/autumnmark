import { loadStudySettings, loadSyncSettings } from '@pro/renderer'
import { defineAsyncComponent, shallowRef, type Component } from 'vue'
import type { PreferenceCategoryId } from './categories'
import type { Prepare, ProximityPrewarm } from '@/services/intentPrewarm'
import type * as ThemePrewarmModule from './theme/prewarm'
import { isWindows } from '@/util'

// Only the general pane can be mounted speculatively. A hidden BrowserWindow
// is not registered as a settings window and must not perform privileged IPC.
export const settingsActivated = shallowRef(false)

type PanelModule = { default: Component }
type RawPanelLoader = () => Promise<PanelModule>

const rawPanels = {
  integration: () => import('./integration/index.vue'),
  editor: () => import('./editor/index.vue'),
  spellchecker: () => import('./spellchecker/index.vue'),
  images: () => import('./image/index.vue'),
  ai: () => import('./ai/index.vue'),
  study: loadStudySettings,
  markdown: () => import('./markdown/index.vue'),
  keybindings: () => import('./keybindings/index.vue'),
  translation: () => import('./translation/index.vue'),
  sync: loadSyncSettings,
  theme: () => import('./theme/index.vue'),
  license: () => import('./license/index.vue')
} satisfies Record<string, RawPanelLoader>

export type PanelKey = keyof typeof rawPanels

// Kept non-reactive intentionally: a cold click renders asyncPanels[key] once
// without unmounting when resolvedPanels is populated, while subsequent or
// prewarmed renders resolve synchronously on the same tick.
const resolvedPanels = new Map<PanelKey, Component>()
const pendingPanels = new Map<PanelKey, Promise<PanelModule>>()

function loadPanel(key: PanelKey): Promise<PanelModule> {
  const inflight = pendingPanels.get(key)
  if (inflight) return inflight
  const request = rawPanels[key]().then(module => {
    resolvedPanels.set(key, module.default)
    return module
  }).catch(error => {
    pendingPanels.delete(key)
    throw error
  })
  pendingPanels.set(key, request)
  return request
}

export const panels = Object.fromEntries(
  (Object.keys(rawPanels) as PanelKey[]).map(key => [key, () => loadPanel(key)])
) as Record<PanelKey, () => Promise<PanelModule>>

const asyncPanels = Object.fromEntries(
  (Object.keys(rawPanels) as PanelKey[]).map(key => [key, defineAsyncComponent(panels[key])])
) as Record<PanelKey, Component>

export function panelComponent(key: PanelKey): Component {
  return resolvedPanels.get(key) ?? asyncPanels[key]
}

let themePrewarmModule: typeof ThemePrewarmModule | undefined
let themePrewarmToken = 0

async function prepareThemePanel(): Promise<void> {
  const token = ++themePrewarmToken
  const panelRequest = panels.theme()
  if (!settingsActivated.value) {
    await panelRequest
    return
  }
  const [, prewarm] = await Promise.all([
    panelRequest,
    themePrewarmModule ? Promise.resolve(themePrewarmModule) : import('./theme/prewarm')
  ])
  themePrewarmModule = prewarm
  if (token === themePrewarmToken && settingsActivated.value) {
    prewarm.prewarmThemeThumbnails()
  }
}

export function abandonThemePrewarm(): void {
  themePrewarmToken++
  themePrewarmModule?.abandonThemeThumbnails()
}

/** Preloads the Theme panel chunk after the active settings window finishes painting. */
export function scheduleIdleThemePreload(): () => void {
  if (resolvedPanels.has('theme') || typeof window === 'undefined') return () => {}
  let timer: number | undefined
  const frame = window.requestAnimationFrame(() => {
    timer = window.setTimeout(() => {
      if (!settingsActivated.value || document.hidden) return
      void panels.theme().catch(() => {})
    }, 60)
  })
  return () => {
    window.cancelAnimationFrame(frame)
    window.clearTimeout(timer)
  }
}

// GeneralSettings is in the initial bundle. Only its Windows integration
// panel is asynchronous. Fetch code only; all probes belong to activation.
export const categoryPreparations: Record<PreferenceCategoryId, Prepare> = {
  general: () => isWindows ? panels.integration() : undefined,
  appearance: panels.editor,
  theme: prepareThemePanel,
  files: panels.editor,
  editor: () => Promise.all([panels.editor(), panels.spellchecker()]),
  images: panels.images,
  ai: panels.ai,
  study: panels.study,
  markdown: panels.markdown,
  keybindings: panels.keybindings,
  translation: panels.translation,
  sync: panels.sync,
  license: panels.license
}

export const categoryPrewarm: Record<PreferenceCategoryId, ProximityPrewarm> = {
  general: { prepare: categoryPreparations.general, distance: 32 },
  appearance: { prepare: categoryPreparations.appearance, distance: 32 },
  theme: { prepare: categoryPreparations.theme, distance: 32, cleanup: abandonThemePrewarm },
  files: { prepare: categoryPreparations.files, distance: 32 },
  editor: { prepare: categoryPreparations.editor, distance: 32 },
  images: { prepare: categoryPreparations.images, distance: 32 },
  ai: { prepare: categoryPreparations.ai, distance: 32 },
  study: { prepare: categoryPreparations.study, distance: 32 },
  markdown: { prepare: categoryPreparations.markdown, distance: 32 },
  keybindings: { prepare: categoryPreparations.keybindings, distance: 32 },
  translation: { prepare: categoryPreparations.translation, distance: 32 },
  sync: { prepare: categoryPreparations.sync, distance: 32 },
  license: { prepare: categoryPreparations.license, distance: 32 }
}
