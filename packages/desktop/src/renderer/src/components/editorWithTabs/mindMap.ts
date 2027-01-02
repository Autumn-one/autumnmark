import type { TState } from '@muyajs/core'
import { parseInline } from '@muyajs/core/inline/parser/lexer'
import { tokensToPlainText } from '@muyajs/core/inline/projection'
import { projectMarkdownMedia } from '@muyajs/core/state/mediaProjection'
import { lexSourceBlocks } from '@muyajs/core/utils/marked/lexBlock'
import type { ILexOption, ListToken } from '@muyajs/core/utils/marked/types'

interface Heading {
  lvl: number | null
  content?: string
  slug?: string
}

export type MindMapDocument = {
  headings: readonly Heading[]
} & (
  | { kind: 'rendered'; blocks: readonly TState[] }
  | { kind: 'source'; markdown: string }
  | { kind: 'buffered'; markdown?: string }
)

export type MapDestination = { slug: string } | { path: number[] } | { line: number }

export interface MapNode {
  id: number
  label: string
  checked?: boolean
  destination?: MapDestination
  children: MapNode[]
}

export interface MindMapTree {
  root: MapNode
  count: number
  hasLists: boolean
  headings: Map<string, MapNode>
}

type AddListItem = (parent: MapNode, text: string, target: MapDestination, checked?: boolean) => MapNode

function renderedList(block: TState, path: number[], parent: MapNode, add: AddListItem): void {
  if (block.name !== 'order-list' && block.name !== 'bullet-list' && block.name !== 'task-list') return
  block.children.forEach((item, index) => {
    const itemPath = [...path, index]
    const paragraph = item.children.find(child => child.name === 'paragraph')
    const node = add(parent, paragraph?.text ?? '', { path: itemPath },
      item.name === 'task-list-item' ? item.meta.checked : undefined)
    item.children.forEach((child, i) => renderedList(child, [...itemPath, i], node, add))
  })
}

// Nested tokens have lost their indentation. Line counts still address the original CodeMirror document.
function lineBreaks(text: string): number {
  let n = 0
  for (let i = text.indexOf('\n'); i >= 0; i = text.indexOf('\n', i + 1)) n++
  return n
}

function sourceList(list: ListToken, line: number, parent: MapNode, add: AddListItem): void {
  for (const item of list.items) {
    const node = add(parent, item.text.split('\n', 1)[0] ?? '', { line }, item.task ? item.checked : undefined)
    let offset = 0
    let nestedLine = line
    for (const child of item.tokens) {
      const start = item.text.indexOf(child.raw.trimEnd(), offset)
      if (start < 0) continue
      nestedLine += lineBreaks(item.text.slice(offset, start))
      if (child.type === 'list') sourceList(child as ListToken, nestedLine, node, add)
      offset = start + child.raw.length
      nestedLine += lineBreaks(child.raw)
    }
    line += lineBreaks(item.raw)
  }
}

export function buildMindMap(
  doc: MindMapDocument, filename: string, options: ILexOption, includeLists: boolean
): MindMapTree {
  const root: MapNode = { id: 0, label: filename.replace(/\.[^.]+$/, '') || filename, children: [] }
  const headings = new Map<string, MapNode>()
  const stack = [{ level: 0, node: root }]
  let count = 0
  let hasLists = false
  let headingIndex = 0

  function addHeading(heading: Heading | undefined): void {
    if (!heading?.slug || !heading.lvl) return
    while (stack.length > 1 && stack[stack.length - 1].level >= heading.lvl) stack.pop()
    const node: MapNode = {
      id: ++count, label: heading.content?.trim() || '…', destination: { slug: heading.slug }, children: []
    }
    headings.set(heading.slug, node)
    stack[stack.length - 1].node.children.push(node)
    stack.push({ level: heading.lvl, node })
  }

  const add: AddListItem = (parent, text, destination, checked) => {
    const raw = projectMarkdownMedia(text)?.markdown ?? text
    const label = tokensToPlainText(parseInline(raw, { options })).trim() || '…'
    const node: MapNode = { id: ++count, label, checked, destination, children: [] }
    parent.children.push(node)
    return node
  }

  if (doc.kind === 'buffered' && doc.markdown === undefined) {
    doc.headings.forEach(addHeading)
  } else if (doc.kind === 'rendered') {
    doc.blocks.forEach((block, i) => {
      if (block.name === 'atx-heading' || block.name === 'setext-heading') {
        addHeading(doc.headings[headingIndex++])
      } else if (block.name === 'order-list' || block.name === 'bullet-list' || block.name === 'task-list') {
        hasLists = true
        if (includeLists) renderedList(block, [i], stack[stack.length - 1].node, add)
      }
    })
  } else {
    const source = doc.markdown ?? ''
    const markdown = projectMarkdownMedia(source)?.markdown ?? source
    const { tokens } = lexSourceBlocks(markdown, options)
    let at = 0
    let line = 0
    for (const token of tokens) {
      const start = markdown.indexOf(token.raw, at)
      if (start < 0) continue
      line += lineBreaks(markdown.slice(at, start))
      if (token.type === 'heading') addHeading(doc.headings[headingIndex++])
      if (token.type === 'list') {
        hasLists = true
        if (includeLists) sourceList(token as ListToken, line, stack[stack.length - 1].node, add)
      }
      at = start + token.raw.length
      line += lineBreaks(token.raw)
    }
  }
  const first = root.children[0]
  const singleTitle = root.children.length === 1 && first.destination && 'slug' in first.destination && doc.headings[0]?.lvl === 1
  return { root: singleTitle ? first : root, count, hasLists, headings }
}

