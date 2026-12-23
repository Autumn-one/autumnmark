import { isFeaturedTheme } from 'common/theme'
import type { LocalTheme } from '@shared/localTheme'

const documents = import.meta.glob<string>('./samples/*.md', {
  eager: true,
  query: '?raw',
  import: 'default'
})

export function featuredSample(theme: string | LocalTheme | undefined, locale: string) {
  if (typeof theme !== 'string' || !isFeaturedTheme(theme)) return
  const language = locale.startsWith('zh') ? 'zh' : 'en'
  const markdown = documents[`./samples/${theme}.${language}.md`]
  if (!markdown) return
  const title = markdown.split('\n', 1)[0].slice(2).trim()
  return { filename: title + '.md', markdown }
}
