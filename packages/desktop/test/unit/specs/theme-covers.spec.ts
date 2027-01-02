import { describe, expect, it, vi } from 'vitest'
import { parseMarkdownWithSourceOffsets } from '@muyajs/core'
import { setThemePlugins } from '@shared/themePlugin'
import { coversBefore } from '@/components/editorWithTabs/largeFileText'
import { planKey, readPlan, slots, coverRules, headingsIn, movedPins } from '@/themeCovers/library'

describe('illustrated heading covers', () => {
  it('keeps rotation across slices without counting media, nested or lower headings', () => {
    const { state } = parseMarkdownWithSourceOffsets([
      '# One', '## Sub', '> # Nested', '# ![image](one.png)', 'Two\n===', '# Three'
    ].join('\n\n'), {})
    expect(coversBefore(state, state.length - 1)).toBe(2)
    expect(coversBefore(state, 0)).toBe(0)
    expect(coversBefore(state, state.length)).toBe(3)
  })

  it('counts only top-level chapters on earlier indexed pages as the outline grows', () => {
    const items = [{ lvl: 1 }, { lvl: 2 }]
    expect(coversBefore(items, 2)).toBe(1)
    items.push({ lvl: 3 }, { lvl: 1 })
    expect(coversBefore(items, 4)).toBe(2)
    expect(coversBefore(items, 1)).toBe(1)
  })

  it('rotates a custom order from its document offset and keeps individual pins local to the slice', () => {
    const id = 'rotating'
    const file = { path: 'test', bytes: 1, sha256: '0'.repeat(64) }
    const cover = { slots: [1, 2, 3].map(i => ({
      item: `h1:nth-child(1n+1 of h1){--am-slot:${i}}`, first: '', after: ''
    })) }
    setThemePlugins({ installed: [{
      id, name: id, revision: 1, author: 'test', api: 1, dark: false, background: '#fff',
      minAppVersion: '0.32.16', manifest: file, preview: file, options: { cover }
    }], missing: [] })
    try {
      const plan = { order: [3, 1, 2], pins: { last: 1 } }
      const headings = [{ key: 'first' }, { key: 'last' }]
      const css = coverRules(plan, headings, id, 4)
      expect(css).toContain('h1:nth-child(3n+1 of h1){--am-slot:1}')
      expect(css).toContain('h1:nth-child(3n+2 of h1){--am-slot:2}')
      expect(css).toContain('h1:nth-child(2 of h1){--am-slot:1}')
      expect(coverRules(plan, headings, id)).toContain('h1:nth-child(3n+1 of h1){--am-slot:3}')
    } finally {
      setThemePlugins({ installed: [], missing: [] })
    }
  })

  it('indexes legacy Windows paths once and invalidates on storage changes and migration', () => {
    const keys = new Map<string, string>()
    const keyAt = vi.fn((index: number) => [...keys.keys()][index])
    const storage = {
      get length() { return keys.size },
      key: keyAt,
      getItem: (key: string) => keys.get(key) ?? null,
      setItem: (key: string, value: string) => keys.set(key, value),
      removeItem: (key: string) => keys.delete(key)
    }
    const host = Object.assign(new EventTarget(), { electron: { process: { platform: 'win32' } } })
    vi.stubGlobal('window', host)
    vi.stubGlobal('localStorage', storage)
    vi.resetModules()
    return import('@/themeCovers/library').then(library => {
      const legacy = JSON.stringify(['am.covers.1', 'sample', 'C:/Foo.md', null])
      const key = library.planKey('sample', 'id', 'c:\\foo.md')
      keys.set(legacy, JSON.stringify({ order: [3] }))
      expect(library.loadPlan(key, 'sample').order).toEqual([3])
      expect(library.loadPlan(key, 'sample').order).toEqual([3])
      expect(keyAt).toHaveBeenCalledOnce()
      host.dispatchEvent(new Event('storage'))
      expect(library.loadPlan(key, 'sample').order).toEqual([3])
      expect(keyAt).toHaveBeenCalledTimes(2)
      library.savePlan(key, library.readPlan(null, 'sample'), true)
      expect(keys.has(legacy)).toBe(false)
      expect(library.loadPlan(key, 'sample').order).toEqual(slots)
    }).finally(() => {
      vi.unstubAllGlobals()
      vi.resetModules()
    })
  })

  it('isolates saved files, drafts, and themes', () => {
    expect(planKey('a', '1', 'file')).toBe(planKey('a', '2', 'file'))
    expect(planKey('a', '1', 'file')).not.toBe(planKey('a', '1', 'other'))
    expect(planKey('a', '1', 'file')).not.toBe(planKey('b', '1', 'file'))
    expect(planKey('a', '1', '')).not.toBe(planKey('a', '2', ''))
  })

  it('ignores invalid saved choices and never interpolates heading text into CSS', () => {
    expect(readPlan('invalid').order).toEqual(slots)
    expect(readPlan('{"order":[]}').order).toEqual(slots)
    expect(readPlan('{"order":[10]}').order).toEqual(slots)
    const key = JSON.stringify(['</style>', 0])
    const plan = readPlan(JSON.stringify({ order: [4, 3, 4], pins: { [key]: 1, invalid: 'url(untrusted)' } }))
    expect(plan).toEqual({ order: [4, 3], pins: { [key]: 1 } })
    const css = coverRules(plan, [{ key }])
    expect(css).not.toContain('</style>')
    expect(css).toBe('')
  })

  it('ignores nested and media headings and follows a renamed duplicate', () => {
    const host = document.createElement('div')
    host.innerHTML = `<div class="mu-container">
      <h1 class="mu-atx-heading"><span class="mu-content">Same</span></h1>
      <h1 class="mu-atx-heading"><span class="mu-inline-image"></span></h1>
      <blockquote><h1 class="mu-atx-heading">Nested</h1></blockquote>
      <h1 class="mu-setext-heading">Same</h1>
    </div>`
    const before = headingsIn(host)
    expect(before.map(item => item.title)).toEqual(['Same', 'Same'])
    const pins = { [before[0].key]: 1, [before[1].key]: 4 }
    before[0].element.textContent = 'New'
    const after = headingsIn(host)
    expect(movedPins(before, after, pins)).toEqual({ [after[0].key]: 1, [after[1].key]: 4 })
  })
})
