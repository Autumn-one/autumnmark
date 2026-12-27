import { themePlugin } from '../../../shared/themePlugin'
import type { bundledThemes } from 'common/theme'

export interface Scene {
  effect: string
  slot?: number
  music: string
  ambient: string
  effects: string
  primary: string
  secondary: string
}

function scene(effect: string, music: string, ambient: string, effects: string, primary: string, secondary: string): Scene {
  return { effect, music, ambient, effects, primary, secondary }
}

export const scenes = {
  'pine-ink': scene('pineMoon', 'pines', 'brook', 'drop', '#378272', '#dfac49'),
  'sakura-breeze': scene('springBranch', 'spring', 'leaves', 'chime', '#f598b9', '#d2608a'),
  'moonlit-sakura': scene('moonFan', 'pines', 'rain', 'chime', '#ffae99', '#dfae37'),
  'airmail': scene('paperFlight', 'flight', 'waves', 'paper', '#4484d0', '#77bfdc'),
  'begonia-letter': scene('begoniaPost', 'spring', 'leaves', 'rustle', '#de747e', '#ebad57'),
  'zodiac-cosmos': scene('zodiacDial', 'theatre', 'space', 'bell', '#e6b653', '#56d3bc'),
  'night-orbit': scene('nightFlight', 'orbit', 'space', 'spark', '#abf4ff', '#9a91ff'),
  'spiral-galaxy': scene('spiralArms', 'orbit', 'space', 'spark', '#e6a9ff', '#77e2ff'),
  'spiral-night': scene('meteorShower', 'midnight', 'space', 'spark', '#ffb2ce', '#9d95ff'),
  'planetary-atlas': scene('brassAtlas', 'flight', 'space', 'chime', '#368a88', '#da8b45'),
  'celestial-planet': scene('solarFlare', 'theatre', 'space', 'bell', '#ff9849', '#ffdc85'),
  'violet-diary': scene('violetQuill', 'spring', 'rain', 'chime', '#e9b0ff', '#ffe1be'),
  'grand-theatre': scene('encore', 'theatre', 'space', 'bell', '#ffd076', '#fff4cb'),
} satisfies Record<typeof bundledThemes[number]['id'], Scene>

export function sceneFor(id: string): Scene | undefined {
  const preset = themePlugin(id)?.options.scene
  if (preset) return { ...preset, effect: 'plugin' }
  return Object.hasOwn(scenes, id) ? scenes[id as keyof typeof scenes] : undefined
}

export const cues = ['tap', 'scene', 'story', 'task', 'heading', 'save', 'milestone', 'wheel', 'circle', 'middle'] as const
export type Cue = typeof cues[number]
export function isCue(value: unknown): value is Cue {
  return cues.some(cue => cue === value)
}
