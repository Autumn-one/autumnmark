import emojis from '@muyajs/core/config/emojis'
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

function buildIndex() {
  const names = new Map(chinese.map(item => [normalize(item.unicode), item]))
  return emojis.map(({ emoji, description, aliases, tags }) => {
    const local = names.get(normalize(emoji))
    const title = [local?.label, aliases[0]].filter(Boolean).join(' · ')
    const labels = [emoji, local?.label ?? '', ...aliases].map(normalize)
    const keywords = [...labels, description, ...tags, ...(local?.tags ?? []), ...(synonyms[emoji] ?? [])].map(normalize)
    return { emoji, title, labels, keywords }
  })
}

let index: ReturnType<typeof buildIndex> | undefined

export function searchEmoji(input: string) {
  const entries = index ??= buildIndex()
  const query = normalize(input.trim()).replace(/^:|:$/g, '')
  if (!query) return entries
  const terms = query.split(/\s+/)
  const matches = entries.filter(item => terms.every(term => item.keywords.some(word => word.includes(term))))
  const rank = (item: typeof entries[number]) => item.labels.includes(query) ? 2 : Number(item.keywords.includes(query))
  return matches.sort((a, b) => rank(b) - rank(a))
}
