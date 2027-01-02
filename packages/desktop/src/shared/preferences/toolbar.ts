import schema from './schema.json'

export const toolbarSizes = ['compact', 'standard', 'large', 'extraLarge'] as const
export type TopFormatToolbarSize = (typeof toolbarSizes)[number]
export const defaultToolbarSize: TopFormatToolbarSize = 'standard'
export const toolbarSizeOptions: ReadonlyArray<{
  value: TopFormatToolbarSize
  label: string
}> = [
  { value: 'compact', label: 'preferences.editor.layout.formatToolbar.sizeCompact' },
  { value: 'standard', label: 'preferences.editor.layout.formatToolbar.sizeStandard' },
  { value: 'large', label: 'preferences.editor.layout.formatToolbar.sizeLarge' },
  { value: 'extraLarge', label: 'preferences.editor.layout.formatToolbar.sizeExtraLarge' }
]

export function normalizeToolbarSize(size: unknown): TopFormatToolbarSize {
  return toolbarSizes.find((entry) => entry === size) ?? defaultToolbarSize
}

export const defaultToolbarItems = schema.topFormatToolbarItems.default
export const toolbarDefaultsVersion = 2
export const toolbarItems = [
  ...defaultToolbarItems, 'image', 'blockquote', 'pre', 'ul-bullet', 'ol-order', 'ul-task',
  'clear', 'inline_math', 'mark', 'u', 'hr'
]

// Older profiles persisted the full default layout even when the user never customized it.
const previousDefaults = [
  ['blockType', 'strong', 'em', 'del', 'link', 'table', 'footnote', 'color', 'font'],
  ['blockType', 'strong', 'em', 'del', 'link', 'symbols', 'table', 'footnote', 'color', 'font'],
  ['blockType', 'strong', 'em', 'del', 'inline_code', 'link', 'symbols', 'table', 'footnote', 'color', 'font'],
  ['blockType', 'strong', 'em', 'del', 'sup', 'sub', 'inline_code', 'link', 'symbols', 'table', 'footnote', 'color', 'font']
]

export function upgradeToolbarItems(items: string[], version = 0): string[] {
  if (version >= toolbarDefaultsVersion) return items
  const matches = (order: string[]) =>
    items.length === order.length && order.every((id, index) => items[index] === id)
  for (const order of previousDefaults) {
    const withDrawing = [...order]
    withDrawing.splice(order.indexOf('table') + 1, 0, 'diagrams')
    if ((version === 0 && matches(order)) || matches(withDrawing)) {
      withDrawing.splice(withDrawing.indexOf('diagrams') + 1, 0, 'extensions')
      return withDrawing
    }
  }
  return items
}

export function normalizeToolbarItems(items: unknown): string[] {
  if (!Array.isArray(items)) return [...defaultToolbarItems]
  const valid = items.filter((item): item is string => toolbarItems.includes(item))
  return items.length && !valid.length ? [...defaultToolbarItems] : [...new Set(valid)]
}
