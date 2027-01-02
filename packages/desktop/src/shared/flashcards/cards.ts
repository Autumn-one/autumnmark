export const cardTypes = ['basic', 'single', 'multiple', 'cloze'] as const
export type CardType = typeof cardTypes[number]
export interface CardSource {
  documentId: string
  heading?: string
  quote?: string
  parentCardId?: string
}
export interface Flashcard {
  id: string
  type: CardType
  question: string
  options: { id: string; text: string }[]
  preserveOrder: boolean
  answers: string[]
  caseSensitive: boolean
  explanation: string
  external: boolean
  externalBasis: string
  sourceBasis: string
  sources: CardSource[]
}
export interface Deck {
  documentId: string
  cards: Flashcard[]
  progressSnapshot?: unknown
}

export function blankCard(type: CardType = 'basic'): Flashcard {
  return {
    id: crypto.randomUUID(), type, question: '', answers: [], options: [],
    preserveOrder: true, caseSensitive: false, explanation: '', external: false,
    externalBasis: '', sourceBasis: '', sources: []
  }
}

export const isChoice = (type: CardType) => type === 'single' || type === 'multiple'
export const normalize = (s: string) => s.replace(/\s+/gu, ' ').trim()

export const validId = (s: unknown): s is string => typeof s === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(s)
export const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export function cardProblem(card: Flashcard): string | undefined {
  if (!cardTypes.includes(card.type) || !card.question.trim() || !card.answers.length ||
    card.answers.some(a => !a.trim())) return 'incomplete'
  if (isChoice(card.type)) {
    const ids = new Set(card.options.map(o => o.id))
    const labels = new Set(card.options.map(o => normalize(o.text).toLowerCase()))
    if (ids.size < 2 || ids.size !== card.options.length || labels.size !== ids.size ||
      labels.has('') || ids.has('') || (card.type === 'single' && card.answers.length !== 1) ||
      new Set(card.answers).size !== card.answers.length || card.answers.some(a => !ids.has(a))) return 'invalidOptions'
  } else if (card.type === 'cloze') {
    if (card.question.split('___').length !== card.answers.length + 1) return 'invalidBlanks'
  } else if (card.answers.length !== 1) return 'incomplete'
  if (!card.external && card.externalBasis.trim()) return 'externalBlocked'
}

export function isCard(value: unknown): value is Flashcard {
  if (!record(value) || !validId(value.id) ||
    !['question', 'explanation', 'sourceBasis', 'externalBasis'].every(k => typeof value[k] === 'string') ||
    !['preserveOrder', 'caseSensitive', 'external'].every(k => typeof value[k] === 'boolean') ||
    !Array.isArray(value.answers) || !value.answers.every(a => typeof a === 'string') ||
    !Array.isArray(value.options) || !value.options.every(o => record(o) && typeof o.id === 'string' && typeof o.text === 'string') ||
    !Array.isArray(value.sources) || !value.sources.every(s => record(s) && validId(s.documentId) &&
      (s.parentCardId === undefined || validId(s.parentCardId)) &&
      (s.heading === undefined || typeof s.heading === 'string') &&
      (s.quote === undefined || typeof s.quote === 'string'))) return false
  return !cardProblem(value as unknown as Flashcard)
}

export function isDeck(value: unknown): value is Deck {
  return record(value) && validId(value.documentId) && Array.isArray(value.cards) &&
    value.cards.every(isCard) && new Set(value.cards.map(card => card.id)).size === value.cards.length
}
