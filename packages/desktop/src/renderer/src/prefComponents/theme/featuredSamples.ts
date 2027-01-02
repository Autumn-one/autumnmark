import { themePlugin, observePlugins } from '@shared/themePlugin'
import type { LocalTheme } from '@shared/localTheme'
import { glassTheme } from 'common/theme'

const documents = import.meta.glob<string>('./samples/*.md', {
  eager: true,
  query: '?raw',
  import: 'default'
})

const examples = new Set(Object.values(documents))
observePlugins(({ installed }) => {
  examples.clear()
  for (const example of Object.values(documents)) examples.add(example)
  for (const item of installed) {
    for (const sample of Object.values(item.options.samples ?? {})) examples.add(sample)
  }
})

export function isFeaturedSample(markdown: string): boolean {
  return examples.has(markdown)
}

export function featuredSample(theme: string | LocalTheme | undefined, locale: string) {
  if (typeof theme !== 'string') return
  const language = locale.startsWith('zh') ? 'zh' : 'en'
  // Sharing the manuscript preserves the reading position when comparing both glass palettes.
  const sample = glassTheme(theme) ? 'liquid-glass' : theme
  // Reading the plugin registry even before installation lets the current sample react without a theme ID change.
  const markdown = themePlugin(theme)?.options.samples?.[language] ?? documents[`./samples/${sample}.${language}.md`]
  if (!markdown) return
  const title = /^# (.+)$/m.exec(markdown)?.[1].trim()
  if (!title) return
  return { filename: title + '.md', markdown }
}
