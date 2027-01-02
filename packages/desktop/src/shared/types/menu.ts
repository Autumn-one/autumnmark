// Menu template shapes used across main↔renderer. Mirrors the Electron
// MenuItemConstructorOptions surface narrowly enough for our use without
// pulling Electron types into renderer-only consumers.

export interface MenuTemplateItem {
  id?: string
  label?: string
  type?: 'normal' | 'separator' | 'submenu' | 'checkbox' | 'radio'
  accelerator?: string
  enabled?: boolean
  visible?: boolean
  checked?: boolean
  role?: string
  click?: string
  submenu?: MenuTemplateItem[]
  // Open shape — main-side menu builder occasionally tucks extra metadata in.
  [key: string]: unknown
}

export type MenuTemplate = MenuTemplateItem[]

export interface MenuPopupPosition {
  x: number
  y: number
}

export interface ContextMenuPopupOptions extends MenuPopupPosition {
  editor?: {
    translationEnabled?: boolean
    selectionText: string
    bufferedSelection?: { cut: boolean; formatted: boolean }
    spellcheckerEnabled: boolean
    copyParagraphNewlines?: 'double' | 'single'
  }
}

export type MenuPrewarm = 'settings' | 'themeSettings' | 'themePicker' | 'themeStudio' | 'history' | 'chat' | 'export'

// The menu snapshot carries a preparation hint only. It never exposes a
// callable action or uses the item label as a command identifier.
export const commandPrewarm: ReadonlyMap<string, MenuPrewarm> = new Map([
  ['file.preferences', 'settings'],
  ['customizeBottomRight', 'settings'],
  ['openThemeSettings', 'themeSettings'],
  ['previewThemes', 'themePicker'],
  ['previewLightThemes', 'themePicker'],
  ['previewDarkThemes', 'themePicker'],
  ['window.change-theme', 'themePicker'],
  ['createThemeFromCurrent', 'themeStudio'],
  ['openActiveThemeHistory', 'history'],
  ['openAiAssistant', 'chat'],
  ['file.export-file-html', 'export'],
  ['file.export-file-pdf', 'export'],
  ['file.export-file-pptx', 'export'],
  ['file.export-file-png', 'export'],
  ['file.export-file-window-png', 'export'],
  ['filePrintMenuItem', 'export']
])

export interface ApplicationMenuEntry {
  prewarm?: MenuPrewarm
  prewarmDistance?: number
  command: number
  label: string
  type: 'normal' | 'separator' | 'submenu' | 'checkbox' | 'radio'
  enabled: boolean
  checked: boolean
  accelerator?: string
  children?: ApplicationMenuEntry[]
}

export interface ApplicationMenuSnapshot {
  serial: number
  categories: Array<{ index: number; items: ApplicationMenuEntry[] }>
}

export interface ApplicationMenuCategory {
  index: number
  label: string
  enabled: boolean
}
