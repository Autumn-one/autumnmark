import emojis from '@muyajs/core/config/emojis'
import english from 'emojibase-data/en/compact.json'
import { symbolSets, type Category } from './symbols'
import chinese from 'emojibase-data/zh/compact.json'

export interface EmojiRequest {
  rect: { left: number; top: number; bottom: number }
  finish: (value?: string) => void
}

export function emojiTrigger(text: string, end: number) {
  return /(?:^|[^a-z0-9_/:])([/、](?:表情|emoji))$/iu.exec(text.slice(Math.max(0, end - 7), end))?.[1]
}

const normalize = (text: string) => text.replaceAll('\uFE0F', '').toLowerCase()

const synonyms: Record<string, string[]> = {
  '👍': ['点赞', '棒'], '❤️': ['爱心', '喜欢'], '😀': ['开心'], '😂': ['哈哈', '笑哭'],
  '🙏': ['感谢', '谢谢'], '🎉': ['庆祝', '恭喜'], '🔥': ['热门'], '💡': ['灵感']
}

interface Entry {
  emoji: string
  title: string
  category: Category
  labels: string[]
  keywords: string[]
}

function buildIndex() {
  const aliases = new Map(emojis.map(item => [normalize(item.emoji), item]))
  const names = new Map(english.map(item => [item.hexcode, item]))
  const entries: Entry[] = []
  const seen = new Set<string>()
  for (const item of chinese) {
    if (item.group == null || item.group === 2) continue
    const en = names.get(item.hexcode)
    const key = normalize(item.unicode)
    const legacy = aliases.get(key)
    seen.add(key)
    const labels = [item.label, en?.label ?? '', ...(legacy?.aliases ?? []), ...(synonyms[legacy?.emoji ?? item.unicode] ?? [])]
    const keywords = [...labels, ...item.tags ?? [], ...en?.tags ?? [], ...legacy?.tags ?? [],
      legacy?.description ?? ''].map(normalize)
    for (const variant of [item, ...item.skins ?? []]) {
      const name = variant === item ? legacy?.aliases[0] ?? en?.label
        : en?.skins?.find(skin => skin.hexcode === variant.hexcode)?.label
      const exact = [variant.unicode, variant.label, name ?? '', ...(variant === item ? labels : [])].map(normalize)
      entries.push({
        emoji: variant === item ? legacy?.emoji ?? item.unicode : variant.unicode,
        title: [variant.label, name].filter(Boolean).join(' · '),
        category: 'emoji', labels: exact, keywords: [...exact, ...keywords]
      })
    }
  }
  for (const item of emojis) {
    if (seen.has(normalize(item.emoji))) continue
    const labels = [item.emoji, ...item.aliases].map(normalize)
    entries.push({ emoji: item.emoji, category: 'emoji', title: item.description, labels,
      keywords: [...labels, ...item.tags, item.description].map(normalize) })
  }

  const symbols = new Map<string, Entry>()
  for (const category of ['marks', 'arrows', 'math'] as const) {
    const group = { marks: '标记 符号 图标 marks icons', arrows: '箭头 arrows', math: '数学 math' }[category]
    for (const [characters, description] of symbolSets[category]) {
      for (const emoji of characters) {
        const words = [...description.split(' '), ...group.split(' ')]
        const existing = symbols.get(emoji)
        if (existing) {
          existing.keywords.push(...words)
          continue
        }
        symbols.set(emoji, { emoji, category, title: emoji + ' · ' + description,
          labels: [emoji, ...description.split(' ')], keywords: [emoji, ...words] })
      }
    }
  }
  const characters = new Set(symbols.keys())
  return [...entries.filter(item => !characters.has(item.emoji)), ...symbols.values()]
}

let index: Entry[] | undefined

export function searchEmoji(input: string, category?: Category) {
  index ??= buildIndex()
  const entries = category ? index.filter(item => item.category === category) : index
  const query = normalize(input.trim()).replace(/^:|:$/g, '')
  if (!query) return entries
  const terms = query.split(/\s+/)
  const matches = entries.filter(item => terms.every(term => item.keywords.some(word => word.includes(term))))
  const rank = (item: Entry) => {
    if (item.emoji === query) return 5
    if (item.labels.includes(query)) return item.category === 'emoji' ? 3 : 4
    if (terms.every(term => item.keywords.includes(term))) return item.category === 'emoji' ? 1 : 2
    return 0
  }
  return matches.sort((a, b) => rank(b) - rank(a))
}
