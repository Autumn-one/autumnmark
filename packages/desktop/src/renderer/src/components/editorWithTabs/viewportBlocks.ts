// Fold and tab controls are siblings of the Markdown blocks, but have no parser offset.
export function viewportBlocks(root: Element) {
  return root.querySelectorAll<HTMLElement>(
    ':scope > :not(.mu-fold-block-header, .mu-fold-block-footer, .mu-content-tabs-bar, .mu-content-tabs-end)'
  )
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
