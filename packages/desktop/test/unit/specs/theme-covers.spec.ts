import { describe, expect, it, vi } from 'vitest'
import { planKey, readPlan, slots, coverRules, headingsIn, movedPins } from '@/themeCovers/library'

describe('illustrated heading covers', () => {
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
