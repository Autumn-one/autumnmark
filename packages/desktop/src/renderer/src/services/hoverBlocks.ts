import type { TState } from '@muyajs/core'
import katex from 'katex'

export const PREFETCH_LANGUAGE_LIMIT = 4
export const MAX_HOVER_BLOCKS = 80
const MAX_TEXT = 2048
const media = /!\[|<|am-image:|am3:|data:/i
const math = /\$[^$\n]+\$|\\[[(]/
let mathWarmed = false

// Exercise only bundled KaTeX fonts with a fixed expression. No user input,
// editor DOM, external resources or synchronous geometry reads in this slot.
function warmMathLayout(): void {
  if (mathWarmed || !document.body || !document.fonts || document.hidden) return
  mathWarmed = true
  const sample = document.createElement('div')
  sample.style.cssText = 'position:fixed;top:0;left:0;width:160px;height:50px;contain:strict;visibility:hidden;pointer-events:none'
  sample.inert = true
  sample.setAttribute('aria-hidden', 'true')
  katex.render('x^2 + y^2', sample)
  document.body.append(sample)
  const fallback = window.setTimeout(() => sample.remove(), 1000)
  requestAnimationFrame(() => {
    void document.fonts.ready.then(() => requestAnimationFrame(() => {
      window.clearTimeout(fallback)
      sample.remove()
    }))
  })
}

// Never speculate on part of a nested structure. Only entire top-level
// siblings can be omitted and then filled at activation without changing paths.
export function hoverBlocks(state: readonly TState[], allowTables = true): ReadonlySet<number> {
  const selected = new Set<number>()
  const languages = new Set<string>()
  const candidateLanguages = new Set<string>()
  let remaining = MAX_HOVER_BLOCKS
  let cost = 0
  function safeText(text: string) {
    if (text.length > MAX_TEXT || media.test(text)) return false
    if (!math.test(text)) return true
    warmMathLayout()
    return false
  }
  function safe(block: TState): boolean {
    if (++cost > remaining) return false
    switch (block.name) {
      case 'bullet-list':
      case 'order-list':
      case 'task-list':
      case 'list-item':
      case 'task-list-item':
      case 'block-quote':
        return block.children.length <= remaining - cost && block.children.every(safe)
      case 'code-block':
        if (block.text.length > MAX_TEXT || block.meta.lang.length > 64 ||
          /^(mermaid|vega-lite|flowchart|sequence|plantuml|excalidraw)\b/i.test(block.meta.lang)) return false
        if (block.meta.lang && !languages.has(block.meta.lang)) candidateLanguages.add(block.meta.lang)
        return languages.size + candidateLanguages.size <= PREFETCH_LANGUAGE_LIMIT
      case 'paragraph':
      case 'atx-heading':
      case 'setext-heading':
      case 'thematic-break':
        return safeText(block.text)
      case 'math-block':
        warmMathLayout()
        return false
      case 'table': {
        if (!allowTables || block.merges?.length || block.children.length > remaining - cost) return false
        cost += block.children.length
        let cells = 0
        let chars = 0
        for (const row of block.children) {
          if ((cells += row.children.length) > 80) return false
          for (const cell of row.children) {
            if ((chars += cell.text.length) > MAX_TEXT || !safeText(cell.text)) return false
          }
        }
        return true
      }
      default:
        return false
    }
  }
  // Bound the scan as well as the resulting tree. Only a complete, safe
  // subtree consumes construction budget or reserves a grammar.
  const limit = Math.min(state.length, MAX_HOVER_BLOCKS)
  for (let i = 0; i < limit && remaining > 0; i++) {
    cost = 0
    candidateLanguages.clear()
    if (!safe(state[i])) continue
    remaining -= cost
    for (const lang of candidateLanguages) languages.add(lang)
    selected.add(i)
  }
  return selected
}
