import type { featuredThemes } from 'common/theme'
import type { Score } from '@shared/themeExperience'
import type { ArcEffect } from '../themeInteraction/arcs'

type Effect = 'ink' | 'petal' | 'plane' | 'butterfly' | 'stars' | 'orbit' | 'galaxy' | 'moon' | 'gold' | 'leaf' |
  'feather' | 'seal' | 'ripple' | 'lights' | 'pixels' | 'wake' | 'clash' | 'cascade' | 'embers' | 'lightning' | 'rain' | 'water' |
  'void' | 'flash' | 'shadow' | 'nail' | 'slash' | ArcEffect
type Ambience = 'brook' | 'leaves' | 'rain' | 'waves' | 'space' | 'falls'
type Sound = 'drop' | 'chime' | 'paper' | 'bell' | 'spark' | 'wing' | 'leaf' | 'skip' | 'rustle'

function scene(effect: Effect, music: Score, ambient: Ambience, effects: Sound, primary: string, secondary: string) {
  return { effect, music, ambient, effects, primary, secondary }
}

export type Scene = ReturnType<typeof scene> & { slot?: number }
export const scenes = {
  fujihana: scene('water', 'midnight', 'brook', 'drop', '#77d6df', '#e0bc82'),
  bleach: scene('butterfly', 'midnight', 'rain', 'wing', '#ff6c5c', '#fffaf2'),
  inuyasha: scene('leaf', 'spring', 'leaves', 'chime', '#ac3923', '#cc84c8'),
  'attack-on-titan': scene('feather', 'flight', 'waves', 'spark', '#28614e', '#c69a56'),
  hinata: scene('leaf', 'spring', 'leaves', 'chime', '#ce7137', '#9474b6'),
  jujutsu: scene('void', 'rift', 'rain', 'spark', '#467fff', '#89d2ff'),
  kimimaro: scene('ripple', 'pines', 'rain', 'drop', '#428373', '#ae382e'),
  'xianni-teng': scene('seal', 'rift', 'rain', 'bell', '#ff897b', '#ce9c70'),
  'xianni-heaven': scene('gold', 'theatre', 'leaves', 'chime', '#d89539', '#fff1bb'),
  'xianni-moon': scene('stars', 'orbit', 'space', 'spark', '#91defd', '#edabdf'),
  'shonan-summer': scene('leaf', 'flight', 'waves', 'bell', '#719836', '#e1b634'),
  'marineford-embers': scene('fireOath', 'flight', 'waves', 'spark', '#e45721', '#ffce79'),
  'seven-gods': scene('dragonSeal', 'theatre', 'falls', 'bell', '#ffd989', '#ef8244'),
  'rain-bells': scene('lastBell', 'midnight', 'rain', 'bell', '#c9cbd8', '#ed6376'),
  'namek-awakening': scene('kiSurge', 'flight', 'space', 'spark', '#ffae14', '#fff3aa'),
  'kikyo-starlight': scene('spiritArrow', 'reunion', 'brook', 'chime', '#d8bbff', '#97f3eb'),
  'tianya-dance': scene('moonBlade', 'pines', 'brook', 'wing', '#4995cb', '#f4a0bb'),
  'august-story': scene('pixels', 'spring', 'leaves', 'spark', '#218eee', '#f7bc30'),
  'merry-voyage': scene('wake', 'reunion', 'waves', 'drop', '#37bcce', '#ffdc80'),
  'pine-ink': scene('ink', 'pines', 'brook', 'drop', '#378272', '#dfac49'),
  'sakura-breeze': scene('petal', 'spring', 'leaves', 'chime', '#f598b9', '#d2608a'),
  'moonlit-sakura': scene('petal', 'pines', 'rain', 'chime', '#ffae99', '#dfae37'),
  'airmail': scene('plane', 'flight', 'waves', 'paper', '#4484d0', '#77bfdc'),
  'begonia-letter': scene('butterfly', 'spring', 'leaves', 'rustle', '#de747e', '#ebad57'),
  'zodiac-cosmos': scene('stars', 'theatre', 'space', 'bell', '#e6b653', '#56d3bc'),
  'night-orbit': scene('orbit', 'orbit', 'space', 'spark', '#abf4ff', '#9a91ff'),
  'spiral-galaxy': scene('galaxy', 'orbit', 'space', 'spark', '#e6a9ff', '#77e2ff'),
  'spiral-night': scene('galaxy', 'midnight', 'space', 'spark', '#ffb2ce', '#9d95ff'),
  'planetary-atlas': scene('orbit', 'flight', 'space', 'chime', '#368a88', '#da8b45'),
  'celestial-planet': scene('orbit', 'theatre', 'space', 'bell', '#ff9849', '#ffdc85'),
  'violet-diary': scene('moon', 'spring', 'rain', 'chime', '#e9b0ff', '#ffe1be'),
  'grand-theatre': scene('gold', 'theatre', 'space', 'bell', '#ffd076', '#fff4cb'),
  'konoha-dawn': scene('leaf', 'flight', 'leaves', 'leaf', '#73aa43', '#f9b32b'),
  'konoha-scroll': scene('leaf', 'pines', 'leaves', 'bell', '#98ae43', '#eb8127'),
  'akatsuki-night': scene('feather', 'midnight', 'rain', 'wing', '#c54e59', '#675476'),
  'akatsuki-moon': scene('seal', 'midnight', 'rain', 'bell', '#ff4145', '#ffa28c'),
  'valley-scar': scene('clash', 'rift', 'rain', 'spark', '#ff945e', '#96dbed'),
  'valley-rift': scene('ripple', 'rift', 'brook', 'skip', '#559ca8', '#df8039'),
  'valley-reunion': scene('lights', 'reunion', 'falls', 'spark', '#ffae54', '#85b5ff')
} satisfies Record<typeof featuredThemes[number]['id'], Scene>

export function sceneFor(id: string): Scene | undefined {
  return Object.hasOwn(scenes, id) ? scenes[id as keyof typeof scenes] : undefined
}

export const cues = ['tap', 'scene', 'story', 'task', 'heading', 'save', 'milestone'] as const
export type Cue = typeof cues[number]
export function isCue(value: unknown): value is Cue {
  return cues.some(cue => cue === value)
}
