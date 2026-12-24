import { isFeaturedTheme, themeBaseId } from '../common/theme'
import type { LocalTheme } from './localTheme'

export const channels = ['music', 'ambient', 'effects', 'voice'] as const
export type Channel = typeof channels[number]
export type SoundPack = Partial<Record<Channel, { path: string; sha256: string }>>
export type TrackSelection = { name: string; key: string }
export const scores = ['pines', 'spring', 'orbit', 'flight', 'midnight', 'theatre', 'rift', 'reunion'] as const
export type Score = typeof scores[number]

export interface InteractionOptions {
  level: 'off' | 'gentle' | 'full'
  click: boolean
  scene: boolean
  hover: boolean
  writing: boolean
}

export interface ExperienceOptions extends InteractionOptions, Record<Channel, number> {
  id: string
  sound: boolean
  duck: boolean
  captions: boolean
  pause: boolean
  trigger: 'manual' | 'story' | 'enter' | 'all'
  score: Score | 'auto'
  tracks: Partial<Record<Channel, TrackSelection>>
}

export type AnimeTheme = 'bleach' | 'inuyasha' | 'attack-on-titan'

export function isAnimeTheme(id: string): id is AnimeTheme {
  return id === 'bleach' || id === 'inuyasha' || id === 'attack-on-titan'
}

export function defaults(id: string): ExperienceOptions {
  const interactive = isAnimeTheme(id)
  return {
    id, level: 'gentle', click: true, scene: true, hover: interactive, writing: interactive,
    sound: false, music: 30, ambient: 50, effects: 20, voice: 70, duck: true, captions: true,
    pause: true, trigger: 'manual', score: 'auto', tracks: {}
  }
}

export function experienceId(theme: LocalTheme | string): string {
  return typeof theme === 'string' ? themeBaseId(theme) : theme.experience ?? theme.base
}

export function validExperience(id: unknown): id is string {
  return typeof id === 'string' && isFeaturedTheme(id)
}

export function validSoundPack(pack: unknown): pack is SoundPack {
  if (!pack || typeof pack !== 'object' || Array.isArray(pack)) return false
  const entries = Object.entries(pack)
  return entries.length > 0 && entries.every(([key, item]) =>
    channels.some(channel => channel === key) && typeof item?.path === 'string' &&
    item.path.length <= 240 && /^(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(ogg|mp3|wav)$/i.test(item.path) &&
    typeof item.sha256 === 'string' && /^[a-f0-9]{64}$/.test(item.sha256))
}

export function optionsFor(items: ExperienceOptions[] | undefined, id: string): ExperienceOptions {
  const result = defaults(id)
  const item = items?.find(entry => entry?.id === id)
  if (!item) return result
  for (const key of ['sound', 'duck', 'captions', 'pause', 'click', 'scene', 'hover', 'writing'] as const) {
    if (typeof item[key] === 'boolean') result[key] = item[key]
  }
  if (['gentle', 'off', 'full'].includes(item.level)) result.level = item.level
  if (['manual', 'story', 'enter', 'all'].includes(item.trigger)) result.trigger = item.trigger
  if (scores.includes(item.score as Score)) result.score = item.score
  for (const key of channels) {
    if (Number.isFinite(item[key])) result[key] = Math.min(100, Math.max(0, item[key]))
    const track = item.tracks?.[key]
    if (typeof track?.key === 'string' && track.key && typeof track.name === 'string') {
      result.tracks[key] = { key: track.key, name: track.name }
    }
  }
  return result
}
