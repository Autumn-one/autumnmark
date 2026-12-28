import { describe, expect, it } from 'vitest'
import { ThemeAccess } from '../../../src/main/preferences/themeAccess'
import { preferenceDefaults } from '../../../src/main/preferences/preferenceFile'
import type { LocalTheme } from '@shared/localTheme'

const paper: LocalTheme = {
  version: 1, id: 'local:light:paper', name: 'Paper', base: 'light',
  catalog: { id: 'test/paper', revision: 2 }, values: {}
}
const privateTheme: LocalTheme = { version: 1, id: 'local:light:private', name: 'Private', base: 'light', values: {} }
const hybrid: LocalTheme = { ...privateTheme, id: 'local:light:effects', experience: 'night-sky' }
const library = [paper, privateTheme, hybrid]
const access = new ThemeAccess(new Map([['night-sky', true]]), library)

describe('loss of Star access', () => {
  it('replaces only protected selections and hides plugin-dependent copies', () => {
    const prefs = { ...preferenceDefaults(), localThemes: library, theme: 'night-sky',
      darkModeTheme: 'night-sky', lightModeTheme: paper.id }
    expect(access.visible(prefs)).toMatchObject({
      theme: 'violet-diary', darkModeTheme: 'violet-diary', lightModeTheme: 'pine-ink',
      localThemes: [privateTheme]
    })
    expect(access.fallback({ ...prefs, theme: privateTheme.id })).not.toHaveProperty('theme')
    expect(access.fallback({ ...prefs, theme: paper.id })).toMatchObject({ theme: 'pine-ink' })
    expect(prefs.localThemes).toEqual(library)
  })

  it('preserves locked copies during edits and refuses stale theme selections', () => {
    expect(access.prepare({ localThemes: [] })).toEqual({ localThemes: [paper, hybrid] })
    expect(access.prepare({ theme: 'night-sky' })).toBeNull()
    expect(access.prepare({ theme: hybrid.id })).toBeNull()
    expect(access.prepare({ darkModeTheme: 'local:night-sky:copy' })).toBeNull()
    expect(access.prepare({ lightModeTheme: paper.id })).toBeNull()
    expect(access.prepare({ localThemes: [{ ...privateTheme, id: paper.id }] })).toBeNull()
    expect(access.prepare({ theme: privateTheme.id })).toEqual({ theme: privateTheme.id })
  })
})
