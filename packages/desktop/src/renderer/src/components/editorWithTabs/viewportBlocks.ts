// Fold and tab controls are siblings of the Markdown blocks, but have no parser offset.
export function viewportBlocks(root: Element) {
  const blocks = root.querySelectorAll<HTMLElement>(
    ':scope > :not(.mu-fold-block-header, .mu-fold-block-footer, .mu-content-tabs-bar, .mu-content-tabs-end)'
  )
  if (!root.classList.contains('mu-has-fold-blocks')) return blocks
  return Array.from(blocks, block => {
    const header = block.previousElementSibling
    return block.classList.contains('mu-fold-block-hidden') && header instanceof HTMLElement &&
      header.classList.contains('mu-fold-block-header') && !header.hidden ? header : block
  })
}

/** Only laid-out blocks have ordered coordinates. Hidden blocks still occupy source indices. */
export function firstBlockBelow<T extends { element: HTMLElement }>(
  count: number, top: number, positionAt: (index: number) => T | undefined
): T | undefined {
  const probe = (start: number, end: number) => {
    for (let index = start; index < end; index++) {
      const position = positionAt(index)
      const bounds = position?.element.getClientRects()[0]
      if (position && bounds) return { index, position, bottom: bounds.bottom }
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
