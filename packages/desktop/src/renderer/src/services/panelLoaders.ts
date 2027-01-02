import { commandPrewarm, type MenuPrewarm } from '@shared/types/menu'
import type { Prepare } from './intentPrewarm'
import bus from '@/bus'

export const loadHistory = () => import('@/components/history/index.vue')
export const loadChatPanel = () => import('@/components/sideBar/documentChat.vue')
export const loadSymbols = () => import('@/components/editorWithTabs/symbolPalette.vue')
export const prepareSettings = () => window.electron.ipcRenderer.send('mt::prepare-setting-window')
export const loadThemeSample = () => import('@/components/themePicker/sampleDocument.vue')
export const prepareThemePicker = () => {
  bus.emit('theme::prepare-picker')
  return loadThemeSample()
}
export const prepareThemeStudio = () => window.electron.ipcRenderer.send('mt::theme::prepare-studio')

export const menuPreparations: Record<MenuPrewarm, Prepare> = {
  settings: prepareSettings,
  themeSettings: prepareSettings,
  themePicker: prepareThemePicker,
  themeStudio: prepareThemeStudio,
  history: loadHistory,
  chat: loadChatPanel,
  export: () => import('@/services/editorExport')
}

export function commandPreparation(id: string): Prepare | undefined {
  const hint = commandPrewarm.get(id)
  return hint ? menuPreparations[hint] : undefined
}
