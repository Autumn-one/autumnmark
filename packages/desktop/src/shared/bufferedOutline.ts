import type { BufferedTextPosition } from './largeFile'
import type { ILexOption } from '@muyajs/core/utils/marked/types'
import type { ITocItem } from '@muyajs/core/state/getTOC'
import { headingLabel } from '@muyajs/core/state/getTOC'
import { getReferenceDefinition } from '@muyajs/core/inline/referenceDefinitions'
import { contentTabHeading, contentTabsMarker, findContentTabGroups, type IContentTabBlock } from '@muyajs/core/utils/contentTabs'
import { MARKDOWN_CONTEXT_CHECKPOINT_PAGES, MarkdownContextIndex, splitQuotePrefix } from './markdownContextIndex'

export interface BufferedOutlineHeading extends ITocItem {
  position: BufferedTextPosition
}

export interface BufferedOutlineStatus {
  fileId: string
  items: BufferedOutlineHeading[]
  scannedPages: number
  pageCount: number
  /** Edits are being indexed while the published items remain available to the sidebar. */
  updating?: boolean
  failed?: boolean
}

type HeadingSource = { position: BufferedTextPosition; text: string; level: number; atx: boolean }
type Paragraph = { position: BufferedTextPosition; text: string }
type OutlineCheckpoint = { start: number; tabBlocks: number; inContainer: boolean; paragraph?: Paragraph }

const atxHeading = /^ {0,3}(#{1,6})(?:[ \t]|$)/
const setextUnderline = /^ {0,3}(=+|-+)[ \t]*$/
const thematicBreak = /^ {0,3}(?:(?:\*[ \t]*){3,}|(?:_[ \t]*){3,}|(?:-[ \t]*){3,})$/
const listPrefix = /^ {0,3}(?:[*+-]|\d{1,9}[.)])(?:[ \t]+|$)/
const paragraphLimit = 64 * 1024

class OutlineAnchors {
  private readonly _used = new Set<string>()
  private readonly _nextSuffix = new Map<string, number>()
  private readonly _history: Array<{ base: string; anchor: string; previous?: number }> = []

  add(base: string): string {
    let anchor = base
    const previous = this._nextSuffix.get(base)
    if (this._used.has(anchor)) {
      let suffix = previous ?? 1
      do {
        anchor = `${base}-${suffix++}`
      } while (this._used.has(anchor))
      this._nextSuffix.set(base, suffix)
    }
    this._used.add(anchor)
    this._history.push({ base, anchor, previous })
    return anchor
  }

  truncate(length: number): void {
    while (this._history.length > length) {
      const entry = this._history.pop()
      if (!entry) break
      this._used.delete(entry.anchor)
      if (entry.previous === undefined) this._nextSuffix.delete(entry.base)
      else this._nextSuffix.set(entry.base, entry.previous)
    }
  }
}

/** Page coordinates address the edited, LF-normalized input. */
export class BufferedOutlineScanner {
  private readonly _context: MarkdownContextIndex
  private readonly _sources: HeadingSource[] = []
  private readonly _anchors = new OutlineAnchors()
  private readonly _checkpoints: OutlineCheckpoint[] = []
  private readonly _tabBlocks: Array<IContentTabBlock & { headingIndex?: number }> = []
  private _inContainer = false
  private _paragraph: Paragraph | undefined

  constructor(private readonly _options: ILexOption) {
    this._context = new MarkdownContextIndex((line, position, kind) => {
      if (kind === 'root') this._line(line, position)
      else {
        this._paragraph = undefined
        const text = kind === 'container' ? splitQuotePrefix(line).text.replace(listPrefix, '') : ''
        this._inContainer = !!text.trim() && !atxHeading.test(text) && !thematicBreak.test(text)
        const marker = contentTabsMarker(line)
        if (marker) this._tabBlocks.push({ marker })
      }
    }, _options.frontMatter !== false)
  }

  rewind(page: number): { page: number; start: number } {
    if (page >= this._context.pagesIndexed) return { page: this._context.pagesIndexed, start: this._sources.length }
    this._context.invalidateFrom(page)
    const resume = this._context.pagesIndexed
    const index = resume / MARKDOWN_CONTEXT_CHECKPOINT_PAGES
    const { start, paragraph, inContainer, tabBlocks } = this._checkpoints[index]
    this._checkpoints.length = index
    this._sources.length = start
    this._anchors.truncate(start)
    this._paragraph = paragraph
    this._inContainer = inContainer
    this._tabBlocks.length = tabBlocks
    return { page: resume, start }
  }

  addPages(pages: string[], final: boolean): { start: number; items: BufferedOutlineHeading[] } {
    const start = this._sources.length
    for (const [index, page] of pages.entries()) {
      if (this._context.pagesIndexed % MARKDOWN_CONTEXT_CHECKPOINT_PAGES === 0) {
        this._checkpoints.push({
          start: this._sources.length, tabBlocks: this._tabBlocks.length,
          inContainer: this._inContainer, paragraph: this._paragraph && { ...this._paragraph }
        })
      }
      this._context.addPage(page, final && index === pages.length - 1)
    }

    const items = this._project(start, new Map(), this._anchors)
    if (final) {
      const panels = new Map<number, string>()
      for (const group of findContentTabGroups(this._tabBlocks)) {
        for (const index of group.headings) {
          const panel = this._tabBlocks[index]
          if (panel.headingIndex !== undefined && panel.heading) panels.set(panel.headingIndex, panel.heading.source)
        }
      }
      if (!panels.size && !this._sources.some(heading => heading.text.includes('['))) return { start, items }
      const labels = new Map<string, { href: string; title: string }>()
      for (const text of this._context.referenceLines()) {
        const { label, info } = getReferenceDefinition({ text })
        if (label && info) labels.set(label, info)
      }
      return { start: 0, items: this._project(0, labels, new OutlineAnchors(), panels) }
    }
    return { start, items }
  }

  private _project(
    start: number, labels: Map<string, { href: string; title: string }>, anchors: OutlineAnchors,
    panels?: ReadonlyMap<number, string>
  ): BufferedOutlineHeading[] {
    return this._sources.slice(start).map(({ position, text, level, atx }, index) => {
      const label = headingLabel(panels?.get(start + index) ?? text, {
        profile: atx ? 'atx-heading' : 'setext-heading', labels, options: this._options
      }, new Set())
      const anchor = anchors.add(label.anchor)
      return { ...label, anchor, slug: `buffered-${anchor}`, lvl: level, position }
    })
  }

  private _line(line: string, position: BufferedTextPosition): void {
    const atx = atxHeading.exec(line)
    const paragraph = this._paragraph
    const underline = paragraph && setextUnderline.exec(line)
    if (atx) {
      this._inContainer = false
      const heading = contentTabHeading(line)
      if (heading) this._tabBlocks.push({ heading, headingIndex: this._sources.length })
      this._sources.push({ position, text: line, level: atx[1].length, atx: true })
      this._paragraph = undefined
    } else if (paragraph && underline) {
      this._sources.push({
        position: paragraph.position, text: paragraph.text, level: underline[1][0] === '=' ? 1 : 2, atx: false
      })
      this._paragraph = undefined
    } else if (thematicBreak.test(line)) {
      this._inContainer = false
      this._paragraph = undefined
    } else if (paragraph) {
      if (paragraph.text.length < paragraphLimit) paragraph.text += '\n' + line
    } else if (!this._inContainer && !/^(?: {4}| {0,3}\t)/.test(line)) {
      this._paragraph = { position, text: line }
    }
  }
}
