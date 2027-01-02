import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { parse, compileScript } from 'vue/compiler-sfc'
import ts from 'typescript'
import { ref, computed, watch, nextTick } from 'vue'
import escapeRegExp from 'lodash/escapeRegExp'

// Moving focus to Find previously let a native selection event overwrite the
// prefilled query. Exercise the component's setup with real Vue reactivity.

const here = dirname(fileURLToPath(import.meta.url))
const vuePath = resolve(here, '../../../src/renderer/src/components/search/index.vue')

interface Bindings {
  searchValue: { value: string }
  attention: { value: boolean }
  showSearch: { value: boolean }
  listenFind: () => void
  listenReplace: () => void
  hideSearch: () => void
  handleActivePaneChange: (payload: { paneId: string }) => void
  handleSearchKey: (event: KeyboardEvent) => void
  handleReplaceKey: (event: KeyboardEvent) => void
  isRegexp: { value: boolean }
  searchErrorMsg: { value: string }
  replaceValue: { value: string }
  searchFn: (selectHighlight?: boolean) => void
}

const loadComponent = (deps: Record<string, unknown>) => {
  const src = readFileSync(vuePath, 'utf8')
  const { descriptor } = parse(src)
  const compiled = compileScript(descriptor, { id: 'test' })
  const noImports = compiled.content
    .split('\n')
    .filter((l) => !/^\s*import\s/.test(l))
    .join('\n')
  const js = ts.transpileModule(noImports, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
  }).outputText
  const factory = new Function(
    '__deps',
    'exports',
    'module',
    `const { _defineComponent, ref, computed, watch, onMounted, onBeforeUnmount,
      nextTick, useId, bus, FindCaseIcon, FindWordIcon, FindRegexIcon, useEditorStore,
      storeToRefs, useI18n, debounce, escapeRegExp, ArrowDown, ArrowUp, Check, Close, RefreshRight, Switch, IconTooltip } = __deps
    ${js}
    return module.exports`
  ) as (deps: Record<string, unknown>, exports: object, module: object) => {
    default: { setup: (props: unknown, ctx: { expose: () => void; emit: ReturnType<typeof vi.fn> }) => Bindings }
  }
  const m = { exports: {} as Record<string, unknown> }
  return factory(deps, m.exports, m).default
}

const makeBindings = (props: Record<string, unknown> = {}) => {
  // currentFile.searchMatches is the channel SELECTION_CHANGE writes the
  // selected text into; storeToRefs hands the component a ref to it.
  const currentFile = ref<{ searchMatches: { matches: unknown[]; index: number; value: string; selectedText?: string } } | null>({
    searchMatches: { matches: [], index: -1, value: '' }
  })
  const deps = {
    _defineComponent: (o: unknown) => o,
    ref,
    escapeRegExp,
    computed,
    watch,
    nextTick,
    useId: () => 'search-test',
    onMounted: () => {},
    onBeforeUnmount: () => {},
    bus: { on: () => {}, off: () => {}, emit: vi.fn() },
    FindCaseIcon: {},
    FindWordIcon: {},
    FindRegexIcon: {},
    ArrowDown: {},
    ArrowUp: {},
    Check: {},
    Close: {},
    RefreshRight: {},
    Switch: {},
    IconTooltip: {},
    useEditorStore: () => new Proxy({}, { get: () => () => {} }),
    storeToRefs: () => ({ currentFile }),
    useI18n: () => ({ t: (k: string) => k, locale: ref('en') }),
    debounce: (fn: (...a: unknown[]) => unknown) => Object.assign(fn, { cancel: vi.fn(), flush: vi.fn() })
  }
  const comp = loadComponent(deps)
  const emit = vi.fn()
  const ret = comp.setup(props, { expose: () => {}, emit })
  const setSelection = (value: string) => {
    currentFile.value = { searchMatches: { matches: [], index: -1, value: '', selectedText: value } }
  }
  return { ret, setSelection, currentFile, emit, bus: deps.bus }
}

