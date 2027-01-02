import { Marked } from 'marked'
import type { UpdateReleaseNotes } from '@shared/types/ipc'
import { sanitize } from './dompurify'
import { webLink } from './updateAdvertisement'

export interface ReleaseNotesView {
  version: string
  html: string
  releaseUrl?: string
}

export function pickLocalizedReleaseNotes(notes: UpdateReleaseNotes, locale: string): string {
  const normalized = locale.trim().toLowerCase()
  const zh = notes.locales['zh-CN']?.trim() ?? ''
  const en = notes.locales.en?.trim() ?? ''
  if (normalized.startsWith('zh')) return zh || en
  return en || zh
}

export function renderReleaseNotes(notes: UpdateReleaseNotes, locale: string): ReleaseNotesView | null {
  const markdown = pickLocalizedReleaseNotes(notes, locale)
  if (!markdown) return null

  try {
    const parser = new Marked({
      renderer: {
        html: () => '',
        image({ text }) {
          const fallback = document.createElement('span')
          fallback.textContent = text
          return fallback.innerHTML
        }
      }
    })
    const template = document.createElement('template')
    template.innerHTML = sanitize(parser.parse(markdown, { async: false }), {
      ALLOWED_TAGS: [
        'a', 'p', 'br', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'em', 'strong', 'del',
        'blockquote', 'ul', 'ol', 'li', 'code', 'pre', 'table', 'thead', 'tbody', 'tr', 'th', 'td'
      ],
      ALLOWED_ATTR: ['href', 'title', 'start'],
      ALLOWED_URI_REGEXP: /^https?:\/\//i,
      ALLOW_DATA_ATTR: false,
      ALLOW_ARIA_ATTR: false
    })
    const root = template.content
    for (const anchor of root.querySelectorAll('a')) {
      const href = webLink(anchor.getAttribute('href') ?? '')
      if (!href) anchor.replaceWith(...anchor.childNodes)
    }

    const html = template.innerHTML.trim()
    if (!html) return null
    return {
      version: notes.version,
      html,
      releaseUrl: webLink(notes.releaseUrl)
    }
  } catch {
    return null
  }
}
