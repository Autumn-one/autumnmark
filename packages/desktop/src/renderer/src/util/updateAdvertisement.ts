import { Marked } from 'marked'
import type { UpdateAdvertisement } from '@shared/types/ipc'
import { sanitize } from './dompurify'

export interface AdvertisementView {
  title: string
  body: string
  link?: { label: string; href: string }
  expiresAt: number
}

export function webLink(value: string): string | undefined {
  const url = URL.parse(value)
  if (url && ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password) return url.href
}

export function renderAdvertisement(ad: UpdateAdvertisement): AdvertisementView | null {
  try {
    const images = new Map(Object.entries(ad.images))
    const parser = new Marked({
      renderer: {
        html: () => '',
        image({ href, text }) {
          // Never put an untrusted src in the HTML, even temporarily during sanitization.
          const data = images.get(href)
          if (typeof data === 'string' && /^data:image\/(png|jpeg|gif|webp|avif);base64,[a-z0-9+/]+=*$/i.test(data)) {
            images.delete(href)
            const image = document.createElement('img')
            image.src = data
            image.alt = text
            return image.outerHTML
          }
          const fallback = document.createElement('span')
          fallback.textContent = text
          return fallback.innerHTML
        }
      }
    })
    const template = document.createElement('template')
    template.innerHTML = sanitize(parser.parse(ad.markdown, { async: false }), {
      ALLOWED_TAGS: [
        'a', 'p', 'br', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'em', 'strong', 'del',
        'blockquote', 'ul', 'ol', 'li', 'code', 'pre', 'img', 'table', 'thead', 'tbody', 'tr', 'th', 'td'
      ],
      ALLOWED_ATTR: ['href', 'title', 'start', 'src', 'alt'],
      ALLOWED_URI_REGEXP: /^https?:\/\//i,
      ALLOW_DATA_ATTR: false,
      ALLOW_ARIA_ATTR: false
    })
    const root = template.content
    const heading = root.firstElementChild
    let title = ''
    if (heading?.matches('h1,h2,h3,h4,h5,h6') && !heading.querySelector('a,img')) {
      title = heading.textContent.trim()
      heading.remove()
    }
    for (const anchor of root.querySelectorAll('a')) {
      const href = webLink(anchor.getAttribute('href') ?? '')
      if (!href) anchor.replaceWith(...anchor.childNodes)
    }

    // With no blank line before the final link, Markdown nests it in the last list item.
    const last = root.lastElementChild
    const anchor = last?.querySelector<HTMLAnchorElement>(':scope > a:last-child, :scope > li:last-child > a:last-child')
    let link: AdvertisementView['link']
    if (anchor && anchor.textContent.trim() && !anchor.querySelector('img') &&
      !anchor.nextSibling?.textContent?.trim() &&
      (anchor.parentElement === last && !anchor.previousSibling ||
        anchor.parentElement === last?.lastElementChild && anchor.previousSibling?.textContent?.endsWith('\n'))) {
      link = { label: anchor.textContent.trim(), href: anchor.href }
      anchor.remove()
      if (!last?.hasChildNodes()) last?.remove()
    }
    const body = root.textContent?.trim() || root.querySelector('img') ? template.innerHTML.trim() : ''
    if (!title && !body && !link) return null
    return { title, body, link, expiresAt: ad.expiresAt }
  } catch {
    return null
  }
}
