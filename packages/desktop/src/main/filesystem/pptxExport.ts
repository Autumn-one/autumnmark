import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import PptxGenJS from 'pptxgenjs'
import { compactPreviewSource, diskImageInfo } from '@shared/diskImage'
import { parsePptxMarkdown } from '@shared/pptxMarkdown'
import { pptxImagePath, pptxLocalImageMime, pptxNativeMime } from '@shared/pptxImages'
import {
  contrastRatio,
  pickReadableInk,
  relativeLuminance,
  resolveCssColorHex,
  resolveRunFontSize,
  resolveSafeFontFace
} from '@shared/pptxInlineStyle'
import { decodeCompactImage } from './compactImage/codec'
import type {
  PptxAspectRatio,
  PptxCodeRun,
  PptxCodeTokenKind,
  PptxExportOptions,
  PptxRenderedDiagram,
  PptxThemeId
} from '@shared/types/pptxExport'
import {
  buildPptxSlides,
  computeContentSlideLayout,
  computeCoverSlideLayout,
  computeSectionSlideLayout,
  estimateBlockHeight,
  getSlideDimensions,
  resolveCodeBlockFontSize,
  type GithubAlertKind,
  type SlideBlock,
  type SlideDimensions,
  type SlideModel,
  type SlideTextRun
} from './pptxSlides'

interface PptxThemePalette {
  isDark: boolean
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
  inlineCodeBackground: string
  kbdBackground: string
  markBackground: string
  diffAddColor: string
  diffAddBackground: string
  diffDelColor: string
  diffDelBackground: string
  tableHeaderBackground: string
  tableHeaderText: string
  tableRowAlt: string
  tableRowBackground: string
  tableBorder: string
  quoteBackground: string
  quoteBar: string
  alertBackgrounds: Record<GithubAlertKind, string>
  alertAccents: Record<GithubAlertKind, string>
  syntax: Record<PptxCodeTokenKind, string>
  headingFont: string
  bodyFont: string
  codeFont: string
}

const LIGHT_ALERT_BACKGROUNDS: Record<GithubAlertKind, string> = {
  NOTE: 'EFF6FF',
  TIP: 'F0FDF4',
  IMPORTANT: 'F5F3FF',
  WARNING: 'FFFBEB',
  CAUTION: 'FEF2F2'
}

const LIGHT_ALERT_ACCENTS: Record<GithubAlertKind, string> = {
  NOTE: '2563EB',
  TIP: '16A34A',
  IMPORTANT: '7C3AED',
  WARNING: 'D97706',
  CAUTION: 'DC2626'
}

const DARK_ALERT_BACKGROUNDS: Record<GithubAlertKind, string> = {
  NOTE: '172554',
  TIP: '052E16',
  IMPORTANT: '2E1065',
  WARNING: '451A03',
  CAUTION: '450A0A'
}

const DARK_ALERT_ACCENTS: Record<GithubAlertKind, string> = {
  NOTE: '60A5FA',
  TIP: '4ADE80',
  IMPORTANT: 'C084FC',
  WARNING: 'FBBF24',
  CAUTION: 'F87171'
}

const LIGHT_SYNTAX: Record<PptxCodeTokenKind, string> = {
  comment: '64748B',
  punctuation: '475569',
  keyword: '7C3AED',
  string: '047857',
  number: 'B45309',
  function: '1D4ED8',
  operator: '334155',
  className: '0369A1',
  property: '0F766E',
  tag: 'BE123C',
  builtin: '9333EA',
  variable: 'C2410C',
  deleted: 'DC2626',
  inserted: '16A34A'
}

const DARK_SYNTAX: Record<PptxCodeTokenKind, string> = {
  comment: '94A3B8',
  punctuation: '94A3B8',
  keyword: 'C084FC',
  string: '4ADE80',
  number: 'FBBF24',
  function: '60A5FA',
  operator: 'CBD5E1',
  className: '38BDF8',
  property: '2DD4BF',
  tag: 'FB7185',
  builtin: 'A78BFA',
  variable: 'FB923C',
  deleted: 'F87171',
  inserted: '4ADE80'
}

