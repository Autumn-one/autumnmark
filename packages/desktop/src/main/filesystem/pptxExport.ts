import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import PptxGenJS from 'pptxgenjs'
import type {
  PptxAspectRatio,
  PptxExportOptions,
  PptxRenderedDiagram,
  PptxThemeId
} from '@shared/types/pptxExport'
import {
  buildSlidesFromMarkdown,
  estimateBlockHeight,
  getSlideDimensions,
  type GithubAlertKind,
  type SlideBlock,
  type SlideDimensions,
  type SlideModel,
  type SlideTextRun
} from './pptxSlides'

interface PptxThemePalette {
  background: string
  coverBackground: string
  coverTitle: string
  coverSubtitle: string
  coverMeta: string
  sectionBackground: string
  sectionTitle: string
  sectionSubtitle: string
  title: string
  body: string
  muted: string
  accent: string
  divider: string
  codeBackground: string
  codeBorder: string
  codeText: string
  inlineCodeColor: string
  tableHeaderBackground: string
  tableHeaderText: string
  tableRowAlt: string
  tableRowBackground: string
  tableBorder: string
  quoteBackground: string
  quoteBar: string
  headingFont: string
  bodyFont: string
  codeFont: string
}

const THEMES: Record<PptxThemeId, PptxThemePalette> = {
  light: {
    background: 'FFFFFF',
    coverBackground: 'F8FAFC',
    coverTitle: '0F172A',
    coverSubtitle: '475569',
    coverMeta: '64748B',
    sectionBackground: 'F1F5F9',
    sectionTitle: '0F172A',
    sectionSubtitle: '475569',
    title: '0F172A',
    body: '1E293B',
    muted: '64748B',
    accent: '2563EB',
    divider: 'E2E8F0',
    codeBackground: 'F1F5F9',
    codeBorder: 'CBD5E1',
    codeText: '0F172A',
    inlineCodeColor: '1D4ED8',
    tableHeaderBackground: '1E293B',
    tableHeaderText: 'FFFFFF',
    tableRowAlt: 'F8FAFC',
    tableRowBackground: 'FFFFFF',
    tableBorder: 'CBD5E1',
    quoteBackground: 'F8FAFC',
    quoteBar: '2563EB',
    headingFont: 'Microsoft YaHei',
    bodyFont: 'Microsoft YaHei',
    codeFont: 'Consolas'
  },
  dark: {
    background: '0F172A',
    coverBackground: '020617',
    coverTitle: 'F8FAFC',
    coverSubtitle: 'CBD5E1',
    coverMeta: '94A3B8',
    sectionBackground: '1E293B',
    sectionTitle: 'F8FAFC',
    sectionSubtitle: 'CBD5E1',
    title: 'F8FAFC',
    body: 'E2E8F0',
    muted: '94A3B8',
    accent: '38BDF8',
    divider: '334155',
    codeBackground: '1E293B',
    codeBorder: '334155',
    codeText: 'E2E8F0',
    inlineCodeColor: '7DD3FC',
    tableHeaderBackground: '1E293B',
    tableHeaderText: 'F8FAFC',
    tableRowAlt: '162033',
    tableRowBackground: '0F172A',
    tableBorder: '334155',
    quoteBackground: '1E293B',
    quoteBar: '38BDF8',
    headingFont: 'Microsoft YaHei',
    bodyFont: 'Microsoft YaHei',
    codeFont: 'Consolas'
  },
  academic: {
    background: 'FDFBF7',
    coverBackground: 'F5F0E6',
    coverTitle: '1C1917',
    coverSubtitle: '57534E',
    coverMeta: '78716C',
    sectionBackground: 'F5F0E6',
    sectionTitle: '1C1917',
    sectionSubtitle: '57534E',
    title: '1C1917',
    body: '292524',
    muted: '78716C',
    accent: '991B1B',
    divider: 'D6D3D1',
    codeBackground: 'F5F5F4',
    codeBorder: 'D6D3D1',
    codeText: '1C1917',
    inlineCodeColor: '7F1D1D',
    tableHeaderBackground: '292524',
    tableHeaderText: 'FAFAF9',
    tableRowAlt: 'F5F5F4',
    tableRowBackground: 'FDFBF7',
    tableBorder: 'D6D3D1',
    quoteBackground: 'F5F0E6',
    quoteBar: '991B1B',
    headingFont: 'Georgia',
    bodyFont: 'Microsoft YaHei',
    codeFont: 'Consolas'
  },
  ocean: {
    background: 'FFFFFF',
    coverBackground: '0C4A6E',
    coverTitle: 'FFFFFF',
    coverSubtitle: 'BAE6FD',
    coverMeta: '7DD3FC',
    sectionBackground: '0369A1',
    sectionTitle: 'FFFFFF',
    sectionSubtitle: 'E0F2FE',
    title: '0C4A6E',
    body: '1E293B',
    muted: '64748B',
    accent: '0284C7',
    divider: 'BAE6FD',
    codeBackground: 'F0F9FF',
    codeBorder: 'BAE6FD',
    codeText: '0C4A6E',
    inlineCodeColor: '0369A1',
    tableHeaderBackground: '0369A1',
    tableHeaderText: 'FFFFFF',
    tableRowAlt: 'F0F9FF',
    tableRowBackground: 'FFFFFF',
    tableBorder: 'BAE6FD',
    quoteBackground: 'F0F9FF',
    quoteBar: '0284C7',
    headingFont: 'Microsoft YaHei',
    bodyFont: 'Microsoft YaHei',
    codeFont: 'Consolas'
  }
}

