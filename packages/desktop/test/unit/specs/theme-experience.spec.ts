import { describe, expect, it, vi } from 'vitest'
import { createHash } from 'node:crypto'
import { bundledThemes } from 'common/theme'
import { sceneFor, scenes } from '@/themeExperience/registry'
import index from '../../../featured-themes.json'
import { defaults, experienceId, optionsFor, validSoundPack } from '@shared/themeExperience'
import { isLocalTheme } from '@shared/localTheme'
import { ThemeCatalogDownload } from '../../../src/main/ipc/themeCatalogDownload'

describe('theme experience', () => {
  it('only restores a valid previous intensity for a disabled theme', () => {
    const disabled = { ...defaults('pine-ink'), level: 'off' as const }
    expect(optionsFor([disabled], disabled.id).lastLevel).toBeUndefined()
    const previous = { ...disabled, lastLevel: 'full' as const }
    expect(optionsFor([previous], disabled.id).lastLevel).toBe('full')
    expect(optionsFor([previous], 'airmail').lastLevel).toBeUndefined()
    expect(optionsFor([{ ...previous, level: 'gentle' }], disabled.id).lastLevel).toBeUndefined()
    expect(optionsFor([{ ...previous, lastLevel: 'off' } as never], disabled.id).lastLevel).toBeUndefined()
  })

  it.each(bundledThemes)('enables all pointer gestures for $id and respects saved opt-outs', ({ id }) => {
    const original = defaults(id)
    expect(original).toMatchObject({ click: true, scene: true, hover: true })
    const saved = { ...original, click: false, hover: false }
    expect(optionsFor([saved], id)).toMatchObject({ click: false, hover: false, scene: true })
  })

  it('lists only non-vocal tracks for every featured scene', () => {
    expect(Object.keys(scenes)).toHaveLength(bundledThemes.length)
    for (const { id } of bundledThemes) {
      const scene = scenes[id]
      const files = index.themes[id].files
      for (const track of [scene.music, scene.ambient, scene.effects]) {
        expect(files).toHaveProperty(['themeAudio/sounds/' + track + '.ogg'])
      }
      expect(files).not.toHaveProperty(['themeAudio/sounds/' + id + '.ogg'])
      expect(files).not.toHaveProperty(['themeAudio/sounds/goal.ogg'])
    }
    expect(sceneFor('toString')).toBeUndefined()
    expect(sceneFor('nord')).toBeUndefined()
  })

  it('keeps quiet defaults and isolates each theme and its local copies', () => {
    const settings = [{ ...defaults('pine-ink'), sound: true, ambient: 102, level: 'off' as const }]
    expect(optionsFor(settings, 'pine-ink')).toMatchObject({ sound: true, ambient: 100, level: 'off' })
    expect(optionsFor(settings, 'local:pine-ink:copy')).toMatchObject({ sound: false, hover: false, writing: false })
    expect(optionsFor([{ ...defaults('test'), sound: 'true' } as never], 'test').sound).toBe(false)
  })

  it('ignores legacy speech preferences and keeps only a configured recording', () => {
    const saved = { ...defaults('pine-ink'), language: 'ja', sound: true, trigger: 'all' as const }
    const empty = optionsFor([saved], saved.id)
    expect(empty).not.toHaveProperty('language')
    expect(empty.tracks.voice).toBeUndefined()
    const voice = { key: 'pine-ink/voice', name: 'dialogue.ogg' }
    expect(optionsFor([{ ...saved, tracks: { voice } }], saved.id).tracks.voice).toEqual(voice)
  })

  it('accepts only registered themes, relative media paths, recognized channels and verified assets', async() => {
    const sha = (data: string) => createHash('sha256').update(data).digest('hex')
    const asset = { path: 'album/track.ogg', sha256: sha('sample') }
    const theme = { version: 1 as const, id: 'local:nord:12345678-1234-4567-8234-123456789012', name: 'Local',
      base: 'nord', values: {}, experience: 'pine-ink', soundPack: { voice: asset } }
    expect(isLocalTheme(theme)).toBe(true)
    expect(experienceId(theme)).toBe('pine-ink')
    expect(isLocalTheme({ ...theme, experience: 'unknown' })).toBe(false)
    for (const path of ['../track.ogg', 'https://example.com/a.ogg', 'file:///a.wav', 'a.js', '/test.mp3']) {
      expect(validSoundPack({ voice: { ...asset, path } })).toBe(false)
    }
    expect(validSoundPack({ unknown: asset })).toBe(false)
    const data = JSON.stringify(theme)
    const entry = { id: 'example', revision: 1, base: 'nord', name: 'Local', author: 'A', path: 't.theme.json', sha256: sha(data) }
    const fetcher = vi.fn(async(url: string) => new Response(url.endsWith('.json') ? data : 'sample'))
    const catalog = new ThemeCatalogDownload('', '1.0.0', fetcher)
    await catalog.download(entry)
    expect(fetcher).toHaveBeenCalledTimes(1)
    const sounds = await catalog.soundPack(entry)
    expect(new TextDecoder().decode(sounds.voice)).toBe('sample')
    fetcher.mockResolvedValueOnce(new Response('changed'))
    await expect(catalog.soundPack(entry)).rejects.toThrow('checksum')
  })
})