describe('find-bar attention', () => {
  it.each(['listenFind', 'listenReplace'] as const)('only pulses on repeated %s and resets on close', (command) => {
    const { ret } = makeBindings()
    ret[command]()
    expect(ret.attention.value).toBe(false)
    ret[command]()
    expect(ret.attention.value).toBe(true)
    ret.hideSearch()
    expect(ret.attention.value).toBe(false)
  })

  it('cancels a pending restart when closed', () => {
    vi.useFakeTimers()
    try {
      const { ret } = makeBindings()
      ret.listenFind()
      ret.listenReplace()
      ret.listenFind()
      vi.advanceTimersByTime(16)
      ret.hideSearch()
      vi.advanceTimersByTime(64)
      expect(ret.attention.value).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('find-bar prefill from selection', () => {
  it.each(['', '此前的查询'])('keeps query %j when no text is selected', (query) => {
    const { ret, setSelection } = makeBindings()
    ret.searchValue.value = query
    setSelection('')
    ret.listenFind()
    expect(ret.searchValue.value).toBe(query)
  })

  it('preserves spaces, blank lines and a final newline when opening Replace', () => {
    const { ret, setSelection } = makeBindings()
    setSelection('  甲\r\n\r\n乙  \r')
    ret.listenReplace()
    expect(ret.searchValue.value).toBe('  甲\n\n乙  \n')
  })

  it('caps automatic prefill at 4096 UTF-16 units without limiting manual searches', () => {
    const { ret, setSelection, emit } = makeBindings()
    const query = '🍁'.repeat(2047) + '\n叶'
    setSelection(query)
    ret.listenFind()
    expect(ret.searchValue.value).toBe(query)
    setSelection(query + '新')
    ret.listenFind()
    expect(ret.searchValue.value).toBe(query)
    ret.searchValue.value = query + '新'
    expect(emit).toHaveBeenCalledWith('searchValue', expect.objectContaining({ value: query + '新' }))
  })

  it('only prefills from the current viewport and clears matches for multiline regexes', () => {
    const { ret, setSelection, emit } = makeBindings({
      fullDocument: true, viewportSelection: () => 'a.b\nc'
    })
    setSelection('stale')
    ret.isRegexp.value = true
    ret.listenFind()
    expect(ret.searchValue.value).toBe('a\\.b\nc')
    expect(ret.searchErrorMsg.value).toBe('largeFile.searchMultilineRegex')
    expect(emit).toHaveBeenLastCalledWith('searchValue', { value: '', opt: { selectHighlight: false } })
    emit.mockClear()
    ret.handleSearchKey(new KeyboardEvent('keydown', { key: 'Enter' }))
    ret.handleReplaceKey(new KeyboardEvent('keydown', { key: 'Enter', metaKey: true }))
    expect(emit).not.toHaveBeenCalled()
    ret.searchValue.value = 'a\\nb'
    expect(ret.searchErrorMsg.value).toBe('')
    ret.handleReplaceKey(new KeyboardEvent('keydown', { key: 'Enter', metaKey: true }))
    expect(emit).toHaveBeenLastCalledWith('replaceValue', expect.objectContaining({
      query: 'a\\nb', opt: expect.objectContaining({ isSingle: false })
    }))
  })

  it('keeps multiline regexes available outside paged documents', () => {
    const { ret, setSelection, emit } = makeBindings()
    setSelection('a.b\nc')
    ret.isRegexp.value = true
    ret.listenFind()
    expect(ret.searchErrorMsg.value).toBe('')
    expect(emit).toHaveBeenLastCalledWith('searchValue', expect.objectContaining({ value: 'a\\.b\nc' }))
  })

  it('prefills the input with the selected text when the bar opens', async() => {
    const { ret, setSelection } = makeBindings()
    setSelection('fox')
    await nextTick()
    ret.listenFind()
    await nextTick()
    expect(ret.searchValue.value).toBe('fox')
  })

  it('does not let the focus-steal selection-change clobber the prefill', async() => {
    const { ret, setSelection } = makeBindings()
    setSelection('fox')
    await nextTick()
    ret.listenFind()
    await nextTick()
    expect(ret.searchValue.value).toBe('fox')
    // Opening the bar steals editor focus → the engine emits a spurious
    // selection-change pointing at the document start ("T"). It must NOT
    // overwrite the prefilled query now that the bar owns it.
    setSelection('T')
    await nextTick()
    expect(ret.showSearch.value).toBe(true)
    expect(ret.searchValue.value).toBe('fox')
  })
})


describe('find-bar session', () => {
  it('closes only its own search on pane switch without rerunning a pending query', () => {
    const { ret, emit, bus } = makeBindings()
    ret.listenFind()
    ret.searchValue.value = 'needle'
    emit.mockClear()
    ret.handleActivePaneChange({ paneId: 'pane-2' })
    expect(ret.showSearch.value).toBe(false)
    expect(emit.mock.calls).toEqual([['searchVisibility', false]])
    expect(bus.emit).not.toHaveBeenCalled()
  })

  it('seeds explicit Find from the selected match like VS Code', () => {
    const { ret, currentFile } = makeBindings()
    ret.searchValue.value = 'cat([0-9]+)'
    currentFile.value = {
      searchMatches: {
        value: 'cat([0-9]+)', index: 0,
        matches: [{ match: 'cat1' }], selectedText: 'cat1'
      }
    }
    ret.listenFind()
    expect(ret.searchValue.value).toBe('cat1')
  })

  it('prefills an open bar without scheduling a cursor-moving search', async() => {
    const { ret, setSelection, emit } = makeBindings()
    ret.listenFind()
    await nextTick()
    setSelection('banana')
    emit.mockClear()
    ret.listenFind()
    expect(emit).toHaveBeenCalledWith('searchValue', {
      value: 'banana',
      opt: expect.objectContaining({ selectHighlight: false })
    })
    expect(emit).not.toHaveBeenCalledWith('searchValue', {
      value: 'banana',
      opt: expect.objectContaining({ selectHighlight: true })
    })
  })

  it('keeps the query when the editor selection changes while hidden', async() => {
    const { ret, setSelection } = makeBindings()
    ret.searchValue.value = 'apple'
    setSelection('banana')
    await nextTick()
    expect(ret.searchValue.value).toBe('apple')
    ret.listenFind()
    expect(ret.searchValue.value).toBe('banana')
  })

  it('hides without clearing either input and opens without moving the editor cursor', async() => {
    const { ret, emit } = makeBindings()
    ret.searchValue.value = 'apple'
    ret.replaceValue.value = 'pear'
    ret.listenFind()
    await nextTick()
    emit.mockClear()
    ret.hideSearch()
    expect(ret.showSearch.value).toBe(false)
    expect(ret.searchValue.value).toBe('apple')
    expect(ret.replaceValue.value).toBe('pear')
    expect(emit).toHaveBeenCalledWith('searchVisibility', false)
    expect(emit).not.toHaveBeenCalledWith('searchValue', expect.objectContaining({ value: '' }))
    ret.listenFind()
    expect(emit).toHaveBeenCalledWith('searchValue', {
      value: 'apple',
      opt: expect.objectContaining({ selectHighlight: false })
    })
  })

  it('does not navigate or seed a query on Enter while the input is empty', () => {
    const { ret, emit, setSelection } = makeBindings()
    setSelection('原来的选区')
    ret.handleSearchKey(new KeyboardEvent('keydown', { key: 'Enter' }))
    expect(ret.searchValue.value).toBe('')
    expect(emit).not.toHaveBeenCalledWith('findAction', expect.anything())
  })

  it('uses Shift+Enter for the previous result and ignores IME confirmation', () => {
    const { ret, emit } = makeBindings()
    ret.searchValue.value = 'apple'
    ret.handleSearchKey(new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true }))
    expect(emit).toHaveBeenLastCalledWith('findAction', 'previous')
    ret.handleSearchKey(new KeyboardEvent('keydown', { key: 'Enter' }))
    expect(emit).toHaveBeenLastCalledWith('findAction', 'next')
    emit.mockClear()
    ret.handleSearchKey(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true }))
    expect(emit).not.toHaveBeenCalled()
  })
})
