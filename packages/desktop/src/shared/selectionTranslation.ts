export const translationLanguages = {
  'zh-CN': '简体中文', 'zh-TW': '繁體中文', en: 'English', ja: '日本語', ko: '한국어',
  fr: 'Français', de: 'Deutsch', es: 'Español', it: 'Italiano', pt: 'Português', ru: 'Русский',
  nl: 'Nederlands', tr: 'Türkçe'
}

export type TranslationLanguage = keyof typeof translationLanguages
export const translationLimit = 6000

export interface TranslationRequest {
  id: string
  profile: string
  language: TranslationLanguage
  text: string
}

export type TranslationEvent = { id: string } & (
  | { type: 'delta'; text: string }
  | { type: 'done' }
  | { type: 'error'; code: 'failed' | 'configure' | 'tooLong' }
)
