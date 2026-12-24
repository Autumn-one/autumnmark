export interface FeaturedRelease {
  revision: number
  files: Record<string, string>
}

export interface FeaturedIndex {
  version: number
  themes: Record<string, FeaturedRelease>
}

export interface FeaturedPack {
  revision: number
  css: string
  media: Record<string, string>
}

export interface FeaturedStatus {
  installed: Record<string, number>
  updates: Record<string, number>
  offline: boolean
}

export const mediaReference = /url\(\s*['"]\.\/([\w/-]+\.(?:svg|webp|woff2|ttf))\?inline['"]\s*\)/g

export function embedFeaturedMedia(css: string, media: Record<string, string> = {}, prefix = ''): string {
  return css.replace(mediaReference, (_, name: string) => {
    const source = media[prefix + name]
    return source ? `url("${source}")` : 'none'
  })
}
