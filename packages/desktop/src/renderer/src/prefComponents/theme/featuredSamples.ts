import { isFeaturedTheme } from 'common/theme'
import type { LocalTheme } from '@shared/localTheme'

const documents = import.meta.glob<string>('./samples/*.md', {
  eager: true,
  query: '?raw',
  import: 'default'
})

const examples = new Set(Object.values(documents))

export function isFeaturedSample(markdown: string): boolean {
  return examples.has(markdown)
}

export function featuredSample(theme: string | LocalTheme | undefined, locale: string) {
  if (typeof theme !== 'string' || !isFeaturedTheme(theme)) return
  const language = locale.startsWith('zh') ? 'zh' : 'en'
  const markdown = documents[`./samples/${theme}.${language}.md`]
  if (!markdown) return
  const title = /^# (.+)$/m.exec(markdown)?.[1].trim()
  if (!title) return
  return { filename: title + '.md', markdown }
}
