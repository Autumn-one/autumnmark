export type PptxAspectRatio = '16x9' | '16x10' | '4x3'

export type PptxHeadingSplitLevel = 1 | 2 | 3

export type PptxThemeId = 'light' | 'dark' | 'academic' | 'ocean'

export interface PptxRenderedDiagram {
  dataUrl: string
  width: number
  height: number
}

export interface PptxExportOptions {
  aspectRatio?: PptxAspectRatio
  headingLevel?: PptxHeadingSplitLevel
  theme?: PptxThemeId
  showSlideNumbers?: boolean
  includeFrontMatterCover?: boolean
  title?: string
  fontFamily?: string | null
  renderedDiagrams?: Record<string, PptxRenderedDiagram>
}

export const PPTX_DIAGRAM_LANGUAGES = new Set([
  'mermaid',
  'flowchart',
  'flow',
  'sequence',
  'vega-lite',
  'plantuml'
])

export function pptxDiagramBlockKey(lang: string, code: string): string {
  return `${lang.trim().toLowerCase()}\n${code.trim()}`
}
