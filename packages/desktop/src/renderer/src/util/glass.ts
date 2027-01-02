import { inject, provide, shallowRef, type InjectionKey } from 'vue'
import { glassTheme, isDarkThemeId, themeBaseId, type GlassColors } from 'common/theme'
import type { GlassStatus } from '@shared/types/ipc'

const colorsKey: InjectionKey<() => GlassColors> = Symbol('glassColors')

export function provideGlassColors(read: () => GlassColors): void {
  provide(colorsKey, read)
}

export function useGlassColors() {
  return inject(colorsKey, () => ({}))
}

export function themeAppearance(id: string, colors?: GlassColors) {
  const base = themeBaseId(id)
  const glass = glassTheme(id, colors)
  if (!glass?.custom) {
    return { base, dark: isDarkThemeId(base), css: '' }
  }
  const { dark, background } = glass
  const ink = dark ? '#ffffff' : '#000000'
  const card = dark ? '#162537' : '#f5faff'
  // Keep the chosen color in the sheet so previews and exported documents need no window state.
  const css = `:root {
    --editorBgColor: ${background};
    --editorColor: ${ink};
    --glass-ink: ${ink};
    --glass-bright: ${ink};
    --glass-secondary: color-mix(in srgb, ${ink} 94%, ${background});
    --glass-muted: color-mix(in srgb, ${ink} 86%, ${background});
    --glass-card: color-mix(in srgb, ${card} 70%, ${background});
    --glass-glow: color-mix(in srgb, ${background} 16%, transparent);
    --glass-dusk: color-mix(in srgb, ${background} 12%, transparent);
    --buttonPrimaryFontColor: ${card};
    --buttonPrimaryFontColorHover: ${card};
  }`
  return { base: glass.palette, dark, css }
}

export const glassStatus = shallowRef<GlassStatus>({ surface: 'solid', enabled: false, density: 62 })

export function listenForGlass(): void {
  if (!window.electron?.ipcRenderer) return
  const focus = () => document.documentElement.toggleAttribute('data-glass-inactive', !document.hasFocus())
  window.addEventListener('focus', focus)
  window.addEventListener('blur', focus)
  focus()
  window.electron.ipcRenderer.on('mt::glass::status', (_event, status) => {
    glassStatus.value = status
    const root = document.documentElement
    if (status.surface !== 'solid') {
      root.style.setProperty('--glass-density', status.density + '%')
      root.dataset.glassSurface = status.surface
    } else {
      delete root.dataset.glassSurface
      root.style.removeProperty('--glass-density')
    }
  })
}
