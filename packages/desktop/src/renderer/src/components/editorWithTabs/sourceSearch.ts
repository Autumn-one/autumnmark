import { noteBody } from '@shared/flashcards/trailer'
import { isolateHistory } from '@codemirror/commands'
import { StateEffect, type Text } from '@codemirror/state'
import { Decoration, EditorView, ViewPlugin, type DecorationSet } from '@codemirror/view'
import type { IReplaceOption, ISearchOption } from '@muyajs/core'
import { buildRegexValue, createProjectedStringMatcher, hasAmbiguousReplacement, projectSearchText, type IStringMatch } from '@muyajs/core/utils/search'
import { SearchMediaLimit, type ISearchTextProjection } from '@muyajs/core/utils/searchMediaProjection'
import { changeOrigin, SEARCH_REPLACE_ORIGIN } from '@/codeMirror/editor'
import findLastIndex from 'lodash/findLastIndex'
import { shallowRef } from 'vue'
import type { Editor } from '@/codeMirror'

const highlight = Decoration.mark({ class: 'cm-searchMatch' })
const activeHighlight = Decoration.mark({ class: 'cm-searchMatch-selected' })
const setHighlights = StateEffect.define<{ all: DecorationSet; active: DecorationSet }>()

// View plugins are recreated on swapDoc, so a cached tab cannot restore old highlights.
const searchHighlights = ViewPlugin.define(() => ({
  all: Decoration.none,
  active: Decoration.none,
  update(update) {
    for (const transaction of update.transactions) {
      if (transaction.docChanged) this.all = this.active = Decoration.none
      for (const effect of transaction.effects) {
        if (effect.is(setHighlights)) {
          this.all = effect.value.all
          this.active = effect.value.active
        }
      }
    }
  }
}), {
  decorations: plugin => plugin.all,
  provide: plugin => EditorView.decorations.of(view => view.plugin(plugin)?.active ?? Decoration.none)
})

const endOf = (match: IStringMatch) => match.index + match.match.length
const projections = new WeakMap<Text, ISearchTextProjection>()

function sourceMatches(cm: Editor, query: string, options: ISearchOption): IStringMatch[] {
  if (!query) return []
  const doc = cm.view.state.doc
  let projection = projections.get(doc)
  if (!projection) {
    projection = projectSearchText(noteBody(doc.toString()))
    projections.set(doc, projection)
  }
  const matches = createProjectedStringMatcher(query, options)(projection)
  const chips = [...cm.getDoc().markers].filter(marker => marker.options.protectSearch)
    .sort((a, b) => a.from - b.from)
  let chip = 0
  return matches.filter(match => {
    while (chip < chips.length && chips[chip].to <= match.index) chip++
    return match.match.length > 0 && (chip === chips.length || endOf(match) <= chips[chip].from)
  })
}

export class SourceSearch {
  readonly status = shallowRef<{ index: number; count: number; error?: 'mediaLimit' }>({ index: -1, count: 0 })
  private error: 'mediaLimit' | undefined
  private matches: IStringMatch[] = []
  private highlights = Decoration.none
  private query = ''
  private options: ISearchOption = {}
  private origin = 0
  private document: Text | undefined

  constructor(private readonly cm: Editor) {
    cm.on('changes', this.refresh)
    cm.on('swapDoc', this.activateDocument)
  }

  destroy() {
    this.cm.off('changes', this.refresh)
    this.cm.off('swapDoc', this.activateDocument)
  }

  getSelection() {
    return this.cm.getSelection()
  }

  focus() {
    this.cm.focus()
  }

  setVisible(visible: boolean) {
    if (visible) {
      this.origin = this.cm.view.state.selection.main.from
      return
    }
    this.clear()
    if (document.activeElement?.closest('.search-bar')) this.focus()
  }

  clear() {
    this.error = undefined
    this.document = undefined
    this.query = ''
    this.matches = []
    this.highlights = Decoration.none
    this.paint(-1, false)
  }

