import {
  Setting, Brush, MagicStick, Edit, FolderOpened, Document, Picture, Operation, Cpu, ChatLineSquare
} from '@element-plus/icons-vue'

export const preferenceCategories = [
  { id: 'general', icon: Setting },
  { id: 'appearance', icon: Brush },
  { id: 'theme', icon: MagicStick },
  { id: 'editor', icon: Edit },
  { id: 'files', icon: FolderOpened },
  { id: 'markdown', icon: Document },
  { id: 'images', icon: Picture },
  { id: 'keybindings', icon: Operation },
  { id: 'ai', icon: Cpu },
  { id: 'translation', icon: ChatLineSquare }
] as const
export type PreferenceCategoryId = (typeof preferenceCategories)[number]['id']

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
