import { caretAt, getNodeAndOffset, resolveEndpoint } from '@muyajs/core/selection/dom'

// Editor controls share the parent of Markdown blocks but have no parser offset.
export function viewportBlocks(root: Element) {
  const blocks = root.querySelectorAll<HTMLElement>(
    ':scope > :not(.mu-block-chrome, .mu-columns, .mu-kanban, .mu-fold-block-header, .mu-fold-block-footer, .mu-content-tabs-bar, .mu-content-tabs-end),' +
    ':scope > :is(.mu-columns, .mu-kanban) > :is(.mu-column, .mu-kanban-column) > :not(.mu-block-chrome)'
  )
  if (!root.classList.contains('mu-has-fold-blocks')) return blocks
  return Array.from(blocks, block => {
    const header = block.previousElementSibling
    return block.classList.contains('mu-fold-block-hidden') && header instanceof HTMLElement &&
      header.classList.contains('mu-fold-block-header') && !header.hidden ? header : block
  })
}

/** Share only within a single read phase, before any scroll adjustment or viewport replacement. */
export class BlockMeasurements {
  private readonly _rects = new Map<HTMLElement, DOMRectList>()

  rects(element: HTMLElement): DOMRectList {
    let rects = this._rects.get(element)
    if (!rects) {
      rects = element.getClientRects()
      this._rects.set(element, rects)
    }
    return rects
  }

  bounds(element: HTMLElement): DOMRect {
    const rects = this.rects(element)
    return rects.length === 1 ? rects[0] : element.getBoundingClientRect()
  }
}

/** Only laid-out blocks have ordered coordinates. Hidden blocks still occupy source indices. */
export function firstBlockBelow<T extends { element: HTMLElement }>(
  count: number, top: number, positionAt: (index: number) => T | undefined, measurements?: BlockMeasurements
): T | undefined {
  const probe = (start: number, end: number) => {
    for (let index = start; index < end; index++) {
      const position = positionAt(index)
      if (!position) continue
      const bounds = (measurements?.rects(position.element) ?? position.element.getClientRects())[0]
      if (bounds) return { index, position, bottom: bounds.bottom }
    }
  }
  let left = 0
  let right = count
  let result: T | undefined
  while (left < right) {
    const middle = Math.floor((left + right) / 2)
    const block = probe(middle, right)
    if (block && block.bottom <= top) left = block.index + 1
    else {
      if (block) result = block.position
      right = middle
    }
  }
  return result
}

function characterTop(content: HTMLElement, offset: number): number | undefined {
  const point = getNodeAndOffset(content, offset)
  if (!(point.node instanceof Text) || point.offset < 0 || point.offset > point.node.length) return
  const range = content.ownerDocument.createRange()
  range.setStart(point.node, point.offset)
  if (point.offset < point.node.length) range.setEnd(point.node, point.offset + 1)
  const rect = range.getClientRects()[0]
  if (rect?.height) return rect.top
}

// Short lines and wrapped prose can occupy very different heights for the same source length.
// Measure one character in both slices without moving the user's selection.
export function paragraphReadingPoint(block: HTMLElement, text: string, top: number) {
  const content = block.querySelector<HTMLElement>('.mu-paragraph-content')
  if (!content) return
  const bounds = content.getBoundingClientRect()
  if (top < bounds.top || top >= bounds.bottom) return
  const caret = caretAt(content.ownerDocument, bounds.left + bounds.width / 4, top + 8)
  if (!caret || !content.contains(caret.node)) return
  const point = resolveEndpoint(caret.node, caret.offset)
  if (!point || point.block.text !== text || point.offset >= text.length) return
  const y = characterTop(content, point.offset)
  if (y !== undefined) return { offset: point.offset, inset: y - top }
}

export function paragraphCharacterTop(block: HTMLElement, offset: number) {
  const content = block.querySelector<HTMLElement>('.mu-paragraph-content')
  if (content && offset >= 0) return characterTop(content, offset)
}

/** The retained boundary is a block index in the old slice, exclusive at the trailing edge. */
export function measureScrollBuffer(
  blocks: readonly { index: number; element: HTMLElement }[], count: number,
  top: number, height: number, direction: number
) {
  const forward = direction > 0
  const bottom = top + height
  const first = blocks.find(block => block.element.getClientRects().length)
  if (!first) return
  let end = blocks.length - 1
  while (end > 0 && !blocks[end].element.getClientRects().length) end--
  const last = blocks[end]
  const above = top - first.element.getBoundingClientRect().top
  const below = last.element.getBoundingClientRect().bottom - bottom
  const far = forward ? above : below
  let boundary = forward ? 0 : count
  // Reclaim in batches so reversing direction does not immediately rebuild the discarded edge.
  if (far > 2.5 * height || count > 96) {
    const keep = 1.5 * height
    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[forward ? i : blocks.length - 1 - i]
      const bounds = block.element.getClientRects()[0]
      if (!bounds) continue
      if (forward ? bounds.bottom > top - keep : bounds.top < bottom + keep) break
      boundary = forward ? block.index + 1 : block.index
    }
  }
  return { boundary, remaining: forward ? below : above }
}