  private refresh = () => {
    if (!this.query) return
    this.origin = this.cm.view.state.selection.main.from
    this.search(this.query, { ...this.options, selectHighlight: false })
  }

  private activateDocument = () => {
    // Cached media buttons outlive their view plugins, including a search closed in another tab.
    if (this.query) this.refresh()
    else this.clear()
  }

  search(query: string, options: ISearchOption) {
    this.query = query
    this.options = options
    this.error = undefined
    try {
      this.matches = sourceMatches(this.cm, query, options)
    } catch (error) {
      if (!(error instanceof SearchMediaLimit)) throw error
      this.error = 'mediaLimit'
      this.matches = []
      this.document = undefined
      this.highlights = Decoration.none
      this.paint(-1, false)
      return
    }
    this.document = this.cm.view.state.doc
    this.highlights = Decoration.set(this.matches.map(match => highlight.range(match.index, endOf(match))))
    const index = this.matches.findIndex(match => match.index >= this.origin)
    this.paint(this.matches.length ? Math.max(0, index) : -1, !!options.selectHighlight)
  }

  private paint(index: number, select: boolean) {
    const view = this.cm.view
    const match = this.matches[index]
    for (const marker of this.cm.getDoc().markers) {
      const node = marker.options.replacedWith
      if (!node) continue
      const overlaps = (item: IStringMatch) => item.index < marker.to && endOf(item) > marker.from
      let low = 0
      let high = this.matches.length
      while (low < high) {
        const middle = (low + high) >>> 1
        if (endOf(this.matches[middle]) <= marker.from) low = middle + 1
        else high = middle
      }
      node.classList.toggle('media-search-match', !!this.matches[low] && overlaps(this.matches[low]))
      node.classList.toggle('media-search-active', !!match && overlaps(match))
    }
    this.status.value = { index, count: this.matches.length, error: this.error }
    if (!view.plugin(searchHighlights)) {
      if (!match) return
      view.dispatch({ effects: StateEffect.appendConfig.of(searchHighlights) })
    }
    const active = match ? Decoration.set(activeHighlight.range(match.index, endOf(match))) : Decoration.none
    const effects: StateEffect<unknown>[] = [setHighlights.of({ all: this.highlights, active })]
    if (match && select) {
      effects.push(EditorView.scrollIntoView(match.index, { y: 'center' }))
      view.dispatch({ effects, selection: { anchor: match.index, head: endOf(match) } })
    } else {
      view.dispatch({ effects })
    }
  }

  selectMatch(index: number) {
    if (this.matches[index]) this.paint(index, true)
  }

  find(action: 'previous' | 'next') {
    if (!this.matches.length) return
    const { from, to } = this.cm.view.state.selection.main
    if (action === 'next') {
      const index = this.matches.findIndex(match => match.index >= to)
      this.selectMatch(Math.max(0, index))
    } else {
      const index = findLastIndex(this.matches, match => endOf(match) <= from)
      this.selectMatch(index < 0 ? this.matches.length - 1 : index)
    }
  }

  replace(value: string, options: IReplaceOption) {
    const view = this.cm.view
    if (view.state.readOnly || !this.matches.length) return
    if (view.state.doc !== this.document) {
      this.refresh()
      return
    }
    const { from, to } = view.state.selection.main
    let targets = this.matches
    if (options.isSingle) {
      const match = this.matches.find(item => item.index === from && endOf(item) === to)
      if (!match) {
        this.find('next')
        return
      }
      targets = [match]
    }
    if (options.isRegexp && targets.some(match => hasAmbiguousReplacement(match, value))) {
      options.onAmbiguousCapture?.()
      return
    }
    const changes = targets.map(match => ({
      from: match.index, to: endOf(match), insert: options.isRegexp ? buildRegexValue(match, value) : value
    }))
    view.dispatch({
      changes,
      selection: options.isSingle ? { anchor: from + changes[0].insert.length } : undefined,
      annotations: [isolateHistory.of('full'), changeOrigin.of(SEARCH_REPLACE_ORIGIN)]
    })
    if (options.isSingle) this.find('next')
  }
}
