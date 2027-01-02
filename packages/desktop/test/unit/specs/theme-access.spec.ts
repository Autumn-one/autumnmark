import { describe, expect, it, vi } from 'vitest'
import { DONATION_THEME_ACCESS_DENIED, ThemeDonations } from '../../../src/main/preferences/themeDonations'
import { isOnlineThemeAccessError, ONLINE_THEME_ACCESS_DENIED } from '@shared/stargazer'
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

describe.each(['liquid-glass-light', 'liquid-glass'])('Star access for %s', base => {
  const copy = { ...privateTheme, id: `local:${base}:copy`, base }
  const effect = { ...privateTheme, id: 'local:light:effects', experience: base }
  const themes = [copy, effect, privateTheme]
  const denied = new ThemeAccess(new Map(), themes, new ThemeDonations('donor'))
  const granted = new ThemeAccess(new Map(), themes, undefined, true)

  it('checks direct selections, local IDs and both dependencies without a plugin', () => {
    for (const key of ['theme', 'lightModeTheme', 'darkModeTheme']) {
      for (const id of [base, copy.id, effect.id, `local:${base}:new`]) {
        expect(denied.prepare({ [key]: id })).toBeNull()
        expect(() => denied.requireAccess(id)).toThrow(ONLINE_THEME_ACCESS_DENIED)
        expect(granted.prepare({ [key]: id })).toEqual({ [key]: id })
        expect(() => granted.requireAccess(id)).not.toThrow()
      }
    }
    for (const input of [{ ...privateTheme, base }, { ...privateTheme, experience: base }]) {
      expect(denied.prepare({ localThemes: [input] })).toBeNull()
      expect(() => denied.requireAccess(input.id, input)).toThrow(ONLINE_THEME_ACCESS_DENIED)
    }
    expect(denied.prepare({ theme: 'airmail' })).toEqual({ theme: 'airmail' })
  })

  it('hides locked copies while preserving them on disk and keeping donation checks independent', () => {
    const prefs = { ...preferenceDefaults(), theme: copy.id, localThemes: themes }
    expect(denied.visible(prefs)).toMatchObject({
      theme: base === 'liquid-glass' ? 'violet-diary' : 'pine-ink', localThemes: [privateTheme]
    })
    expect(denied.prepare({ localThemes: [] })).toEqual({ localThemes: [copy, effect] })
    expect(granted.visible(prefs)).toEqual(prefs)
    const donations = new ThemeDonations('non-donor', { builtin: [base] })
    expect(() => new ThemeAccess(new Map(), [], donations, true).requireAccess(base)).toThrow(DONATION_THEME_ACCESS_DENIED)
  })
})

