import type { TranslationLanguage, translationPlan } from '@shared/selectionTranslation'

interface Pair {
  sourceLanguage: string
  targetLanguage: string
}

interface TranslatorFactory {
  availability(pair: Pair): Promise<string>
  create(options: Pair & { signal: AbortSignal }): Promise<{
    translate(text: string, options: { signal: AbortSignal }): Promise<string>
    destroy(): void
  }>
}

const getFactory = () => (window as Window & { Translator?: TranslatorFactory }).Translator
const code = (language: TranslationLanguage) => language === 'zh-CN' ? 'zh' : language === 'zh-TW' ? 'zh-Hant' : language

export async function systemAvailability(source: TranslationLanguage, target: TranslationLanguage) {
  const factory = getFactory()
  if (!factory?.availability || !factory.create) return 'unavailable'
  return factory.availability({ sourceLanguage: code(source), targetLanguage: code(target) }).catch(() => 'unavailable')
}

export async function systemTranslation(source: TranslationLanguage, target: TranslationLanguage,
  plan: ReturnType<typeof translationPlan>, signal: AbortSignal, append: (value: string, progress: number) => void) {
  const factory = getFactory()
  if (!factory) throw new Error('unsupported')
  const translator = await factory.create({ sourceLanguage: code(source), targetLanguage: code(target), signal })
  let current = 0
  try {
    for (const segment of plan.segments) {
      signal.throwIfAborted()
      let value = segment.text
      if (segment.translate) {
        current++
        append('', current)
        value = await translator.translate(value, { signal })
        if (!value.trim()) throw new Error('invalidReply')
      }
      signal.throwIfAborted()
      append(value, current)
    }
  } finally {
    translator.destroy()
  }
}
