import { afterEach, expect, it } from 'vitest'
import { bundledThemes } from 'common/theme'
import { setThemePlugins, type InstalledPlugin } from '@shared/themePlugin'
import { ornamentCss } from '@/themeOrnaments'
import { stationery } from '@/themeOrnaments/paper'
import { builtinThemeCss, setThemeSheet } from '@/util/builtinTheme'

afterEach(() => {
  setThemePlugins({ installed: [], missing: [] })
})

it('ships distinct drawings and settings for each document surface in the bundled collection', () => {
  const ids = bundledThemes.map((theme) => theme.id)
  expect(Object.keys(stationery).sort()).toEqual([...ids].sort())
  const groups = [
    ['still', 'moving'],
    ['band', 'corner'],
    ['mark', 'end'],
    ['seal', 'landscape']
  ]
  const signatures = groups.map(() => new Set<string>())
  const tabLayouts = new Set<string>()
  const parser = new DOMParser()
  for (const id of ids) {
    const css = ornamentCss(id)
    const layout = stationery[id]().tabArt
    expect(tabLayouts.has(layout), id + ' repeats a tab design').toBe(false)
    tabLayouts.add(layout)
    expect(css, id).toContain('--am-tab-art: ' + layout + ';')
    expect(css, id).toContain('--am-ornament: ' + id + ';')
    expect(css, id).not.toContain('undefined')
    const images = new Map(
      Array.from(
        css.matchAll(/--am-([a-z]+): url\("data:image\/svg\+xml,([^"]+)"\)/g),
        ([, key, data]) => [key, decodeURIComponent(data)]
      )
    )
    expect(images.size, id).toBe(9)
    const doc = parser.parseFromString(
      `<svg>${Array.from(images.values()).join('')}</svg>`,
      'image/svg+xml'
    )
    expect(doc.querySelector('parsererror, script, image, foreignObject, svg:empty'), id).toBeNull()
    for (const [i, group] of groups.entries()) {
      // Strip the palette so that recolouring a duplicate cannot pass this check.
      const signature = group.map((name) => images.get(name)?.replace(/^<svg[^>]*>/, '')).join('/')
      expect(signatures[i].has(signature), id + ': ' + group.join('/')).toBe(false)
      signatures[i].add(signature)
    }
  }
})

it('uses the downloaded document rules without appending a client copy', () => {
  const plugin = { id: 'shisui', dark: true, options: {} } as InstalledPlugin
  const css = '.mu-container .mu-content-tab { background: am-file(document/mark.svg) }'
  const image = 'data:image/svg+xml,example'
  const pack = { revision: 4, css, media: { 'document/mark.svg': image } }
  setThemePlugins({ installed: [plugin], missing: [] })
  const base = builtinThemeCss(plugin.id)
  expect(builtinThemeCss(plugin.id, pack)).toBe(
    [base, css.replace('am-file(document/mark.svg)', `url("${image}")`), ''].join('\n')
  )
  expect(builtinThemeCss(plugin.id, { ...pack, css: '' })).not.toContain('--am-ornament')
  setThemePlugins({ installed: [], missing: [{ id: plugin.id, dark: true }] })
  expect(builtinThemeCss(plugin.id, pack)).toBe(base)
  expect(ornamentCss('constructor')).toBe('')
})

it('keeps CSS-only catalogue styling confined to the selected copy of its base', () => {
  const sheet = document.createElement('style')
  sheet.type = 'text/plain'
  document.head.append(sheet)
  try {
    const rules = '.mu-container .toc-container { --toc-accent: #367350 }'
    setThemeSheet(sheet, 'graphite', rules)
    expect(sheet.textContent?.endsWith(rules)).toBe(true)
    expect(sheet.textContent).not.toContain('--am-ornament')
    setThemeSheet(sheet, 'graphite', '')
    expect(sheet.textContent).not.toContain(rules)
    expect(sheet.textContent).not.toContain('--am-ornament')
  } finally {
    sheet.remove()
  }
})
