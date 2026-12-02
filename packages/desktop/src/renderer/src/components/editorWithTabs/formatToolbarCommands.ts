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
type InlineFormat = 'strong' | 'em' | 'del' | 'link'

export type ToolbarAction =
  | { kind: 'block'; type: BlockType }
  | { kind: 'format'; type: InlineFormat }
  | { kind: 'style'; property: InlineStyleProperty; value: string | null }

export interface ToolbarState {
  block: BlockType | null
  blockTypes: readonly BlockType[]
  formats: readonly string[]
  inline: boolean
  link: boolean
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

export function readToolbarState(muya: Muya): ToolbarState | null {
  if (!muya.canMutate || muya.editor.isComposing) return null
  const selection = muya.getSelection()
  if (selection?.kind !== SelectionType.TEXT) return null
  const { anchorBlock, focusBlock, affiliation, isSelectionInSameBlock, formats } = selection.context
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
    availableTypes = isSelectionInSameBlock
      ? blockTypes.filter(type => type === block || type === 'paragraph' || muya.canConvertParagraph(type))
      : sameRoot ? [] : wrapperTypes
  }
  return {
    block,
    blockTypes: availableTypes,
    formats: formats.map(token => token.type),
    inline,
    link: inline && isSelectionInSameBlock,
    styles: inline ? muya.getInlineStyleSelection() : null
  }
}

export function applyToolbarAction(muya: Muya, action: ToolbarAction): void {
  const state = readToolbarState(muya)
  if (!state) return

  if (action.kind === 'block') {
    if (action.type === state.block || !state.blockTypes.includes(action.type)) return
    const unwrap = action.type === 'paragraph' && state.block !== null && wrapperTypes.includes(state.block)
    if (unwrap) {
      const selection = muya.getSelection()
      const targetName = Object.keys(typesByBlock).find(name => typesByBlock[name] === state.block)
      const target = selection?.kind === SelectionType.TEXT && targetName
        ? selection.context.anchorBlock.closestBlock(targetName)
        : null
      if (target?.isParent()) muya.withPreservedSelection(() => muya.resetToParagraph(target))
    } else {
      muya.updateParagraph(action.type, { toggle: false })
    }
  } else if (action.kind === 'style') {
    if (state.styles) muya.setInlineStyle(action.property, action.value)
  } else if (action.type === 'link' ? state.link : state.inline) {
    muya.transact(() => muya.format(action.type))
  }
}
