import { SelectionType, type InlineStyleProperty, type Muya, type TInlineStyleSelection } from '@muyajs/core'

export const toolbarBlockTypes = [
  ['paragraph', 'paragraph'],
  ['heading 1', 'heading1'],
  ['heading 2', 'heading2'],
  ['heading 3', 'heading3'],
  ['heading 4', 'heading4'],
  ['heading 5', 'heading5'],
  ['heading 6', 'heading6'],
  ['blockquote', 'quoteBlock'],
  ['ul-bullet', 'bulletList'],
  ['ol-order', 'orderedList'],
  ['ul-task', 'taskList'],
  ['pre', 'codeFences']
] as const

type BlockType = typeof toolbarBlockTypes[number][0]
type InlineFormat = 'strong' | 'em' | 'del' | 'link' | 'inline_code' | 'inline_math' | 'mark' | 'u' | 'clear'

export type ToolbarAction =
  | { kind: 'symbol'; value: string }
  | { kind: 'hr' }
  | { kind: 'image' }
  | { kind: 'footnote' }
  | { kind: 'table'; rows: number; columns: number }
  | { kind: 'block'; type: BlockType }
  | { kind: 'format'; type: InlineFormat }
  | { kind: 'style'; property: InlineStyleProperty; value: string | null }

export interface ToolbarState {
  block: BlockType | null
  blockTypes: readonly BlockType[]
  formats: readonly string[]
  explicit: boolean
  single: boolean
  hr: boolean
  inline: boolean
  symbols: boolean
  image: boolean
  link: boolean
  footnote: boolean
  table: boolean
  styles: TInlineStyleSelection | null
}

const typesByBlock: Readonly<Record<string, BlockType>> = {
  'block-quote': 'blockquote',
  'bullet-list': 'ul-bullet',
  'order-list': 'ol-order',
  'task-list': 'ul-task',
  'code-block': 'pre'
}
const blockTypes = toolbarBlockTypes.map(([type]) => type)
const wrapperTypes: readonly BlockType[] = ['blockquote', 'ul-bullet', 'ol-order', 'ul-task', 'pre']
const inlineLeaves = new Set(['paragraph.content', 'atxheading.content', 'setextheading.content', 'table.cell.content'])
const isHeadingType = (type: BlockType) => type.startsWith('heading ')

function readToolbarContext(muya: Muya) {
  if (!muya.canMutate || muya.editor.isComposing) return null
  const selection = muya.getSelection()
  if (selection?.kind !== SelectionType.TEXT) return null
  const { anchorBlock, focusBlock, affiliation, isCollapsed, isSelectionInSameBlock, formats } = selection.context
  const inline = inlineLeaves.has(anchorBlock.blockName) && inlineLeaves.has(focusBlock.blockName)
  const inTable = affiliation.some(entry => entry.blockName === 'table')
  const sameRoot = selection.anchor.path[0] === selection.focus.path[0]
  const ancestors = [...affiliation].reverse()
  const heading = ancestors.find(entry => /^h[1-6]$/.test(entry.type))
  const container = ancestors.find(entry => typesByBlock[entry.blockName])
  const block = heading
    ? blockTypes[Number(heading.type[1])]
    : container ? typesByBlock[container.blockName] : sameRoot && inline && !inTable ? 'paragraph' : null
  let availableTypes: readonly BlockType[] = []
  if (block === 'pre') {
    availableTypes = ['paragraph', 'pre']
  } else if (inline && !inTable) {
    const blockOperations = isSelectionInSameBlock
      ? blockTypes.filter(type => type === block || type === 'paragraph' || muya.canConvertParagraph(type))
      : sameRoot ? [] : wrapperTypes
    if (isCollapsed) {
      availableTypes = blockOperations
    } else {
      const canMakeHeading = muya.canMakeHeadingFromSelection(selection)
      availableTypes = blockTypes.filter(type => isHeadingType(type) ? canMakeHeading : blockOperations.includes(type))
    }
  }
  const inlineBlock = inline && isCollapsed ? muya.getInlineBlockSelection(anchorBlock) : null
  const canFormatInline = inline && (!isCollapsed || inlineBlock !== null)
  const state: ToolbarState = {
    block,
    blockTypes: availableTypes,
    formats: (isCollapsed ? inlineBlock?.formats ?? [] : formats).map(token =>
      token.type === 'html_tag' ? token.tag.toLowerCase() : token.type),
    explicit: !isCollapsed,
    single: isSelectionInSameBlock,
    hr: inline && !inTable && isSelectionInSameBlock,
    inline: canFormatInline,
    table: isSelectionInSameBlock && !!anchorBlock.getAnchor(),
    footnote: inline && isSelectionInSameBlock && !anchorBlock.closestBlock('footnote'),
    symbols: inline && isSelectionInSameBlock,
    image: inline && isSelectionInSameBlock,
    link: canFormatInline && isSelectionInSameBlock,
    styles: isCollapsed ? inlineBlock?.styles ?? null : inline ? muya.getInlineStyleSelection() : null
  }
  return { selection, inlineBlock, state }
}

export function readToolbarState(muya: Muya): ToolbarState | null {
  return readToolbarContext(muya)?.state ?? null
}

function footnoteId(markdown: string | null): string {
  // A partial viewport cannot enumerate references outside the loaded blocks.
  if (markdown === null) return crypto.randomUUID().slice(0, 12)
  const used = new Set(Array.from(markdown.matchAll(/\[\^(\d+)\]/g), match => match[1]))
  let id = 1
  while (used.has(String(id))) id++
  return String(id)
}

