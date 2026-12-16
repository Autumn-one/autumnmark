import { marked, type Tokens } from 'marked'
import { renderDiagramForExport, type IMuyaOptions } from '@muyajs/core'
import {
  PPTX_DIAGRAM_LANGUAGES,
  pptxDiagramBlockKey,
  type PptxRenderedDiagram,
  type PptxThemeId
} from '@shared/types/pptxExport'
import { expandDrawingPreviews } from '@/services/drawingPreviews'
import { serializeSvg } from './diagramExport'

const DIAGRAM_SCALE = 2
const MAX_DIAGRAM_PIXELS = 1.6e7

const DIAGRAM_BACKGROUND: Record<PptxThemeId, string> = {
  light: '#ffffff',
  dark: '#0f172a',
  academic: '#fdfbf7',
  ocean: '#ffffff'
}

const NEEDS_INLINE_STYLES = new Set(['flowchart', 'flow', 'sequence'])

function normalizeDiagramType(lang: string): string {
  const lower = lang.toLowerCase()
  return lower === 'flow' ? 'flowchart' : lower
}

async function svgToPngDataUrl(
  markup: string,
  width: number,
  height: number,
  background: string
): Promise<PptxRenderedDiagram> {
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Diagram SVG failed to load'))
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`
  })

  const scale = Math.min(DIAGRAM_SCALE, Math.sqrt(MAX_DIAGRAM_PIXELS / Math.max(1, width * height)))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))

  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not obtain 2D canvas context')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)

  return {
    dataUrl: canvas.toDataURL('image/png'),
    width: canvas.width,
    height: canvas.height
  }
}

async function renderDiagramToPng(
  lang: string,
  code: string,
  engineOptions: Partial<IMuyaOptions>,
  theme: PptxThemeId
): Promise<PptxRenderedDiagram | null> {
  const host = document.createElement('figure')
  host.className = 'mu-diagram-block'
  host.setAttribute('aria-hidden', 'true')
  host.style.cssText = 'position:fixed;left:-99999px;top:0;visibility:hidden'
  const target = document.createElement('div')
  target.className = 'mu-diagram-preview'
  host.appendChild(target)
  document.body.appendChild(host)

  try {
    const diagramType = normalizeDiagramType(lang)
    await renderDiagramForExport({
      type: diagramType,
      code,
      target,
      htmlLabels: false,
      mermaidTheme: theme === 'dark' ? 'dark' : (engineOptions.mermaidTheme ?? 'default'),
      vegaTheme: theme === 'dark' ? 'dark' : (engineOptions.vegaTheme ?? 'latimes'),
      plantumlServer: engineOptions.plantumlServer ?? 'https://www.plantuml.com/plantuml',
      sequenceTheme: (engineOptions.sequenceTheme as 'hand' | 'simple') ?? 'simple'
    })

    const svg = target.querySelector('svg')
    if (!svg) return null

    const background = DIAGRAM_BACKGROUND[theme] ?? '#ffffff'
    const serialized = serializeSvg(svg, {
      inlineStyles: NEEDS_INLINE_STYLES.has(lang.toLowerCase()),
      background
    })
    return await svgToPngDataUrl(serialized.markup, serialized.width, serialized.height, background)
  } catch {
    return null
  } finally {
    host.remove()
  }
}

/**
 * Prepare Markdown for native PPTX export: expand Excalidraw drawings into PNG data URLs
 * and rasterize diagram fences (Mermaid, Flowchart, Sequence, Vega-Lite) so slides show crisp visuals.
 */
export async function preparePptxExport(
  muya: { options: Partial<IMuyaOptions> },
  markdown: string,
  documentPath?: string | null,
  theme: PptxThemeId = 'light'
): Promise<{ markdown: string; renderedDiagrams: Record<string, PptxRenderedDiagram> }> {
  const expanded = await expandDrawingPreviews(markdown, documentPath)
  const renderedDiagrams: Record<string, PptxRenderedDiagram> = {}

  const tokens = marked.lexer(expanded, { gfm: true })
  const seen = new Set<string>()
  const jobs: Array<{ lang: string; code: string; key: string }> = []

  for (const token of tokens) {
    if (token.type !== 'code') continue
    const codeToken = token as Tokens.Code
    const lang = (codeToken.lang || '').trim().split(/\s+/)[0]?.toLowerCase() || ''
    if (!PPTX_DIAGRAM_LANGUAGES.has(lang)) continue
    const key = pptxDiagramBlockKey(lang, codeToken.text)
    if (seen.has(key)) continue
    seen.add(key)
    jobs.push({ lang, code: codeToken.text, key })
  }

  for (const job of jobs) {
    const rendered = await renderDiagramToPng(job.lang, job.code, muya.options, theme)
    if (rendered) {
      renderedDiagrams[job.key] = rendered
    }
  }

  return { markdown: expanded, renderedDiagrams }
}