export interface MapPosition {
  node: MapNode
  x: number
  y: number
  width: number
  depth: number
  side: number
  branch: number
  parent?: MapPosition
}

export interface MapLayout {
  nodes: MapPosition[]
  width: number
  height: number
  centerX: number
}

export function layoutMindMap(root: MapNode, collapsed: ReadonlySet<number>, compact: boolean): MapLayout {
  const nodes: MapPosition[] = []
  const spans = new Map<MapNode, number>()
  // Balance by the full subtree so folding a branch never sends a sibling to the other side.
  const measure = (node: MapNode): number => {
    let rows = 0
    let leaves = 0
    for (const child of node.children) {
      leaves += measure(child)
      rows += spans.get(child) ?? 0
    }
    spans.set(node, collapsed.has(node.id) || !rows ? 52 : rows)
    return leaves || 1
  }
  const branches = root.children
  const gap = branches.length <= 8 ? 48 : 12
  const groups = [0, 0]
  const weights = [0, 0]
  const sides = branches.map(node => {
    const side = compact || weights[0] <= weights[1] ? 0 : 1
    weights[side] += measure(node)
    if (groups[side]) groups[side] += gap
    groups[side] += spans.get(node) ?? 0
    return side
  })
  let left = 0
  let right = 0
  const place = (node: MapNode, depth: number, side: number, branch: number, y: number, parent?: MapPosition) => {
    let units = 0
    for (const ch of node.label) {
      units += ch.charCodeAt(0) > 0xff ? 1 : 0.61
      if (units >= 15) break
    }
    const font = depth === 0 ? 18 : depth === 1 ? 15 : 14
    const padding = (depth === 0 ? 44 : 30) + (node.checked === undefined ? 0 : 20)
    const width = Math.round(Math.min(compact ? 154 : 235, Math.max(86, units * font + padding)))
    const horizontal = compact ? 40 : 62
    const x = parent ? parent.x + side * (parent.width / 2 + horizontal + width / 2) : 0
    const position = { node, x, y, width, depth, side, branch, parent }
    nodes.push(position)
    left = Math.min(left, x - width / 2)
    right = Math.max(right, x + width / 2)
    return position
  }
  const center = place(root, 0, 1, 0, 0)
  const walk = (node: MapNode, top: number, parent: MapPosition, side: number, branch: number): void => {
    const pos = place(node, parent.depth + 1, side, branch, top + (spans.get(node) ?? 0) / 2, parent)
    if (collapsed.has(node.id)) return
    for (const child of node.children) {
      walk(child, top, pos, side, branch)
      top += spans.get(child) ?? 0
    }
  }
  const tops = groups.map(span => -span / 2)
  branches.forEach((node, i) => {
    const side = sides[i]
    walk(node, tops[side], center, side === 0 ? 1 : -1, i)
    tops[side] += (spans.get(node) ?? 0) + gap
  })
  return { nodes, width: right - left, height: Math.max(56, ...groups), centerX: (left + right) / 2 }
}
