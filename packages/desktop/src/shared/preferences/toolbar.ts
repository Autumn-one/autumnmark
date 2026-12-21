import schema from './schema.json'

export const defaultToolbarItems = schema.topFormatToolbarItems.default
export const toolbarItems = [
  ...defaultToolbarItems, 'image', 'blockquote', 'pre', 'ul-bullet', 'ol-order', 'ul-task',
  'clear', 'inline_math', 'mark', 'u', 'hr'
]

export function normalizeToolbarItems(items: unknown): string[] {
  if (!Array.isArray(items)) return [...defaultToolbarItems]
  const valid = items.filter((item): item is string => toolbarItems.includes(item))
  return items.length && !valid.length ? [...defaultToolbarItems] : [...new Set(valid)]
}
