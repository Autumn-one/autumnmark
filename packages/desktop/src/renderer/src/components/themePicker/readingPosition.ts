function readingBlock(container: Element, top: number, bottom: number): Element | undefined {
  let focus = window.getSelection()?.focusNode
  if (focus && container.contains(focus)) {
    while (focus && focus !== container && focus.parentNode !== container) focus = focus.parentNode
    if (focus instanceof Element && focus !== container) {
      const bounds = focus.getBoundingClientRect()
      if (bounds.bottom > top && bounds.top < bottom) return focus
    }
  }

  const middle = (top + bottom) / 2
  const blocks = container.children
  let start = 0
  let end = blocks.length
  while (start < end) {
    const index = Math.floor((start + end) / 2)
    if (blocks[index].getBoundingClientRect().bottom < middle) start = index + 1
    else end = index
  }
  return blocks[start]
}

export function rememberReadingPosition(): () => void {
  const anchors: Array<() => void> = []
  for (const editor of document.querySelectorAll<HTMLElement>('.editor-component.mu-editor')) {
    if (!editor.scrollTop || !editor.clientHeight) continue
    const container = editor.querySelector('.mu-container')
    if (!container) continue
    const { top, bottom } = editor.getBoundingClientRect()
    const block = readingBlock(container, top, bottom)
    if (!block) continue
    const y = block.getBoundingClientRect().top
    anchors.push(() => {
      if (editor.contains(block)) editor.scrollTop += block.getBoundingClientRect().top - y
    })
  }
  return () => {
    for (const restore of anchors) restore()
  }
}
