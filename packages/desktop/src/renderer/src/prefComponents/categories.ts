import {
  Settings, WindowLayout, Palette, Pencil, Folder, Sync, MarkdownFile, ImageFile, Keyboard, Chip, Book, Languages, Heart
} from './icons'

export const preferenceCategories = [
  { id: 'general', icon: Settings },
  { id: 'appearance', icon: WindowLayout },
  { id: 'theme', icon: Palette },
  { id: 'editor', icon: Pencil },
  { id: 'files', icon: Folder },
  { id: 'sync', icon: Sync },
  { id: 'markdown', icon: MarkdownFile },
  { id: 'images', icon: ImageFile },
  { id: 'keybindings', icon: Keyboard },
  { id: 'ai', icon: Chip },
  { id: 'study', icon: Book },
  { id: 'translation', icon: Languages },
  { id: 'license', icon: Heart }
] as const
export type PreferenceCategoryId = (typeof preferenceCategories)[number]['id']

export const categoryAvailable = (_id: PreferenceCategoryId): boolean => true

export const generalGroups: Partial<Record<PreferenceCategoryId, readonly string[]>> = {
  general: ['language', 'updates', 'recovery', 'opening', 'navigation', 'outline'],
  appearance: ['windowAppearance'],
  files: ['save', 'versions', 'pandoc']
}
export const editorGroups: Partial<Record<PreferenceCategoryId, readonly string[]>> = {
  appearance: ['typography'],
  editor: ['layout', 'code', 'display', 'writing', 'hints'],
  files: ['files']
}
