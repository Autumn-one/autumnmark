import { cardsTrailer } from '@shared/flashcards/trailer'
import { blankCard } from '@shared/flashcards/cards'
import { afterEach, describe, expect, it } from 'vitest'
import { Doc, Editor } from '../../../src/renderer/src/codeMirror/editor'
import { installEmbeddedImages } from '../../../src/renderer/src/codeMirror/embeddedImages'
import { SourceSearch } from '../../../src/renderer/src/components/editorWithTabs/sourceSearch'

const disposals: Array<() => void> = []
afterEach(() => { for (const dispose of disposals.splice(0)) dispose() })

const staged = 'data:image/png;am-size=8388608;base64,~ami-' + 'b'.repeat(64) + '~'
const compact = 'am3:¡' + '秋'.repeat(150)

function sourceEditor(value: string) {
  const host = document.createElement('div')
  document.body.append(host)
  const editor = new Editor(host, { value })
  const release = installEmbeddedImages(editor, () => {}, text => text, () => [])
  const search = new SourceSearch(editor)
  disposals.push(() => { search.destroy(); release(); editor.destroy(); host.remove() })
  return { host, editor, search }
}

describe('source search and embedded images', () => {
  it('restricts replace-all to the body even when the same text occurs in the card payload', () => {
    const suffix = cardsTrailer({ documentId: crypto.randomUUID(), cards: [{ ...blankCard(), question: 'leaf', answers: ['secret'] }] })
    const { editor, search } = sourceEditor('leaf' + suffix)
    search.search('secret', {})
    expect(search.status.value.count).toBe(0)
    search.search('leaf', {})
    expect(search.status.value.count).toBe(1)
    search.replace('oak', { isSingle: false })
    expect(editor.getValue()).toBe('oak' + suffix)
  })

  it('does not revive highlights on cached image chips after closing search in a different tab', () => {
    const { host, editor, search } = sourceEditor('![leaf](' + staged + ')')
    search.search('leaf', { selectHighlight: true })
    expect(host.querySelector('.media-search-active')).not.toBeNull()
    const previous = editor.swapDoc(new Doc('other tab'))
    expect(search.status.value.count).toBe(0)
    search.clear()
    editor.swapDoc(previous)
    expect(host.querySelector('.embedded-image-chip')).not.toBeNull()
    expect(host.querySelector('.media-search-match')).toBeNull()
    expect(host.querySelector('.media-search-active')).toBeNull()
  })

  it('jumps and replaces around compact payloads and image chips, refreshing the projection after undo and redo', () => {
    const value = '🍂 ![leaf1](' + staged + ') leaf2 ![leaf3](' + compact + ') leaf4'
    const { editor, search } = sourceEditor(value)
    search.search('秋|b{4}|~ami-|am3:', { isRegexp: true })
    expect(search.status.value.count).toBe(0)
    search.search('leaf(\\d)', { isRegexp: true, selectHighlight: true })
    expect(search.status.value.count).toBe(4)
    search.selectMatch(3)
    expect(editor.getSelection()).toBe('leaf4')
    search.find('previous')
    expect(editor.getSelection()).toBe('leaf3')
    search.replace('🍁$1', { isSingle: false, isRegexp: true })
    const changed = value.replaceAll('leaf', '🍁')
    expect(editor.getValue()).toBe(changed)
    expect(search.status.value.count).toBe(0)
    editor.undo()
    expect(editor.getValue()).toBe(value)
    expect(search.status.value.count).toBe(4)
    editor.execCommand('redo')
    expect(editor.getValue()).toBe(changed)
    expect(search.status.value.count).toBe(0)
  })
})

describe('source search failure state', () => {
  it('clears old matches and decorations on malformed media and recovers after editing', () => {
    const host = document.createElement('div')
    document.body.append(host)
    const editor = new Editor(host, { value: 'old old' })
    const search = new SourceSearch(editor)
    disposals.push(() => { search.destroy(); editor.destroy(); host.remove() })
    search.search('old', {})
    expect(search.status.value.count).toBe(2)
    expect(host.querySelectorAll('.cm-searchMatch')).toHaveLength(2)
    const malformed = 'new data:image/' + 'a'.repeat(9000)
    editor.setValue(malformed)
    expect(() => search.search('new', {})).not.toThrow()
    expect(search.status.value).toEqual({ index: -1, count: 0, error: 'mediaLimit' })
    expect(host.querySelectorAll('.cm-searchMatch')).toHaveLength(0)
    search.replace('changed', { isSingle: false })
    expect(editor.getValue()).toBe(malformed)
    editor.setValue('new new')
    expect(search.status.value).toMatchObject({ count: 2, error: undefined })
    search.replace('changed', { isSingle: false })
    expect(editor.getValue()).toBe('changed changed')
  })
})