export function applyToolbarAction(muya: Muya, action: ToolbarAction, documentText: () => string | null): void {
  const target = readToolbarContext(muya)
  if (!target) return
  const { selection, inlineBlock, state } = target

  if (action.kind === 'table') {
    if (state.table) muya.createTable(action)
    return
  }

  if (action.kind === 'hr') {
    if (state.hr) muya.updateParagraph('hr')
    return
  }

  if (action.kind === 'format' && action.type === 'clear') {
    if (!state.explicit || !state.inline || !state.single) return
    const block = selection.context.anchorBlock
    const a = selection.anchor.offset
    const b = selection.focus.offset
    const result = clearRange(block.text, Math.min(a, b), Math.max(a, b), muya.getSelectedInlineFormats())
    if (result.text !== block.text) {
      muya.transact(() => {
        block.text = result.text
        block.setCursor(a < b ? result.start : result.end, a < b ? result.end : result.start, true)
      })
    }
    return
  }

  if (action.kind === 'format' && (action.type === 'u' || action.type === 'mark') && muya.options.disableHtml) return

  if (action.kind === 'symbol') {
    if (!state.symbols) return
    const block = selection.context.anchorBlock
    const start = Math.min(selection.anchor.offset, selection.focus.offset)
    const end = Math.max(selection.anchor.offset, selection.focus.offset)
    const caret = start + action.value.length
    muya.transact(() => {
      block.text = block.text.slice(0, start) + action.value + block.text.slice(end)
      block.setCursor(caret, caret, true)
    })
    return
  }

  if (action.kind === 'image') {
    if (state.image) muya.format('image')
    return
  }

  if (action.kind === 'footnote') {
    if (state.footnote) muya.insertFootnote(footnoteId(documentText()))
    return
  }

  if (action.kind === 'block') {
    if (action.type === state.block || !state.blockTypes.includes(action.type)) return
    if (isHeadingType(action.type) && !selection.context.isCollapsed) {
      muya.makeHeadingFromSelection(Number(action.type.slice('heading '.length)))
      return
    }
    const unwrap = action.type === 'paragraph' && state.block !== null && wrapperTypes.includes(state.block)
    if (unwrap) {
      const targetName = Object.keys(typesByBlock).find(name => typesByBlock[name] === state.block)
      const wrapper = targetName ? selection.context.anchorBlock.closestBlock(targetName) : null
      if (wrapper?.isParent()) muya.withPreservedSelection(() => muya.resetToParagraph(wrapper))
    } else {
      muya.updateParagraph(action.type, { toggle: false })
    }
    return
  }

  const enabled = action.kind === 'style' ? state.styles !== null : action.type === 'link' ? state.link : state.inline
  if (!enabled) return

  muya.transact(() => {
    if (inlineBlock) {
      const selected = muya.setSelection(inlineBlock.selection, { preserveFocus: true })
      if (!selected) return
    }
    if (action.kind === 'style') {
      muya.setInlineStyle(action.property, action.value)
    } else {
      muya.format(action.type)
    }
  })
}

function clearRange(text: string, start: number, end: number, formats: ReturnType<Muya['getSelectedInlineFormats']>) {
  let beforeEnd = start
  let afterStart = end
  let leading = ''
  let trailing = ''
  let selected = text.slice(start, end)
  let close = ''
  let open = ''
  const remove: Array<[number, number]> = []
  // Muya visits parents first. Strip inner markers before testing whether their parents still contain text.
  for (const token of [...formats].reverse()) {
    const { start: left, end: right } = token.range
    if (right <= start || left >= end) continue
    let from: number
    let to: number
    if (token.type === 'link') {
      from = left + 1
      to = from + token.anchor.length
    } else if (token.type === 'html_tag' && token.closeTag) {
      from = left + token.openTag.length
      to = right - token.closeTag.length
    } else if (['strong', 'em', 'del', 'mark', 'inline_math', 'inline_code'].includes(token.type) && 'marker' in token) {
      from = left + token.marker.length
      to = right - token.marker.length
    } else continue
    if (start >= to || end <= from) continue
    const remainingLeft = text.slice(from, beforeEnd)
    if (remainingLeft.trim()) {
      close += text.slice(to, right)
    } else {
      leading = remainingLeft + leading
      beforeEnd = Math.min(beforeEnd, left)
      if (start < from) remove.push([Math.max(left, start), from])
    }
    const remainingRight = text.slice(afterStart, to)
    if (remainingRight.trim()) {
      open = text.slice(left, from) + open
    } else {
      trailing += remainingRight
      afterStart = Math.max(afterStart, right)
      if (end > to) remove.push([to, Math.min(end, right)])
    }
  }
  for (const [a, b] of remove.sort(([a], [b]) => b - a)) {
    selected = selected.slice(0, a - start) + selected.slice(b - start)
  }
  const before = text.slice(0, beforeEnd) + leading
  const after = trailing + text.slice(afterStart)
  const prefix = close ? before.trimEnd() + close + before.slice(before.trimEnd().length) : before
  const suffix = open ? after.slice(0, after.length - after.trimStart().length) + open + after.trimStart() : after
  return { text: prefix + selected + suffix, start: prefix.length, end: prefix.length + selected.length }
}