const ALERT_ACCENTS: Record<GithubAlertKind, { color: string; label: string }> = {
  NOTE: { color: '2563EB', label: 'NOTE' },
  TIP: { color: '16A34A', label: 'TIP' },
  IMPORTANT: { color: '7C3AED', label: 'IMPORTANT' },
  WARNING: { color: 'D97706', label: 'WARNING' },
  CAUTION: { color: 'DC2626', label: 'CAUTION' }
}

const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml'
}

interface ResolvedImage {
  dataUrl: string
  width: number
  height: number
}

function parsePngDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 24 || buf[0] !== 0x89 || buf[1] !== 0x50 || buf[2] !== 0x4e || buf[3] !== 0x47) {
    return null
  }
  const width = buf.readUInt32BE(16)
  const height = buf.readUInt32BE(20)
  return width > 0 && height > 0 ? { width, height } : null
}

function parseGifDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 10 || buf.toString('ascii', 0, 3) !== 'GIF') return null
  const width = buf.readUInt16LE(6)
  const height = buf.readUInt16LE(8)
  return width > 0 && height > 0 ? { width, height } : null
}

function parseJpegDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null
  let offset = 2
  while (offset + 9 < buf.length) {
    if (buf[offset] !== 0xff) {
      offset += 1
      continue
    }
    const marker = buf[offset + 1]
    if (marker === 0xd9 || marker === 0xda) break
    const segmentLen = buf.readUInt16BE(offset + 2)
    if (segmentLen < 2) break
    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf)
    if (isSof && offset + 8 < buf.length) {
      const height = buf.readUInt16BE(offset + 5)
      const width = buf.readUInt16BE(offset + 7)
      return width > 0 && height > 0 ? { width, height } : null
    }
    offset += 2 + segmentLen
  }
  return null
}

