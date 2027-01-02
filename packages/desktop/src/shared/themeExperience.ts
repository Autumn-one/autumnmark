import { missingPlugin, themePlugin, pluginId } from './themePlugin'
import { hasFeaturedPack, themeBaseId } from '../common/theme'
import type { LocalTheme } from './localTheme'

export const channels = ['music', 'ambient', 'effects', 'voice'] as const
export type Channel = typeof channels[number]
export type SoundPack = Partial<Record<Channel, { path: string; sha256: string }>>
export type TrackSelection = { name: string; key: string }
export const scores = ['pines', 'spring', 'orbit', 'flight', 'midnight', 'theatre'] as const
export function scoreChoices(id: string): readonly string[] {
  const plugin = themePlugin(themeBaseId(id))
  if (!plugin) return scores
  return [...new Set([...scores, ...Object.keys(plugin.options.labels?.en?.scores ?? {})])]
}

export const gestureKeys = [
  'charge', 'wheel', 'flick', 'circle', 'dwell', 'stroke', 'middle', 'arrival', 'departure', 'combo', 'selection'
] as const
export type PointerGesture = typeof gestureKeys[number]
export const interactionFlags = ['click', 'scene', 'hover', 'writing', ...gestureKeys] as const

export interface InteractionOptions extends Record<PointerGesture, boolean> {
  level: 'off' | 'gentle' | 'full'
  click: boolean
  scene: boolean
  hover: boolean
  writing: boolean
}

export interface ExperienceOptions extends InteractionOptions, Record<Channel, number> {
  id: string
  lastLevel?: Exclude<InteractionOptions['level'], 'off'>
  sound: boolean
  duck: boolean
  captions: boolean
  pause: boolean
  trigger: 'manual' | 'story' | 'enter' | 'all'
  score: string
  tracks: Partial<Record<Channel, TrackSelection>>
}

export function defaults(id: string): ExperienceOptions {
  const featured = hasFeaturedPack(id)
  return {
    id, level: 'gentle', click: true, scene: true, hover: featured, writing: themePlugin(id)?.options.writing ?? false,
    charge: featured, wheel: featured, flick: featured, circle: featured, dwell: featured,
    stroke: featured, middle: featured, arrival: featured, departure: featured, combo: featured, selection: featured,
    sound: false, music: 30, ambient: 50, effects: 20, voice: 70, duck: true, captions: true,
    pause: true, trigger: 'manual', score: 'auto', tracks: {}
  }
}

export function experienceId(theme: LocalTheme | string): string {
  return typeof theme === 'string' ? themeBaseId(theme) : theme.experience ?? theme.base
}

export function validExperience(id: unknown): id is string {
  return typeof id === 'string' && (hasFeaturedPack(id) || !!missingPlugin(id))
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
  // Older profiles could only opt out of clicks and pointer motion as a group.
  for (const key of gestureKeys) {
    const group = ['charge', 'stroke', 'middle', 'combo'].includes(key) ? 'click' : 'hover'
    const enabled = key === 'selection' ? result.hover || result.click : result[group]
    result[key] = typeof item[key] === 'boolean' ? item[key] : result[key] && enabled
  }
  if (['gentle', 'off', 'full'].includes(item.level)) result.level = item.level
  if (item.level === 'off' && (item.lastLevel === 'gentle' || item.lastLevel === 'full')) result.lastLevel = item.lastLevel
  if (['manual', 'story', 'enter', 'all'].includes(item.trigger)) result.trigger = item.trigger
  if (pluginId(item.score) && scoreChoices(id).includes(item.score)) result.score = item.score
  for (const key of channels) {
    if (Number.isFinite(item[key])) result[key] = Math.min(100, Math.max(0, item[key]))
    const track = item.tracks?.[key]
    if (typeof track?.key === 'string' && track.key && typeof track.name === 'string') {
      result.tracks[key] = { key: track.key, name: track.name }
    }
  }
  return result
}
