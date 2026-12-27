import { describe, expect, it, vi } from 'vitest'
import index from '../../../featured-themes.json'
import { featuredThemes } from 'common/theme'
import { isAnimeTheme } from '@shared/themeExperience'
import { scenes } from '@/themeExperience/registry'
import { arcFor } from '@/themeInteraction/arcs'
import {
  availableSlots, coverImages, coverRules, coverScene, hasCovers, headingsIn, movedPins, planKey,
  readPlan, slots, titleLayoutRules
} from '@/themeCovers/library'

describe('illustrated heading covers', () => {
  it('keeps distinct artwork for all default and optional cover slots', () => {
    const sets = featuredThemes.map(theme => theme.id).filter(hasCovers)
    expect(sets).toHaveLength(47)
    expect(sets).toContain('youji')
    expect(sets).toContain('six-paths')
    expect(sets).toContain('shisui')
    expect(sets).toContain('shanks')
    expect(sets).toContain('bijuu')
    expect(sets).toContain('gear-fourth')
    expect(sets).toContain('xianni-danxin')
    expect(sets).toContain('monv')
    expect(sets).toContain('huang-tiandi')
    expect(sets).toContain('willow-god')
    expect(sets).toContain('madara')
    expect(sets).toContain('huo-linger')
    expect(sets).toContain('double-pupils')
    expect(sets).toContain('berserk')
    expect(sets).toContain('twin-shi')
    expect(sets).toContain('code-geass')
    expect(sets).toContain('tempest')
    expect(sets).toContain('eren')
    expect(sets).toContain('dorothy')
    expect(sets).toContain('mar-heaven')
    expect(sets).toContain('sand-bone')
    expect(sets).toContain('parasyte')
    expect(sets).toEqual(expect.arrayContaining(['bleach', 'inuyasha', 'attack-on-titan']))
    expect(sets).toContain('haku')
    expect(sets).toContain('fujihana')
    expect(sets).toContain('hinata')
    expect(sets).toContain('moon-lions')
    expect(sets).toContain('valley-scar')
    expect(sets).toContain('kimimaro')
    expect(sets).toContain('jujutsu')
    const artwork = new Set<string>()
    const panoramas = new Set<string>()
    const singleWidth: Record<string, string> = {
      'six-paths': 'assets/themes/six-paths/rain.webp',
      monv: 'assets/themes/monv/black.webp',
      youji: 'assets/themes/youji/seal.webp'
    }
    for (const id of sets) {
      const files: Record<string, string> = index.themes[id].files
      const images = coverImages(id, files)
      const choices = availableSlots(id)
      expect(choices.slice(0, slots.length)).toEqual(['monv', 'shanks', 'six-paths'].includes(id) ? [1, 2] : ['youji', 'moon-lions', 'madara', 'tempest', 'twin-shi', 'shi-yi', 'huo-linger', 'huang-tiandi', 'willow-god', 'berserk'].includes(id) ? [1, 2, 3] : slots)
      for (const slot of choices) {
        const path = `themeCovers/art/${id}-${slot}`
        if (slot !== 1) {
          const url = files[path + '.webp']
          expect(images).toContain(`--am-art-${slot}:url("${url}")`)
          artwork.add(url)
        }
        if (singleWidth[id]) {
          expect(files[slot === 1 ? singleWidth[id] : path + '.webp']).toBeTruthy()
          continue
        }
        const wide = files[path + '-wide.webp']
        expect(images).toContain(`--am-wide-${slot}:url("${wide}")`)
        panoramas.add(wide)
      }
    }
    expect(artwork.size).toBe(sets.reduce((total, id) => total + availableSlots(id).length - 1, 0))
    const singleCount = sets.reduce((n, id) => n + (singleWidth[id] ? availableSlots(id).length : 0), 0)
    expect(panoramas.size).toBe(artwork.size + sets.length - singleCount)
  })

  it('uses Shanks lettering only for matching inactive headings and follows pinned covers in quotes', () => {
    const headings = [{ title: '红发香克斯', key: 'a' }, { title: '神避', key: 'b' }, { title: '草帽', key: 'c' }]
    const css = titleLayoutRules('shanks', headings)
    expect(css).toContain(':not(.mu-active) > .mu-content')
    expect(css).toContain('var(--shanks-title)')
    expect(css).toContain('var(--shanks-kamusari)')
    expect(css).not.toContain(':nth-child(3 of')
    const pinned = coverRules({ order: [1, 2], pins: { b: 1 } }, headings, 'shanks')
    expect(pinned.match(/--shanks-quote:var\(--shanks-quote-\d/g)).toEqual(
      Array(3).fill('--shanks-quote:var(--shanks-quote-1')
    )
    expect(coverImages('shanks', {})).not.toContain('--shanks-lettering')
  })

  it('keeps Tempest within its three covers and scopes the paper choice to the document', () => {
    expect(availableSlots('tempest')).toEqual([1, 2, 3])
    const saved = '{"order":[5],"pins":{"[1]":4},"lightPaper":true}'
    const plan = readPlan(saved, 'tempest')
    expect(plan).toEqual({ order: [1, 2, 3], pins: {}, lightPaper: true })
    expect(coverRules(plan, [], 'tempest')).toContain(':nth-child(3n+3 of')
    expect(readPlan(null, 'tempest')).toEqual({ order: [1, 2, 3], pins: {} })
    expect(readPlan(saved, 'haku').lightPaper).toBeUndefined()
  })

  it('pairs the panorama with the pinned illustration and limits the picker preview to one scene', () => {
    const theme = 'valley-rift'
    const preview = coverImages(theme, index.themes[theme].files, true)
    expect(preview).toContain('--am-wide-1:url(')
    expect(preview).not.toContain('--am-wide-2')
    expect(preview).not.toContain('--am-art-2')
    const css = coverRules({ order: [1], pins: { river: 4 } }, [{ key: 'river' }], theme)
    expect(css).toContain('--am-panorama:var(--am-wide-4,none)')
  })

  it('only accepts optional artwork for the matching gallery and keeps it out of the initial order', () => {
    const key = JSON.stringify(['皇道龙气', 0])
    const saved = JSON.stringify({ order: [1, 6, 7, 4, 8], pins: { [key]: 8 } })
    expect(readPlan(null, 'seven-gods').order).toEqual([1, 2, 3, 4, 5])
    expect(readPlan(saved, 'seven-gods')).toEqual(JSON.parse(saved))
    expect(readPlan(saved, 'tianya-dance')).toEqual({ order: slots, pins: {} })
  })

  it('keeps the optional Haku portrait and wind setting local to Haku', () => {
    const saved = JSON.stringify({ order: [6, 2], windOnly: true })
    expect(availableSlots('haku')).toEqual([1, 2, 3, 4, 5, 6])
    expect(readPlan(null, 'haku').order).toEqual(slots)
    expect(readPlan(saved, 'haku')).toEqual({ order: [6, 2], pins: {}, windOnly: true })
    expect(readPlan(saved, 'hinata')).toEqual({ order: slots, pins: {} })
    const emperor = titleLayoutRules('huang-tiandi', [{ title: '荒天帝' }, { title: '石村' }])
    expect(emperor).toContain('var(--huang-title)')
    expect(emperor).not.toContain(':nth-child(2 of')
    expect(titleLayoutRules('huang-tiandi', [{ title: '石村' }])).toBe('')
    expect(titleLayoutRules('haku', [{ title: '雾中初雪' }])).toBe('')
    const long = titleLayoutRules('haku', [{ title: '雾中初雪' }, { title: '冰镜中的少年与渡口的第一场雪' }])
    expect(long).toContain(':nth-child(2 of')
    expect(long).not.toContain('渡口')
  })

  it('restricts vertical titles to short Chinese headings in Seven Gods', () => {
    const headings = [{ title: '独战七神' }, { title: '夜色中的石村' }, { title: 'Home' }, { title: '</style>' }]
    const styles = titleLayoutRules('seven-gods', headings)
    expect(styles).toContain('vertical-rl')
    expect(styles.match(/:nth-child\(/g)).toHaveLength(1)
    expect(styles).not.toContain('</style>')
    expect(titleLayoutRules('kikyo-starlight', headings)).toBe('')
  })

  it('assigns every featured theme its own interaction and retains it across cover changes', () => {
    const renderers = new Set()
    for (const { id } of featuredThemes) {
      const preset = scenes[id]
      const arc = arcFor(preset.effect)
      if (id === 'jujutsu' || id === 'fujihana') {
        expect(preset.effect).toBe(id === 'jujutsu' ? 'void' : 'water')
        continue
      }
      if (isAnimeTheme(id)) expect(preset.effect).toBe(id)
      else {
        expect(arc, id).toBeDefined()
        expect(renderers.has(arc?.draw), id).toBe(false)
        renderers.add(arc?.draw)
      }
      if (!hasCovers(id) || id === 'valley-scar') continue
      for (const slot of availableSlots(id)) {
        const heading = document.createElement('h1')
        heading.style.setProperty('--am-slot', String(slot))
        const art = coverScene(id, heading, preset)
        expect(art.slot ?? 1).toBe(slot)
        expect(art.effect, id).toBe(preset.effect)
      }
    }
  })

  it('keeps a pinned technique and its quotation together without changing the next chapter', () => {
    const headings = ['a', 'b', 'c'].map(key => ({ key }))
    const css = coverRules({ order: [3, 2], pins: { b: 5 } }, headings, 'jujutsu')
    expect(css.match(/--jjk-chapter:\d/g)).toEqual(['--jjk-chapter:3', '--jjk-chapter:5', '--jjk-chapter:3'])
    const effects = slots.map(slot => {
      const heading = document.createElement('h1')
      heading.style.setProperty('--am-slot', String(slot))
      return coverScene('jujutsu', heading, scenes.jujutsu).effect
    })
    expect(effects).toEqual(['void', 'flash', 'shadow', 'nail', 'slash'])
  })

  it('matches weather to the displayed illustration without changing the original preset', () => {
    const preset = scenes['valley-scar']
    const effects = [1, 2, 3, 4, 5, 1].map(slot => {
      const heading = document.createElement('h1')
      heading.style.setProperty('--am-slot', String(slot))
      return coverScene('valley-scar', heading, preset).effect
    })
    expect(effects).toEqual(['clash', 'cascade', 'embers', 'lightning', 'rain', 'clash'])
    expect(preset.effect).toBe('clash')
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
      const legacy = JSON.stringify(['am.covers.1', 'haku', 'C:/Foo.md', null])
      const key = library.planKey('haku', 'id', 'c:\\foo.md')
      keys.set(legacy, JSON.stringify({ windOnly: true }))
      expect(library.loadPlan(key, 'haku').windOnly).toBe(true)
      expect(library.loadPlan(key, 'haku').windOnly).toBe(true)
      expect(keyAt).toHaveBeenCalledOnce()
      host.dispatchEvent(new Event('storage'))
      expect(library.loadPlan(key, 'haku').windOnly).toBe(true)
      expect(keyAt).toHaveBeenCalledTimes(2)
      library.savePlan(key, library.readPlan(null, 'haku'), true)
      expect(keys.has(legacy)).toBe(false)
      expect(library.loadPlan(key, 'haku').windOnly).toBeUndefined()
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

  it('pairs breathing forms and chapter accents with the selected illustration', () => {
    const forms = slots.map(slot => {
      const title = document.createElement('h1')
      title.style.setProperty('--am-slot', String(slot))
      return coverScene('fujihana', title, scenes.fujihana).effect
    })
    expect(forms).toEqual(['water', 'embers', 'lightning', 'butterfly', 'petal'])
    const chapters = [{ key: 'A' }, { key: 'B' }, { key: 'C' }]
    const plan = { order: [5, 2], pins: { B: 3 } }
    const css = coverRules(plan, chapters, 'fujihana')
    expect(css.match(/--chapter-slot:\d/g)).toEqual(['--chapter-slot:5', '--chapter-slot:3', '--chapter-slot:5'])
    expect(coverRules(plan, chapters, 'hinata')).not.toContain('--chapter-slot')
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
    expect(css).toContain('--am-slot:1')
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