function parseSvgDimensions(buf: Buffer): { width: number; height: number } | null {
  const head = buf.toString('utf8', 0, Math.min(buf.length, 4096))
  const viewBox = /\bviewBox\s*=\s*["']\s*[\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)\s*["']/i.exec(head)
  if (viewBox) {
    const width = Number.parseFloat(viewBox[1])
    const height = Number.parseFloat(viewBox[2])
    if (width > 0 && height > 0) return { width, height }
  }
  const w = /\bwidth\s*=\s*["']([\d.]+)/i.exec(head)
  const h = /\bheight\s*=\s*["']([\d.]+)/i.exec(head)
  if (w && h) {
    const width = Number.parseFloat(w[1])
    const height = Number.parseFloat(h[1])
    if (width > 0 && height > 0) return { width, height }
  }
  return null
}

function measureImageBuffer(buf: Buffer, mime: string): { width: number; height: number } {
  if (mime === 'image/png') return parsePngDimensions(buf) ?? { width: 800, height: 600 }
  if (mime === 'image/jpeg') return parseJpegDimensions(buf) ?? { width: 800, height: 600 }
  if (mime === 'image/gif') return parseGifDimensions(buf) ?? { width: 800, height: 600 }
  if (mime === 'image/svg+xml') return parseSvgDimensions(buf) ?? { width: 800, height: 600 }
  return { width: 800, height: 600 }
}

const DATA_IMAGE_REG = /^data:(image\/[a-z0-9.+-]+)(?:;charset=[^;,]+)?(;base64)?,([\s\S]+)$/i

async function resolveSlideImage(
  src: string,
  documentPath?: string
): Promise<ResolvedImage | null> {
  const trimmed = src.trim()
  if (!trimmed) return null

  const dataMatch = DATA_IMAGE_REG.exec(trimmed)
  if (dataMatch) {
    const mime = dataMatch[1].toLowerCase()
    const isBase64 = Boolean(dataMatch[2])
    const payload = dataMatch[3]
    try {
      const buf = isBase64
        ? Buffer.from(payload, 'base64')
        : Buffer.from(decodeURIComponent(payload), 'utf8')
      const normalizedUrl = isBase64
        ? `data:${mime};base64,${payload}`
        : `data:${mime};base64,${buf.toString('base64')}`
      const { width, height } = measureImageBuffer(buf, mime)
      return { dataUrl: normalizedUrl, width, height }
    } catch {
      return null
    }
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return null
  }

  let localPath: string
  if (/^file:\/\//i.test(trimmed)) {
    try {
      localPath = fileURLToPath(trimmed)
    } catch {
      return null
    }
  } else {
    const decoded = (() => {
      try {
        return decodeURIComponent(trimmed)
      } catch {
        return trimmed
      }
    })()
    if (path.isAbsolute(decoded)) {
      localPath = decoded
    } else if (documentPath) {
      localPath = path.resolve(path.dirname(documentPath), decoded)
    } else {
      return null
    }
  }

  const ext = path.extname(localPath).toLowerCase()
  const mime = MIME_BY_EXT[ext]
  if (!mime) return null

  try {
    const buf = await readFile(localPath)
    const { width, height } = measureImageBuffer(buf, mime)
    return {
      dataUrl: `data:${mime};base64,${buf.toString('base64')}`,
      width,
      height
    }
  } catch {
    return null
  }
}

function isSafeHyperlink(href: string): boolean {
  return /^(?:https?:\/\/|mailto:)/i.test(href.trim())
}

function runsToPptxText(
  runs: SlideTextRun[],
  palette: PptxThemePalette,
  fontSize: number,
  extra: Partial<PptxGenJS.TextPropsOptions> = {}
): PptxGenJS.TextProps[] {
  return runs.map((run): PptxGenJS.TextProps => {
    const options: PptxGenJS.TextPropsOptions = {
      fontFace: run.code ? palette.codeFont : palette.bodyFont,
      fontSize: run.code ? Math.max(10, fontSize - 1) : fontSize,
      color: run.code ? palette.inlineCodeColor : palette.body,
      ...extra
    }
    if (run.bold) options.bold = true
    if (run.italic) options.italic = true
    if (run.strike) options.strike = true
    if (run.underline) options.underline = { style: 'sng' }
    if (run.href && isSafeHyperlink(run.href)) {
      options.color = palette.accent
      options.underline = { style: 'sng' }
      options.hyperlink = { url: run.href }
    }
    return { text: run.text, options }
  })
}

function fitWithinBox(
  naturalWidth: number,
  naturalHeight: number,
  maxWidth: number,
  maxHeight: number
): { w: number; h: number } {
  if (naturalWidth <= 0 || naturalHeight <= 0) {
    return { w: maxWidth, h: maxHeight }
  }
  const ratio = naturalWidth / naturalHeight
  let w = maxWidth
  let h = w / ratio
  if (h > maxHeight) {
    h = maxHeight
    w = h * ratio
  }
  return { w: Math.max(0.4, w), h: Math.max(0.4, h) }
}

function renderCoverSlide(
  pptx: PptxGenJS,
  slide: PptxGenJS.Slide,
  model: SlideModel,
  dims: SlideDimensions,
  palette: PptxThemePalette
): void {
  slide.background = { color: palette.coverBackground }

  slide.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 0.22,
    h: dims.height,
    fill: { color: palette.accent },
    line: { type: 'none' }
  })

  const titleFontSize = model.title.length > 48 ? 28 : model.title.length > 28 ? 32 : 38
  const titleY = dims.height * 0.3
  const titleH = Math.min(1.8, dims.height * 0.3)

  slide.addText(model.title, {
    x: 0.9,
    y: titleY,
    w: dims.width - 1.5,
    h: titleH,
    fontFace: palette.headingFont,
    fontSize: titleFontSize,
    bold: true,
    color: palette.coverTitle,
    valign: 'bottom',
    wrap: true
  })

  const barY = titleY + titleH + 0.16
  slide.addShape(pptx.ShapeType.rect, {
    x: 0.9,
    y: barY,
    w: 1.4,
    h: 0.06,
    fill: { color: palette.accent },
    line: { type: 'none' }
  })

  if (model.subtitle) {
    slide.addText(model.subtitle, {
      x: 0.9,
      y: barY + 0.24,
      w: dims.width - 1.6,
      h: 0.95,
      fontFace: palette.bodyFont,
      fontSize: 17,
      color: palette.coverSubtitle,
      valign: 'top',
      wrap: true
    })
  }

  if (model.meta && model.meta.length > 0) {
    slide.addText(model.meta.join('   ·   '), {
      x: 0.9,
      y: dims.height - 0.85,
      w: dims.width - 1.6,
      h: 0.4,
      fontFace: palette.bodyFont,
      fontSize: 13,
      color: palette.coverMeta,
      valign: 'middle'
    })
  }
}

function renderSectionSlide(
  pptx: PptxGenJS,
  slide: PptxGenJS.Slide,
  model: SlideModel,
  dims: SlideDimensions,
  palette: PptxThemePalette
): void {
  slide.background = { color: palette.sectionBackground }

  const barY = dims.height * 0.36
  slide.addShape(pptx.ShapeType.rect, {
    x: dims.marginX + 0.2,
    y: barY,
    w: 0.9,
    h: 0.07,
    fill: { color: palette.accent },
    line: { type: 'none' }
  })

  const titleFontSize = model.title.length > 42 ? 26 : 34
  slide.addText(model.title, {
    x: dims.marginX + 0.2,
    y: barY + 0.2,
    w: dims.contentWidth - 0.4,
    h: 1.25,
    fontFace: palette.headingFont,
    fontSize: titleFontSize,
    bold: true,
    color: palette.sectionTitle,
    valign: 'top',
    wrap: true
  })

  if (model.subtitle) {
    slide.addText(model.subtitle, {
      x: dims.marginX + 0.2,
      y: barY + 1.5,
      w: dims.contentWidth - 0.6,
      h: 0.9,
      fontFace: palette.bodyFont,
      fontSize: 16,
      color: palette.sectionSubtitle,
      valign: 'top',
      wrap: true
    })
  }
}

function addSlideFooter(
  slide: PptxGenJS.Slide,
  slideIndex: number,
  totalSlides: number,
  presentationTitle: string,
  dims: SlideDimensions,
  palette: PptxThemePalette,
  isSection: boolean
): void {
  const footerColor = isSection ? palette.sectionSubtitle : palette.muted
  const footerY = dims.height - 0.36
  if (presentationTitle) {
    slide.addText(presentationTitle, {
      x: dims.marginX,
      y: footerY,
      w: dims.contentWidth * 0.72,
      h: 0.25,
      fontFace: palette.bodyFont,
      fontSize: 9.5,
      color: footerColor,
      valign: 'middle',
      align: 'left'
    })
  }
  slide.addText(`${slideIndex} / ${totalSlides}`, {
    x: dims.width - dims.marginX - 1.2,
    y: footerY,
    w: 1.2,
    h: 0.25,
    fontFace: palette.bodyFont,
    fontSize: 9.5,
    color: footerColor,
    valign: 'middle',
    align: 'right'
  })
}

async function renderContentSlide(
  pptx: PptxGenJS,
  slide: PptxGenJS.Slide,
  model: SlideModel,
  dims: SlideDimensions,
  palette: PptxThemePalette,
  documentPath: string | undefined,
  renderedDiagrams: Record<string, PptxRenderedDiagram> | undefined
): Promise<void> {
  slide.background = { color: palette.background }

  const hasTitle = model.title.trim().length > 0
  if (hasTitle) {
    const titleSize = model.title.length > 44 ? 20 : 24
    const showPart = model.partIndex !== undefined && model.partTotal !== undefined && model.partTotal > 1
    const titleWidth = showPart ? dims.contentWidth - 0.95 : dims.contentWidth

    slide.addText(model.title, {
      x: dims.marginX,
      y: 0.34,
      w: titleWidth,
      h: 0.58,
      fontFace: palette.headingFont,
      fontSize: titleSize,
      bold: true,
      color: palette.title,
      valign: 'middle',
      wrap: true
    })

    if (showPart) {
      slide.addText(`${model.partIndex}/${model.partTotal}`, {
        x: dims.marginX + dims.contentWidth - 0.9,
        y: 0.34,
        w: 0.9,
        h: 0.58,
        fontFace: palette.bodyFont,
        fontSize: 12,
        color: palette.muted,
        align: 'right',
        valign: 'middle'
      })
    }

    slide.addShape(pptx.ShapeType.rect, {
      x: dims.marginX,
      y: 1.0,
      w: dims.contentWidth,
      h: 0.025,
      fill: { color: palette.divider },
      line: { type: 'none' }
    })
  }

  const startY = hasTitle ? dims.contentTop : 0.55
  const availableH = dims.height - startY - dims.contentBottom

  const rawHeights = model.blocks.map(block =>
    estimateBlockHeight(block, dims.contentWidth, availableH, renderedDiagrams)
  )
  const totalEstimated = rawHeights.reduce((sum, h) => sum + h, 0)
  const scale = totalEstimated > availableH && totalEstimated > 0 ? availableH / totalEstimated : 1

  let cursorY = startY

  for (let i = 0; i < model.blocks.length; i++) {
    const block = model.blocks[i]
    const allocatedH = Math.max(0.18, rawHeights[i] * scale)
    const remainingH = Math.max(0.2, dims.height - dims.contentBottom - cursorY)
    const blockH = Math.min(allocatedH, remainingH)

    await renderBlock(pptx, slide, block, {
      x: dims.marginX,
      y: cursorY,
      w: dims.contentWidth,
      h: blockH,
      palette,
      documentPath,
      renderedDiagrams
    })

    cursorY += blockH
  }
}

interface BlockRenderContext {
  x: number
  y: number
  w: number
  h: number
  palette: PptxThemePalette
  documentPath?: string
  renderedDiagrams?: Record<string, PptxRenderedDiagram>
}

async function renderBlock(
  pptx: PptxGenJS,
  slide: PptxGenJS.Slide,
  block: SlideBlock,
  ctx: BlockRenderContext
): Promise<void> {
  const { x, y, w, h, palette } = ctx

  switch (block.type) {
    case 'subheading': {
      const fontSize = block.level <= 3 ? 18 : 16
      slide.addText(
        runsToPptxText(block.runs.length > 0 ? block.runs : [{ text: block.text }], palette, fontSize, {
          fontFace: palette.headingFont,
          bold: true,
          color: palette.title
        }),
        {
          x,
          y,
          w,
          h: Math.max(0.32, h - 0.06),
          valign: 'top',
          margin: 0
        }
      )
      break
    }

    case 'paragraph': {
      slide.addText(runsToPptxText(block.runs, palette, 15.5), {
        x,
        y,
        w,
        h: Math.max(0.28, h - 0.08),
        valign: 'top',
        margin: 0,
        paraSpaceAfter: 4
      })
      break
    }

    case 'list': {
      const paragraphs: PptxGenJS.TextProps[] = []
      block.items.forEach((item, idx) => {
        const isLast = idx === block.items.length - 1
        const indentLevel = Math.min(item.level, 3)
        const basePara: Partial<PptxGenJS.TextPropsOptions> = {
          indentLevel,
          paraSpaceAfter: 5
        }

        if (item.checked !== undefined) {
          const box = item.checked ? '☑ ' : '☐ '
          const itemRuns = runsToPptxText([{ text: box, bold: true }, ...item.runs], palette, 15, {
            ...basePara
          })
          if (!isLast && itemRuns.length > 0) {
            itemRuns[itemRuns.length - 1].options = {
              ...itemRuns[itemRuns.length - 1].options,
              breakLine: true
            }
          }
          paragraphs.push(...itemRuns)
          return
        }

        const bullet: PptxGenJS.TextPropsOptions['bullet'] = item.ordered
          ? { type: 'number', numberStartAt: item.index, indent: 18 }
          : { indent: 18 }

        const itemRuns = runsToPptxText(item.runs, palette, 15, basePara)
        if (itemRuns.length > 0) {
          itemRuns[0].options = {
            ...itemRuns[0].options,
            bullet
          }
          if (!isLast) {
            itemRuns[itemRuns.length - 1].options = {
              ...itemRuns[itemRuns.length - 1].options,
              breakLine: true
            }
          }
          paragraphs.push(...itemRuns)
        }
      })

      if (paragraphs.length > 0) {
        slide.addText(paragraphs, {
          x,
          y,
          w,
          h: Math.max(0.32, h - 0.06),
          valign: 'top',
          margin: 2
        })
      }
      break
    }

    case 'blockquote': {
      const cardH = Math.max(0.45, h - 0.1)
      const alertInfo = block.alertKind ? ALERT_ACCENTS[block.alertKind] : undefined
      const barColor = alertInfo?.color ?? palette.quoteBar

      slide.addShape(pptx.ShapeType.rect, {
        x,
        y,
        w,
        h: cardH,
        fill: { color: palette.quoteBackground },
        line: { type: 'none' }
      })
      slide.addShape(pptx.ShapeType.rect, {
        x,
        y,
        w: 0.08,
        h: cardH,
        fill: { color: barColor },
        line: { type: 'none' }
      })

      const textRuns: PptxGenJS.TextProps[] = []
      if (alertInfo) {
        textRuns.push({
          text: alertInfo.label,
          options: {
            fontFace: palette.headingFont,
            fontSize: 12,
            bold: true,
            color: barColor,
            breakLine: true
          }
        })
      }
      textRuns.push(
        ...runsToPptxText(block.runs, palette, 14.5, {
          italic: !alertInfo,
          color: palette.body
        })
      )

      slide.addText(textRuns, {
        x: x + 0.22,
        y: y + 0.08,
        w: w - 0.34,
        h: Math.max(0.28, cardH - 0.16),
        valign: 'middle',
        margin: 0
      })
      break
    }

    case 'code': {
      const diagram = block.diagramKey ? ctx.renderedDiagrams?.[block.diagramKey] : undefined
      if (diagram) {
        const boxH = Math.max(0.8, h - 0.1)
        const fitted = fitWithinBox(diagram.width, diagram.height, w, boxH)
        slide.addImage({
          data: diagram.dataUrl,
          x: x + (w - fitted.w) / 2,
          y: y + (boxH - fitted.h) / 2,
          w: fitted.w,
          h: fitted.h
        })
        break
      }

      const cardH = Math.max(0.55, h - 0.1)
      slide.addShape(pptx.ShapeType.roundRect, {
        x,
        y,
        w,
        h: cardH,
        rectRadius: 0.06,
        fill: { color: palette.codeBackground },
        line: { color: palette.codeBorder, width: 0.75 }
      })

      let codeY = y + 0.08
      let codeH = cardH - 0.16
      if (block.lang) {
        slide.addText(block.lang.toUpperCase(), {
          x: x + 0.16,
          y: y + 0.05,
          w: w - 0.32,
          h: 0.2,
          fontFace: palette.codeFont,
          fontSize: 9,
          bold: true,
          color: palette.muted,
          align: 'right',
          margin: 0
        })
        codeY = y + 0.24
        codeH = Math.max(0.25, cardH - 0.3)
      }

      const lineCount = Math.max(1, block.text.split(/\r?\n/).length)
      const codeFontSize = lineCount > 14 ? 10 : lineCount > 9 ? 11 : 12
      slide.addText(block.text, {
        x: x + 0.16,
        y: codeY,
        w: w - 0.32,
        h: codeH,
        fontFace: palette.codeFont,
        fontSize: codeFontSize,
        color: palette.codeText,
        valign: 'top',
        margin: 0
      })
      break
    }

    case 'table': {
      const colCount = Math.max(1, block.headers.length)
      const colW = Array.from({ length: colCount }, () => w / colCount)
      const border = { type: 'solid' as const, color: palette.tableBorder, pt: 0.75 }

      const headerRow: PptxGenJS.TableCell[] = block.headers.map((cellRuns, colIdx) => {
        const align = block.align[colIdx] ?? 'left'
        return {
          text: runsToPptxText(cellRuns.length > 0 ? cellRuns : [{ text: '' }], palette, 13, {
            bold: true,
            color: palette.tableHeaderText
          }),
          options: {
            fill: { color: palette.tableHeaderBackground },
            color: palette.tableHeaderText,
            bold: true,
            align,
            valign: 'middle',
            border,
            margin: [4, 6, 4, 6]
          }
        }
      })

      const bodyRows: PptxGenJS.TableCell[][] = block.rows.map((row, rowIdx) => {
        const fillColor = rowIdx % 2 === 1 ? palette.tableRowAlt : palette.tableRowBackground
        return Array.from({ length: colCount }, (_, colIdx) => {
          const cellRuns = row[colIdx] ?? []
          const align = block.align[colIdx] ?? 'left'
          return {
            text: runsToPptxText(cellRuns.length > 0 ? cellRuns : [{ text: '' }], palette, 12.5),
            options: {
              fill: { color: fillColor },
              color: palette.body,
              align,
              valign: 'middle',
              border,
              margin: [4, 6, 4, 6]
            }
          }
        })
      })

      slide.addTable([headerRow, ...bodyRows], {
        x,
        y,
        w,
        colW,
        autoPage: false
      })
      break
    }

    case 'image': {
      const boxH = Math.max(0.8, h - 0.1)
      const resolved = await resolveSlideImage(block.src, ctx.documentPath)
      if (resolved) {
        const captionH = block.alt ? 0.24 : 0
        const imgMaxH = Math.max(0.5, boxH - captionH)
        const fitted = fitWithinBox(resolved.width, resolved.height, w, imgMaxH)
        const imgX = x + (w - fitted.w) / 2
        const imgY = y + (imgMaxH - fitted.h) / 2
        slide.addImage({
          data: resolved.dataUrl,
          x: imgX,
          y: imgY,
          w: fitted.w,
          h: fitted.h
        })
        if (block.alt) {
          slide.addText(block.alt, {
            x,
            y: imgY + fitted.h + 0.04,
            w,
            h: 0.22,
            fontFace: palette.bodyFont,
            fontSize: 10.5,
            italic: true,
            color: palette.muted,
            align: 'center',
            margin: 0
          })
        }
      } else {
        const label = block.alt || block.title || block.src
        slide.addShape(pptx.ShapeType.roundRect, {
          x,
          y,
          w,
          h: Math.min(1.0, boxH),
          rectRadius: 0.05,
          fill: { color: palette.codeBackground },
          line: { color: palette.codeBorder, width: 0.75, dashType: 'dash' }
        })
        slide.addText(`[Image: ${label}]`, {
          x: x + 0.15,
          y,
          w: w - 0.3,
          h: Math.min(1.0, boxH),
          fontFace: palette.bodyFont,
          fontSize: 12,
          italic: true,
          color: palette.muted,
          align: 'center',
          valign: 'middle'
        })
      }
      break
    }

    case 'math': {
      const cardH = Math.max(0.45, h - 0.1)
      slide.addShape(pptx.ShapeType.roundRect, {
        x,
        y,
        w,
        h: cardH,
        rectRadius: 0.05,
        fill: { color: palette.codeBackground },
        line: { color: palette.divider, width: 0.75 }
      })
      slide.addText(block.tex, {
        x: x + 0.2,
        y: y + 0.06,
        w: w - 0.4,
        h: Math.max(0.28, cardH - 0.12),
        fontFace: 'Cambria Math',
        fontSize: 14,
        color: palette.title,
        align: 'center',
        valign: 'middle'
      })
      break
    }

    case 'hr': {
      slide.addShape(pptx.ShapeType.rect, {
        x,
        y: y + 0.08,
        w,
        h: 0.02,
        fill: { color: palette.divider },
        line: { type: 'none' }
      })
      break
    }
  }
}

function layoutForAspectRatio(aspectRatio: PptxAspectRatio): string {
  if (aspectRatio === '4x3') return 'LAYOUT_4x3'
  if (aspectRatio === '16x10') return 'LAYOUT_16x10'
  return 'LAYOUT_16x9'
}

export async function renderExportPPTX(
  markdown: string,
  options: PptxExportOptions = {},
  documentPath?: string
): Promise<Buffer> {
  const aspectRatio: PptxAspectRatio = options.aspectRatio ?? '16x9'
  const themeId: PptxThemeId = options.theme ?? 'light'
  const basePalette = THEMES[themeId] ?? THEMES.light
  const palette: PptxThemePalette = options.fontFamily
    ? { ...basePalette, headingFont: options.fontFamily, bodyFont: options.fontFamily }
    : basePalette

  const dims = getSlideDimensions(aspectRatio)
  const slides = buildSlidesFromMarkdown(markdown, {
    headingLevel: options.headingLevel ?? 2,
    aspectRatio,
    includeFrontMatterCover: options.includeFrontMatterCover ?? true,
    fallbackTitle: options.title,
    renderedDiagrams: options.renderedDiagrams
  })

  const pptx = new PptxGenJS()
  pptx.layout = layoutForAspectRatio(aspectRatio)
  const presentationTitle = options.title || slides[0]?.title || 'Presentation'
  pptx.title = presentationTitle
  pptx.subject = 'Exported from AutumnMark'
  pptx.company = 'AutumnMark'

  const showSlideNumbers = options.showSlideNumbers ?? true
  const totalSlides = slides.length

  for (let i = 0; i < slides.length; i++) {
    const model = slides[i]
    const slide = pptx.addSlide()

    if (model.kind === 'cover') {
      renderCoverSlide(pptx, slide, model, dims, palette)
    } else if (model.kind === 'section') {
      renderSectionSlide(pptx, slide, model, dims, palette)
      if (showSlideNumbers) {
        addSlideFooter(slide, i + 1, totalSlides, presentationTitle, dims, palette, true)
      }
    } else {
      await renderContentSlide(
        pptx,
        slide,
        model,
        dims,
        palette,
        documentPath,
        options.renderedDiagrams
      )
      if (showSlideNumbers) {
        addSlideFooter(slide, i + 1, totalSlides, presentationTitle, dims, palette, false)
      }
    }

    if (model.notes.length > 0) {
      slide.addNotes(model.notes.join('\n\n'))
    }
  }

  const output = await pptx.write({ outputType: 'nodebuffer' })
  if (Buffer.isBuffer(output)) return output
  if (output instanceof Uint8Array) return Buffer.from(output)
  if (output instanceof ArrayBuffer) return Buffer.from(output)
  return Buffer.from(String(output), 'binary')
}
