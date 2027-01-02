export type PptxAspectRatio = '16x9' | '16x10' | '4x3'

export type PptxHeadingSplitLevel = 1 | 2 | 3

export type PptxThemeId = 'light' | 'dark' | 'academic' | 'ocean'

export interface PptxRenderedDiagram {
  dataUrl: string
  width: number
  height: number
}

export interface PptxMathOptions {
  texMathDollars?: boolean
  texMathGfm?: boolean
  texMathSingleBackslash?: boolean
  texMathDoubleBackslash?: boolean
}

export interface PptxSyntaxOptions {
  highlightSyntax?: boolean
  superSubScript?: boolean
  inlineDiff?: boolean
}

export type PptxCodeTokenKind =
  | 'comment'
  | 'punctuation'
  | 'keyword'
  | 'string'
  | 'number'
  | 'function'
  | 'operator'
  | 'className'
  | 'property'
  | 'tag'
  | 'builtin'
  | 'variable'
  | 'deleted'
  | 'inserted'

export interface PptxCodeRun {
  text: string
  kind?: PptxCodeTokenKind
}

export interface PptxFormula {
  text: string
  image?: PptxRenderedDiagram & { heightInches: number }
}

export interface PptxMedia {
  mathOptions: PptxMathOptions
  syntaxOptions?: PptxSyntaxOptions
  renderedMath: Record<string, PptxFormula>
  // Index by first occurrence so a multi-megabyte data URL never becomes an IPC object key.
  renderedImages: Record<number, string>
  renderedDiagrams: Record<string, PptxRenderedDiagram>
  renderedCode?: Record<string, PptxCodeRun[][]>
}

export interface PptxExportOptions extends Partial<PptxMedia> {
  aspectRatio?: PptxAspectRatio
  headingLevel?: PptxHeadingSplitLevel
  theme?: PptxThemeId
  showSlideNumbers?: boolean
  includeFrontMatterCover?: boolean
  title?: string
  fontFamily?: string | null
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

export function pptxCodeBlockKey(lang: string, code: string): string {
  return `${lang.trim().toLowerCase()}\n${code}`
}
