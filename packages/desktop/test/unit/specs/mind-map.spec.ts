import { describe, expect, it } from 'vitest'
import { getMarkdownOutline } from '@muyajs/core/state/markdownOutline'
import { parseMarkdownWithSourceOffsets } from '@muyajs/core/state/markdownToState'
import { buildMindMap, layoutMindMap, type MapNode, type MindMapDocument } from '@/components/editorWithTabs/mindMap'

const markdown = [
  '---', 'title: Ignore', '---', '', '# Plan', '', '## **Draft**', '', '~~~', '1. Same', '~~~', '',
  '1. Same', '   - [x] Read [docs](https://example.org)', '     - Verify', '2. Two', '',
  'Draft', '-----', '', '    - Code', '', '$$', '- skip', '$$', '', '> ## Quote'
].join('\n')

function input(kind: 'rendered' | 'source', md = markdown): MindMapDocument {
  const { headings } = getMarkdownOutline(md)
  if (kind === 'source') return { kind, markdown: md, headings }
  return { kind, blocks: parseMarkdownWithSourceOffsets(md, {}).state, headings }
}

function names(node: MapNode): unknown[] {
  return [node.label, ...node.children.map(names)]
}

describe('document mind map', () => {
  for (const kind of ['rendered', 'source'] as const) {
    it(kind + ' keeps headings and task hierarchy without interpreting inert blocks', () => {
      const doc = input(kind)
      const tree = buildMindMap(doc, 'note.md', {}, true)
      expect(names(tree.root)).toEqual(['Plan', ['Draft', ['Same', ['Read docs', ['Verify']]], ['Two']], ['Draft']])
      expect(tree.count).toBe(7)
      const task = tree.root.children[0].children[0].children[0]
      expect(task.checked).toBe(true)
      if (kind === 'source') {
        expect(task.destination).toEqual({ line: 13 })
        expect(task.children[0].destination).toEqual({ line: 14 })
        expect(tree.root.children[0].children[1].destination).toEqual({ line: 15 })
      } else {
        expect(task.destination).toEqual({ path: [4, 0, 1, 0] })
      }
      const headings = buildMindMap(doc, 'note.md', {}, false)
      expect(names(headings.root)).toEqual(['Plan', ['Draft'], ['Draft']])
      expect(headings.root.children[0].destination).not.toEqual(headings.root.children[1].destination)
    })

    it(kind + ' uses the filename for a list-only note and preserves duplicate labels', () => {
      const tree = buildMindMap(input(kind, '- A\n  - B\n- A'), 'Tasks.md', {}, true)
      expect(names(tree.root)).toEqual(['Tasks', ['A', ['B']], ['A']])
      expect(tree.root.destination).toBeUndefined()
      expect(tree.root.children[0].destination).not.toEqual(tree.root.children[1].destination)
    })
  }

  it('supports large heading indexes, level jumps and folded branches', () => {
    const headings = Array.from({ length: 2000 }, (_, i) => ({
      lvl: i % 2 === 0 ? 1 : 4, content: 'Section ' + i, slug: 'buffered-' + i
    }))
    const { root, count } = buildMindMap({ kind: 'buffered', headings }, 'test.md', {}, true)
    expect(count).toBe(headings.length)
    const expanded = layoutMindMap(root, new Set(), false)
    expect(expanded.nodes).toHaveLength(2001)
    expect(new Set(expanded.nodes.map(p => p.x + ',' + p.y)).size).toBe(2001)
    const folded = layoutMindMap(root, new Set(root.children.map(node => node.id)), true)
    expect(folded.nodes).toHaveLength(1001)
    expect(folded.nodes.every(pos => pos.x >= 0)).toBe(true)
  })
})