const ACADEMIC_SYNTAX: Record<PptxCodeTokenKind, string> = {
  comment: '78716C',
  punctuation: '57534E',
  keyword: '991B1B',
  string: '166534',
  number: '9A3412',
  function: '1E40AF',
  operator: '44403C',
  className: '0F766E',
  property: '7E22CE',
  tag: '9F1239',
  builtin: '6B21A8',
  variable: 'B45309',
  deleted: 'B91C1C',
  inserted: '15803D'
}

const OCEAN_SYNTAX: Record<PptxCodeTokenKind, string> = {
  comment: '64748B',
  punctuation: '475569',
  keyword: '0369A1',
  string: '047857',
  number: 'B45309',
  function: '1D4ED8',
  operator: '0C4A6E',
  className: '0E7490',
  property: '6D28D9',
  tag: 'BE123C',
  builtin: '0284C7',
  variable: 'C2410C',
  deleted: 'DC2626',
  inserted: '16A34A'
}

const THEMES: Record<PptxThemeId, PptxThemePalette> = {
  light: {
    isDark: false,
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
    inlineCodeBackground: 'EEF2F6',
    kbdBackground: 'E2E8F0',
    markBackground: 'FEF08A',
    diffAddColor: '15803D',
    diffAddBackground: 'DCFCE7',
    diffDelColor: 'B91C1C',
    diffDelBackground: 'FEE2E2',
    tableHeaderBackground: '1E293B',
    tableHeaderText: 'FFFFFF',
    tableRowAlt: 'F8FAFC',
    tableRowBackground: 'FFFFFF',
    tableBorder: 'CBD5E1',
    quoteBackground: 'F8FAFC',
    quoteBar: '2563EB',
    alertBackgrounds: LIGHT_ALERT_BACKGROUNDS,
    alertAccents: LIGHT_ALERT_ACCENTS,
    syntax: LIGHT_SYNTAX,
    headingFont: 'Microsoft YaHei',
    bodyFont: 'Microsoft YaHei',
    codeFont: 'Consolas'
  },
  dark: {
    isDark: true,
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
    inlineCodeBackground: '1E293B',
    kbdBackground: '334155',
    markBackground: 'FACC15',
    diffAddColor: '86EFAC',
    diffAddBackground: '14532D',
    diffDelColor: 'FCA5A5',
    diffDelBackground: '7F1D1D',
    tableHeaderBackground: '1E293B',
    tableHeaderText: 'F8FAFC',
    tableRowAlt: '162033',
    tableRowBackground: '0F172A',
    tableBorder: '334155',
    quoteBackground: '1E293B',
    quoteBar: '38BDF8',
    alertBackgrounds: DARK_ALERT_BACKGROUNDS,
    alertAccents: DARK_ALERT_ACCENTS,
    syntax: DARK_SYNTAX,
    headingFont: 'Microsoft YaHei',
    bodyFont: 'Microsoft YaHei',
    codeFont: 'Consolas'
  },
  academic: {
    isDark: false,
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
    inlineCodeBackground: 'EFECE6',
    kbdBackground: 'E7E5E4',
    markBackground: 'FDE68A',
    diffAddColor: '15803D',
    diffAddBackground: 'DCFCE7',
    diffDelColor: 'B91C1C',
    diffDelBackground: 'FEE2E2',
    tableHeaderBackground: '292524',
    tableHeaderText: 'FAFAF9',
    tableRowAlt: 'F5F5F4',
    tableRowBackground: 'FDFBF7',
    tableBorder: 'D6D3D1',
    quoteBackground: 'F5F0E6',
    quoteBar: '991B1B',
    alertBackgrounds: LIGHT_ALERT_BACKGROUNDS,
    alertAccents: LIGHT_ALERT_ACCENTS,
    syntax: ACADEMIC_SYNTAX,
    headingFont: 'Georgia',
    bodyFont: 'Microsoft YaHei',
    codeFont: 'Consolas'
  },
  ocean: {
    isDark: false,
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
    inlineCodeBackground: 'E0F2FE',
    kbdBackground: 'BAE6FD',
    markBackground: 'FEF08A',
    diffAddColor: '15803D',
    diffAddBackground: 'DCFCE7',
    diffDelColor: 'B91C1C',
    diffDelBackground: 'FEE2E2',
    tableHeaderBackground: '0369A1',
    tableHeaderText: 'FFFFFF',
    tableRowAlt: 'F0F9FF',
    tableRowBackground: 'FFFFFF',
    tableBorder: 'BAE6FD',
    quoteBackground: 'F0F9FF',
    quoteBar: '0284C7',
    alertBackgrounds: LIGHT_ALERT_BACKGROUNDS,
    alertAccents: LIGHT_ALERT_ACCENTS,
    syntax: OCEAN_SYNTAX,
    headingFont: 'Microsoft YaHei',
    bodyFont: 'Microsoft YaHei',
    codeFont: 'Consolas'
  }
}