describe('per-theme donation rules', () => {
  const plugins = new Map([['night-sky', true]])
  const marked: LocalTheme = { ...paper, catalog: { id: 'test/paper', revision: 2, donationOnly: true } }
  const rules = { builtin: ['airmail'], local: [privateTheme.id], plugin: ['night-sky'] }

  it.each(['open', 'donor'] as const)('does not replace Star checks in %s mode', eligibility => {
    const donations = new ThemeDonations(eligibility, rules)
    const themes = [marked, privateTheme, hybrid]
    const prefs = { ...preferenceDefaults(), localThemes: themes }
    const withStar = new ThemeAccess(plugins, themes, donations, true)
    const withoutStar = new ThemeAccess(plugins, themes, donations, false)
    expect(withStar.visible(prefs).localThemes).toEqual(themes)
    expect(withoutStar.visible(prefs).localThemes).toEqual([privateTheme])
    expect(withoutStar.prepare({ theme: 'airmail' })).toEqual({ theme: 'airmail' })
    expect(withoutStar.prepare({ theme: 'night-sky' })).toBeNull()
    expect(withStar.prepare({ theme: marked.id })).toBeTruthy()
  })

  it('keeps builtin, custom, catalog and plugin identities distinct and follows dependencies', () => {
    const donations = new ThemeDonations('non-donor', rules)
    const other = { ...privateTheme, id: 'local:light:other' }
    const themes = [marked, privateTheme, hybrid, other]
    const withStar = new ThemeAccess(plugins, themes, donations, true)
    expect(withStar.visible({ ...preferenceDefaults(), localThemes: themes }).localThemes).toEqual([other])
    expect(withStar.prepare({ localThemes: [other] })?.localThemes).toEqual([other, marked, privateTheme, hybrid])
    expect(withStar.prepare({ theme: 'night-sky' })).toBeNull()
    expect(withStar.prepare({ theme: marked.id })).toBeNull()
    expect(withStar.prepare({ theme: 'local:airmail:new' })).toBeNull()
    expect(withStar.prepare({ localThemes: [{ ...other, experience: 'airmail' }] })).toBeNull()
    expect(() => withStar.requireAccess('airmail')).toThrow(DONATION_THEME_ACCESS_DENIED)
    expect(() => withStar.requireAccess(privateTheme.id)).toThrow(DONATION_THEME_ACCESS_DENIED)
    expect(() => withStar.requireAccess(marked.id, { ...marked, catalog: undefined })).toThrow(DONATION_THEME_ACCESS_DENIED)
    expect(() => withStar.requireAccess(other.id, { ...other, experience: 'night-sky' })).toThrow(DONATION_THEME_ACCESS_DENIED)
    expect(() => donations.requireCatalog({ id: 'night-sky', base: 'light' })).not.toThrow()
    expect(isOnlineThemeAccessError(new Error(DONATION_THEME_ACCESS_DENIED))).toBe(false)
  })

  it('resolves a catalog rule by publication ID across installations and revisions', () => {
    const donations = new ThemeDonations('non-donor', { catalog: ['test/paper'] })
    const next = { ...paper, id: 'local:light:replacement', catalog: { id: 'test/paper', revision: 9, donationOnly: false } }
    expect(donations.blocksTheme(paper)).toBe(true)
    expect(donations.blocksTheme(next)).toBe(true)
    expect(donations.blocksTheme({ ...paper, catalog: { id: 'test/plain', revision: 2 } })).toBe(false)
    expect(donations.blocksTheme({ ...next, catalog: undefined })).toBe(false)
  })

  it('keeps a light and dark fallback even when both preferred defaults are marked', () => {
    const donations = new ThemeDonations('non-donor', { builtin: ['light', 'dark', 'pine-ink', 'violet-diary'] })
    const restricted = new ThemeAccess(plugins, [], donations, true)
    const prefs = preferenceDefaults(true)
    const fallback = restricted.fallback(prefs)
    expect(fallback).toEqual({ theme: 'dark', lightModeTheme: 'light', darkModeTheme: 'dark' })
    expect(restricted.fallback({ ...prefs, ...fallback })).toEqual({})
  })

  it('only replaces the hidden previous copy when installing a matching newer free release', () => {
    const other = { ...marked, id: 'local:light:other', catalog: { id: 'other', revision: 1, donationOnly: true } }
    const policy = new ThemeAccess(plugins, [marked, other], new ThemeDonations('non-donor'), true)
    const next = { id: 'test/paper', revision: 3, donationOnly: false }
    const free = { ...paper, id: 'local:light:new', catalog: next }
    const patch = { localThemes: [free], theme: free.id }
    expect(policy.prepare(patch, next)?.localThemes).toEqual([free, other])
    expect(policy.prepare({ localThemes: [] }, next)?.localThemes).toEqual([marked, other])
    expect(policy.prepare({ localThemes: [privateTheme] })?.localThemes).toEqual([privateTheme, marked, other])
  })

  it.each(['open', 'donor'] as const)('remembers published flags without changing access in %s mode', eligibility => {
    const donations = new ThemeDonations(eligibility)
    const changed = vi.fn()
    donations.onChange = changed
    donations.setPublished('catalog', [{ id: 'paper', donationOnly: true }])
    expect(donations.isDonationOnly('catalog', 'paper')).toBe(true)
    expect(donations.blocked('catalog', 'paper')).toBe(false)
    expect(donations.isDonationOnly('plugin', 'paper')).toBe(false)
    donations.setPublished('catalog', [{ id: 'paper', donationOnly: false }])
    expect(donations.isDonationOnly('catalog', 'paper')).toBe(false)
    expect(changed).not.toHaveBeenCalled()
  })

  it('prevents catalog metadata stripping even while donation checks are open', () => {
    const policy = new ThemeAccess(plugins, [marked], new ThemeDonations(), true)
    const next = { id: 'test/paper', revision: 3, donationOnly: false }
    expect(policy.prepare({ localThemes: [{ ...marked, catalog: undefined }] })).toBeNull()
    expect(policy.prepare({ localThemes: [paper] })).toBeNull()
    const update = { localThemes: [{ ...marked, catalog: next }] }
    expect(policy.prepare(update)).toBeNull()
    expect(policy.prepare(update, next)).toEqual(update)
  })
})