const ALERT_LABELS: Record<GithubAlertKind, string> = {
  NOTE: 'NOTE',
  TIP: 'TIP',
  IMPORTANT: 'IMPORTANT',
  WARNING: 'WARNING',
  CAUTION: 'CAUTION'
}

function parsePngDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 45 || buf.readUInt32BE(8) !== 13 || buf.toString('ascii', 12, 16) !== 'IHDR') return null
  const width = buf.readUInt32BE(16)
  const height = buf.readUInt32BE(20)
  if (!width || !height) return null
  // Some encoders pad the file after IEND. Only trust complete chunks, including their CRC fields.
  let hasPixels = false
  let offset = 33
  while (offset + 12 <= buf.length) {
    const length = buf.readUInt32BE(offset)
    const type = buf.toString('ascii', offset + 4, offset + 8)
    offset += 12 + length
    if (offset > buf.length) return null
    if (type === 'IDAT' && length) hasPixels = true
    if (type === 'IEND') return hasPixels && !length ? { width, height } : null
  }
  return null
}

function parseGifDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 20 || buf.at(-1) !== 0x3b) return null
  const width = buf.readUInt16LE(6)
  const height = buf.readUInt16LE(8)
  return width > 0 && height > 0 ? { width, height } : null
}

function parseJpegDimensions(buf: Buffer): { width: number; height: number } | null {
  if (!buf.includes(Buffer.from([0xff, 0xd9]))) return null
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

async function readSlideImage(src: string, documentPath?: string): Promise<Buffer | null> {
  const marker = compactPreviewSource(src) ?? src
  if (diskImageInfo(marker)) {
    const { readDiskImage } = await import('./diskImage')
    const parts: Buffer[] = []
    for await (const part of readDiskImage(marker)) parts.push(part)
    return Buffer.concat(parts)
  }
  if (src.startsWith('am3:')) return decodeCompactImage(src).bytes
  if (/^data:/i.test(src)) {
    const match = /^data:image\/[\w.+-]+(?:;[\w-]+=[\w.+%-]+)*;base64,([a-z0-9+/]+={0,2})$/i.exec(src)
    return match ? Buffer.from(match[1], 'base64') : null
  }
  if (!pptxLocalImageMime(src)) return null
  if (/^file:\/\//i.test(src)) return readFile(fileURLToPath(src))
  const decoded = pptxImagePath(src)
  if (path.isAbsolute(decoded)) return readFile(decoded)
  if (documentPath) return readFile(path.resolve(path.dirname(documentPath), decoded))
  return null
}

async function resolveSlideImages(
  sources: string[],
  renderedImages: PptxExportOptions['renderedImages'],
  documentPath?: string
) {
  const resolved = new Map<string, PptxRenderedDiagram>()
  for (const [index, src] of sources.entries()) {
    try {
      const prepared = renderedImages?.[index]
      if (prepared !== undefined && !prepared.startsWith('data:image/')) continue
      const bytes = await readSlideImage(prepared ?? src.trim(), documentPath)
      if (!bytes) continue
      const mime = pptxNativeMime(bytes)
      let dimensions
      if (mime === 'image/png') dimensions = parsePngDimensions(bytes)
      if (mime === 'image/jpeg') dimensions = parseJpegDimensions(bytes)
      if (mime === 'image/gif') dimensions = parseGifDimensions(bytes)
      if (!dimensions) continue
      resolved.set(src, { dataUrl: 'data:' + mime + ';base64,' + bytes.toString('base64'), ...dimensions })
    } catch {
      // A missing local file or a failed attachment checksum affects just this picture.
    }
  }
  return resolved
}

function isSafeHyperlink(href: string): boolean {
  return /^(?:https?:\/\/|mailto:)/i.test(href.trim())
}

interface RunRenderOptions {
  palette: PptxThemePalette
  fontSize: number
  fontScale?: number
  fontFace?: string
  color?: string
  bold?: boolean
  italic?: boolean
  surfaceBackground: string
  extra?: Partial<PptxGenJS.TextPropsOptions>
}

function resolveLinkColor(palette: PptxThemePalette, backgroundHex: string): string {
  if (contrastRatio(palette.accent, backgroundHex) >= 4.5) return palette.accent
  return relativeLuminance(backgroundHex) < 0.35 ? '7DD3FC' : '1D4ED8'
}

function resolveRunHighlight(run: SlideTextRun, palette: PptxThemePalette, surfaceBackground: string): string | undefined {
  if (run.backgroundColor !== undefined) {
    return resolveCssColorHex(run.backgroundColor, surfaceBackground)
  }
  if (run.mark) return palette.markBackground
  if (run.diff === 'add') return palette.diffAddBackground
  if (run.diff === 'del') return palette.diffDelBackground
  if (run.kbd) return palette.kbdBackground
  if (run.code) return palette.inlineCodeBackground
  return undefined
}

function resolveRunColor(
  run: SlideTextRun,
  palette: PptxThemePalette,
  baseColor: string,
  surfaceBackground: string,
  highlightHex: string | undefined
): string {
  const effectiveBg = highlightHex ?? surfaceBackground
  const explicit = resolveCssColorHex(run.color, effectiveBg)
  if (explicit) return explicit

  if (run.href && isSafeHyperlink(run.href)) {
    return resolveLinkColor(palette, effectiveBg)
  }
  if (run.diff === 'add') return palette.diffAddColor
  if (run.diff === 'del') return palette.diffDelColor
  if (run.code || run.kbd) {
    return pickReadableInk(effectiveBg, palette.inlineCodeColor, '0F172A', 'F8FAFC', 4.5)
  }
  if (highlightHex) {
    return pickReadableInk(highlightHex, baseColor, '0F172A', 'F8FAFC', 4.5)
  }
  return baseColor
}

function runsToPptxText(runs: SlideTextRun[], renderOpts: RunRenderOptions): PptxGenJS.TextProps[] {
  const { palette, fontSize, surfaceBackground, extra } = renderOpts
  const baseFontFace = renderOpts.fontFace ?? palette.bodyFont
  const baseColor = renderOpts.color ?? palette.body
  const fallbacks = { bodyFont: palette.bodyFont, codeFont: palette.codeFont }
  const out: PptxGenJS.TextProps[] = []

  const buildOptions = (run: SlideTextRun): PptxGenJS.TextPropsOptions => {
    const highlightHex = resolveRunHighlight(run, palette, surfaceBackground)
    const explicitFace = resolveSafeFontFace(run.fontFamily, fallbacks)
    const face = explicitFace ?? (run.code || run.kbd ? palette.codeFont : baseFontFace)
    const rawSize = run.fontSize
      ? resolveRunFontSize(run.fontSize, fontSize)
      : (run.code || run.kbd ? Math.max(9.5, fontSize - 1) : fontSize)
    const fontScale = renderOpts.fontScale ?? 1
    const size = fontScale < 1
      ? Math.max(7, Math.round(rawSize * fontScale * 10) / 10)
      : rawSize
    const color = resolveRunColor(run, palette, baseColor, surfaceBackground, highlightHex)

    const options: PptxGenJS.TextPropsOptions = {
      ...extra,
      fontFace: face,
      fontSize: size,
      color
    }
    if (run.bold || renderOpts.bold) options.bold = true
    if (run.italic || renderOpts.italic) options.italic = true
    if (run.strike) options.strike = true
    if (run.underline) options.underline = { style: 'sng' }
    if (run.subscript) options.subscript = true
    else if (run.superscript) options.superscript = true
    if (highlightHex) options.highlight = highlightHex
    if (run.href && isSafeHyperlink(run.href)) {
      options.underline = { style: 'sng' }
      options.hyperlink = { url: run.href }
    }
    return options
  }

  for (const run of runs) {
    // PptxGenJS does not convert standalone trailing '\n' strings into paragraph breaks.
    const parts = run.text.split('\n')
    for (let i = 0; i < parts.length; i++) {
      const piece = parts[i]
      if (i > 0) {
        const prev = out[out.length - 1]
        if (prev && !prev.options?.breakLine) {
          prev.options = { ...prev.options, breakLine: true }
        } else {
          out.push({ text: '', options: { ...buildOptions(run), breakLine: true } })
        }
      }
      if (piece.length > 0) {
        out.push({ text: piece, options: buildOptions(run) })
      }
    }
  }

  if (out.length === 0 && runs.length > 0) {
    out.push({ text: '', options: buildOptions(runs[0]) })
  }

  return out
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
  return { w, h }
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

  const layout = computeCoverSlideLayout(model, dims)
  const titleRuns = model.titleRuns && model.titleRuns.length > 0 ? model.titleRuns : [{ text: model.title }]
  const titleW = dims.width - 1.5

  slide.addText(
    runsToPptxText(titleRuns, {
      palette,
      fontSize: layout.titleFontSize,
      fontScale: layout.fontScale,
      fontFace: palette.headingFont,
      bold: true,
      color: palette.coverTitle,
      surfaceBackground: palette.coverBackground
    }),
    {
      x: 0.9,
      y: layout.titleY,
      w: titleW,
      h: layout.titleH,
      valign: layout.titleValign,
      margin: [2, 0, 2, 0],
      wrap: true
    }
  )

  slide.addShape(pptx.ShapeType.rect, {
    x: 0.9,
    y: layout.barY,
    w: 1.4,
    h: 0.06,
    fill: { color: palette.accent },
    line: { type: 'none' }
  })

  if (model.subtitle || (model.subtitleRuns && model.subtitleRuns.length > 0)) {
    const subtitleRuns = model.subtitleRuns && model.subtitleRuns.length > 0
      ? model.subtitleRuns
      : [{ text: model.subtitle ?? '' }]

    slide.addText(
      runsToPptxText(subtitleRuns, {
        palette,
        fontSize: 17,
        fontScale: layout.fontScale,
        fontFace: palette.bodyFont,
        color: palette.coverSubtitle,
        surfaceBackground: palette.coverBackground
      }),
      {
        x: 0.9,
        y: layout.subtitleY,
        w: dims.width - 1.6,
        h: layout.subtitleH,
        valign: 'top',
        margin: [2, 0, 2, 0],
        wrap: true
      }
    )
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

  const layout = computeSectionSlideLayout(model, dims)
  const titleRuns = model.titleRuns && model.titleRuns.length > 0 ? model.titleRuns : [{ text: model.title }]
  const titleW = dims.contentWidth - 0.4

  slide.addShape(pptx.ShapeType.rect, {
    x: dims.marginX + 0.2,
    y: layout.barY,
    w: 0.9,
    h: 0.07,
    fill: { color: palette.accent },
    line: { type: 'none' }
  })

  slide.addText(
    runsToPptxText(titleRuns, {
      palette,
      fontSize: layout.titleFontSize,
      fontScale: layout.fontScale,
      fontFace: palette.headingFont,
      bold: true,
      color: palette.sectionTitle,
      surfaceBackground: palette.sectionBackground
    }),
    {
      x: dims.marginX + 0.2,
      y: layout.titleY,
      w: titleW,
      h: layout.titleH,
      valign: 'top',
      margin: [2, 0, 2, 0],
      wrap: true
    }
  )

  if (model.subtitle || (model.subtitleRuns && model.subtitleRuns.length > 0)) {
    const subtitleRuns = model.subtitleRuns && model.subtitleRuns.length > 0
      ? model.subtitleRuns
      : [{ text: model.subtitle ?? '' }]

    slide.addText(
      runsToPptxText(subtitleRuns, {
        palette,
        fontSize: 16,
        fontScale: layout.fontScale,
        fontFace: palette.bodyFont,
        color: palette.sectionSubtitle,
        surfaceBackground: palette.sectionBackground
      }),
      {
        x: dims.marginX + 0.2,
        y: layout.subtitleY,
        w: dims.contentWidth - 0.6,
        h: layout.subtitleH,
        valign: 'top',
        margin: [2, 0, 2, 0],
        wrap: true
      }
    )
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

function renderContentSlide(
  pptx: PptxGenJS,
  slide: PptxGenJS.Slide,
  model: SlideModel,
  dims: SlideDimensions,
  palette: PptxThemePalette,
  renderedDiagrams: Record<string, PptxRenderedDiagram> | undefined
): void {
  slide.background = { color: palette.background }

  const showPart = model.partIndex !== undefined && model.partTotal !== undefined && model.partTotal > 1
  const layout = computeContentSlideLayout(model, dims, showPart)

  if (layout.hasTitle) {
    const titleRuns = model.titleRuns && model.titleRuns.length > 0 ? model.titleRuns : [{ text: model.title }]

    slide.addText(
      runsToPptxText(titleRuns, {
        palette,
        fontSize: layout.titleFontSize,
        fontScale: layout.titleFontScale,
        fontFace: palette.headingFont,
        bold: true,
        color: palette.title,
        surfaceBackground: palette.background
      }),
      {
        x: dims.marginX,
        y: layout.titleY,
        w: layout.titleWidth,
        h: layout.titleH,
        valign: layout.titleWrapped ? 'top' : 'middle',
        margin: [2, 0, 2, 0],
        wrap: true
      }
    )

    if (showPart) {
      slide.addText(`${model.partIndex}/${model.partTotal}`, {
        x: dims.marginX + dims.contentWidth - 0.9,
        y: layout.titleY,
        w: 0.9,
        h: Math.min(0.58, layout.titleH),
        fontFace: palette.bodyFont,
        fontSize: 12,
        color: palette.muted,
        align: 'right',
        valign: 'middle'
      })
    }

    slide.addShape(pptx.ShapeType.rect, {
      x: dims.marginX,
      y: layout.dividerY,
      w: dims.contentWidth,
      h: 0.025,
      fill: { color: palette.divider },
      line: { type: 'none' }
    })
  }

  const startY = layout.contentStartY
  const availableH = layout.availableH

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

    renderBlock(pptx, slide, block, {
      x: dims.marginX,
      y: cursorY,
      w: dims.contentWidth,
      h: blockH,
      palette,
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
  renderedDiagrams?: Record<string, PptxRenderedDiagram>
}

function highlightedCodeToPptxText(
  lines: PptxCodeRun[][],
  palette: PptxThemePalette,
  fontSize: number
): PptxGenJS.TextProps[] {
  const runs: PptxGenJS.TextProps[] = []
  lines.forEach((line, lineIdx) => {
    const isLastLine = lineIdx === lines.length - 1
    if (line.length === 0) {
      runs.push({
        text: '',
        options: {
          fontFace: palette.codeFont,
          fontSize,
          color: palette.codeText,
          ...(!isLastLine ? { breakLine: true } : {})
        }
      })
      return
    }
    line.forEach((token, tokenIdx) => {
      const isLastToken = tokenIdx === line.length - 1
      const options: PptxGenJS.TextPropsOptions = {
        fontFace: palette.codeFont,
        fontSize,
        color: token.kind ? palette.syntax[token.kind] : palette.codeText
      }
      if (token.kind === 'comment') options.italic = true
      if (isLastToken && !isLastLine) options.breakLine = true
      runs.push({ text: token.text, options })
    })
  })
  return runs
}

function renderBlock(
  pptx: PptxGenJS,
  slide: PptxGenJS.Slide,
  block: SlideBlock,
  ctx: BlockRenderContext
): void {
  const { x, y, w, h, palette } = ctx

  switch (block.type) {
    case 'subheading': {
      const fontSize = block.level <= 3 ? 18 : 16
      slide.addText(
        runsToPptxText(block.runs.length > 0 ? block.runs : [{ text: block.text }], {
          palette,
          fontSize,
          fontFace: palette.headingFont,
          bold: true,
          color: palette.title,
          surfaceBackground: palette.background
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
      slide.addText(
        runsToPptxText(block.runs, {
          palette,
          fontSize: 15.5,
          surfaceBackground: palette.background
        }),
        {
          x,
          y,
          w,
          h: Math.max(0.28, h - 0.08),
          valign: 'top',
          margin: 0,
          paraSpaceAfter: 4
        }
      )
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

        if (item.continuation) {
          const continuationRuns = runsToPptxText(item.runs, {
            palette,
            fontSize: 15,
            surfaceBackground: palette.background,
            extra: basePara
          })
          if (!isLast && continuationRuns.length > 0) {
            continuationRuns[continuationRuns.length - 1].options = {
              ...continuationRuns[continuationRuns.length - 1].options,
              breakLine: true
            }
          }
          paragraphs.push(...continuationRuns)
          return
        }

        if (item.checked !== undefined) {
          // Variation Selector-15 forces monochrome text presentation instead of a colorful emoji box.
          const checkboxRun: PptxGenJS.TextProps = {
            text: item.checked ? '☑\uFE0E ' : '☐ ',
            options: {
              ...basePara,
              fontFace: palette.bodyFont,
              fontSize: 15,
              bold: item.checked,
              color: item.checked ? palette.accent : palette.muted
            }
          }
          const contentRuns = runsToPptxText(item.runs, {
            palette,
            fontSize: 15,
            surfaceBackground: palette.background,
            extra: basePara
          })
          const itemRuns = [checkboxRun, ...contentRuns]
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

        const itemRuns = runsToPptxText(item.runs, {
          palette,
          fontSize: 15,
          surfaceBackground: palette.background,
          extra: basePara
        })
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
      const alertKind = block.alertKind
      const cardFill = alertKind ? palette.alertBackgrounds[alertKind] : palette.quoteBackground
      const barColor = alertKind ? palette.alertAccents[alertKind] : palette.quoteBar

      slide.addShape(pptx.ShapeType.rect, {
        x,
        y,
        w,
        h: cardH,
        fill: { color: cardFill },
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
      if (alertKind && !block.alertContinuation) {
        textRuns.push({
          text: ALERT_LABELS[alertKind],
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
        ...runsToPptxText(block.runs, {
          palette,
          fontSize: 14.5,
          italic: !alertKind,
          color: palette.body,
          surfaceBackground: cardFill
        })
      )

      slide.addText(textRuns, {
        x: x + 0.22,
        y: y + 0.1,
        w: w - 0.34,
        h: Math.max(0.28, cardH - 0.2),
        valign: 'top',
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

      const rawLines = block.text.split(/\r?\n/)
      const codeFontSize = block.fontSize ?? resolveCodeBlockFontSize(block.text, w)

      if (block.highlightedLines && block.highlightedLines.length === rawLines.length) {
        slide.addText(highlightedCodeToPptxText(block.highlightedLines, palette, codeFontSize), {
          x: x + 0.16,
          y: codeY,
          w: w - 0.32,
          h: codeH,
          valign: 'top',
          margin: 0
        })
      } else {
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
      }
      break
    }

    case 'table': {
      const colCount = Math.max(1, block.headers.length)
      const colW = Array.from({ length: colCount }, () => w / colCount)
      const border = { type: 'solid' as const, color: palette.tableBorder, pt: 0.75 }

      const headerRow: PptxGenJS.TableCell[] = block.headers.map((cellRuns, colIdx) => {
        const align = block.align[colIdx] ?? 'left'
        return {
          text: runsToPptxText(cellRuns.length > 0 ? cellRuns : [{ text: '' }], {
            palette,
            fontSize: 13,
            bold: true,
            color: palette.tableHeaderText,
            surfaceBackground: palette.tableHeaderBackground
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
            text: runsToPptxText(cellRuns.length > 0 ? cellRuns : [{ text: '' }], {
              palette,
              fontSize: 12.5,
              color: palette.body,
              surfaceBackground: fillColor
            }),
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
      const resolved = block.image
      if (resolved) {
        const captionH = block.alt ? 0.24 : 0
        const imgMaxH = Math.max(0.5, boxH - captionH)
        const fitted = fitWithinBox(resolved.width, resolved.height, w, imgMaxH)
        const imgX = x + (w - fitted.w) / 2
        const imgY = y + (imgMaxH - fitted.h) / 2
        slide.addImage({
          data: resolved.dataUrl,
          altText: block.alt,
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
        const label = block.alt || block.title || 'unavailable'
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
      if (block.image) {
        const { width, height, heightInches, dataUrl } = block.image
        const fitted = fitWithinBox(width, height, w, Math.min(heightInches, Math.max(0.01, h - 0.16)))
        slide.addImage({
          data: dataUrl,
          x: x + (w - fitted.w) / 2,
          y: y + (h - fitted.h) / 2,
          w: fitted.w,
          h: fitted.h,
          altText: block.tex
        })
        break
      }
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
  const safeCustomFont = resolveSafeFontFace(options.fontFamily, {
    bodyFont: basePalette.bodyFont,
    codeFont: basePalette.codeFont
  })
  const palette: PptxThemePalette = safeCustomFont
    ? { ...basePalette, headingFont: safeCustomFont, bodyFont: safeCustomFont }
    : basePalette

  const dims = getSlideDimensions(aspectRatio)
  const document = parsePptxMarkdown(markdown, options)
  const images = await resolveSlideImages(document.images, options.renderedImages, documentPath)
  const slides = buildPptxSlides(document, {
    images,
    headingLevel: options.headingLevel ?? 2,
    aspectRatio,
    includeFrontMatterCover: options.includeFrontMatterCover ?? true,
    fallbackTitle: options.title,
    renderedDiagrams: options.renderedDiagrams,
    renderedCode: options.renderedCode
  })

  const pptx = new PptxGenJS()
  pptx.layout = layoutForAspectRatio(aspectRatio)
  pptx.theme = { headFontFace: palette.headingFont, bodyFontFace: palette.bodyFont }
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
      renderContentSlide(
        pptx,
        slide,
        model,
        dims,
        palette,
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
