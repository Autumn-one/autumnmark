import type { featuredThemes } from 'common/theme'
import type { AnimeTheme, Score } from '@shared/themeExperience'
import type { ArcEffect } from '../themeInteraction/arcs'

type Effect = ArcEffect | AnimeTheme | 'void' | 'water'
type CoverEffect = 'cascade' | 'embers' | 'lightning' | 'rain' | 'butterfly' | 'petal' | 'flash' | 'shadow' | 'nail' | 'slash'
type Ambience = 'brook' | 'leaves' | 'rain' | 'waves' | 'space' | 'falls'
type Sound = 'drop' | 'chime' | 'paper' | 'bell' | 'spark' | 'wing' | 'leaf' | 'skip' | 'rustle'

export interface Scene {
  effect: Effect | CoverEffect
  slot?: number
  music: Score
  ambient: Ambience
  effects: Sound
  primary: string
  secondary: string
}

function scene(effect: Effect, music: Score, ambient: Ambience, effects: Sound, primary: string, secondary: string): Scene {
  return { effect, music, ambient, effects, primary, secondary }
}

export const scenes = {
  'code-geass': scene('requiem', 'theatre', 'rain', 'bell', '#f6536c', '#e5bf83'),
  haku: scene('frost', 'midnight', 'brook', 'chime', '#47859d', '#95d9ee'),
  fujihana: scene('water', 'midnight', 'brook', 'drop', '#77d6df', '#e0bc82'),
  tempest: scene('tempest', 'midnight', 'waves', 'wing', '#ff755b', '#80e5e0'),
  eren: scene('paths', 'flight', 'waves', 'spark', '#e9bc84', '#96dadf'),
  dorothy: scene('westWind', 'flight', 'rain', 'chime', '#ff96bf', '#a9beff'),
  'mar-heaven': scene('magicStones', 'flight', 'leaves', 'chime', '#28508a', '#edb143'),
  parasyte: scene('symbiosis', 'midnight', 'rain', 'paper', '#ab422e', '#146368'),
  bleach: scene('bleach', 'midnight', 'rain', 'wing', '#ff6c5c', '#fffaf2'),
  inuyasha: scene('inuyasha', 'spring', 'leaves', 'chime', '#ac3923', '#cc84c8'),
  'attack-on-titan': scene('attack-on-titan', 'flight', 'waves', 'spark', '#28614e', '#c69a56'),
  shanks: scene('shanks', 'rift', 'waves', 'spark', '#ff4934', '#f5bd7c'),
  bijuu: scene('bijuu', 'rift', 'waves', 'spark', '#ff8044', '#ffde90'),
  'moon-lions': scene('moonLions', 'midnight', 'leaves', 'spark', '#85dfff', '#c3abff'),
  hinata: scene('lionGuard', 'spring', 'leaves', 'chime', '#ce7137', '#9474b6'),
  jujutsu: scene('void', 'rift', 'rain', 'spark', '#467fff', '#89d2ff'),
  berserk: scene('berserk', 'rift', 'rain', 'spark', '#ff512b', '#dde6f5'),
  'huang-tiandi': scene('huang', 'rift', 'waves', 'spark', '#efc781', '#74ccff'),
  'willow-god': scene('willow', 'pines', 'brook', 'drop', '#90dfbe', '#e5c37e'),
  'shi-yi': scene('shiYi', 'rift', 'space', 'spark', '#e9be78', '#75e5ce'),
  'twin-shi': scene('twinShi', 'rift', 'space', 'spark', '#ffba45', '#69f6ff'),
  'double-pupils': scene('doublePupils', 'rift', 'space', 'spark', '#7ce3df', '#ebc58a'),
  'sand-bone': scene('sandBone', 'rift', 'leaves', 'rustle', '#b44326', '#e8ab49'),
  kimimaro: scene('ivoryDance', 'pines', 'rain', 'drop', '#428373', '#ae382e'),
  'xianni-danxin': scene('danxin', 'reunion', 'waves', 'spark', '#87e2ce', '#f3d59f'),
  'xianni-teng': scene('bloodMoon', 'rift', 'rain', 'bell', '#ff897b', '#ce9c70'),
  'xianni-heaven': scene('heavenWheel', 'theatre', 'leaves', 'chime', '#d89539', '#fff1bb'),
  'xianni-moon': scene('soulPearl', 'orbit', 'space', 'spark', '#91defd', '#edabdf'),
  'shonan-summer': scene('coastLine', 'flight', 'waves', 'bell', '#719836', '#e1b634'),
  'marineford-embers': scene('fireOath', 'flight', 'waves', 'spark', '#e45721', '#ffce79'),
  'huo-linger': scene('fireMulberry', 'reunion', 'leaves', 'spark', '#ff985f', '#ffda9e'),
  'seven-gods': scene('dragonSeal', 'theatre', 'falls', 'bell', '#ffd989', '#ef8244'),
  monv: scene('jietian', 'midnight', 'brook', 'chime', '#ffba5c', '#ff5075'),
  'rain-bells': scene('lastBell', 'midnight', 'rain', 'bell', '#c9cbd8', '#ed6376'),
  'gear-fourth': scene('gearFourth', 'rift', 'waves', 'spark', '#ff5038', '#ffbc6e'),
  'eight-gates': scene('eightGates', 'rift', 'leaves', 'spark', '#ff5337', '#ffcb89'),
  'namek-awakening': scene('kiSurge', 'flight', 'space', 'spark', '#ffae14', '#fff3aa'),
  'kikyo-starlight': scene('spiritArrow', 'reunion', 'brook', 'chime', '#d8bbff', '#97f3eb'),
  'tianya-dance': scene('moonBlade', 'pines', 'brook', 'wing', '#4995cb', '#f4a0bb'),
  youji: scene('youji', 'midnight', 'brook', 'wing', '#ff9086', '#e5d4ff'),
  'august-story': scene('pixelWings', 'spring', 'leaves', 'spark', '#218eee', '#f7bc30'),
  'merry-voyage': scene('seaChart', 'reunion', 'waves', 'drop', '#37bcce', '#ffdc80'),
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
  'konoha-dawn': scene('sunlitLeaves', 'flight', 'leaves', 'leaf', '#73aa43', '#f9b32b'),
  'konoha-scroll': scene('unroll', 'pines', 'leaves', 'bell', '#98ae43', '#eb8127'),
  'akatsuki-night': scene('ravenFlight', 'midnight', 'rain', 'wing', '#c54e59', '#675476'),
  'six-paths': scene('sixPaths', 'rift', 'rain', 'spark', '#d6a4ff', '#ff6069'),
  madara: scene('madara', 'rift', 'rain', 'spark', '#ff5650', '#dbac80'),
  'akatsuki-moon': scene('crimsonIris', 'midnight', 'rain', 'bell', '#ff4145', '#ffa28c'),
  shisui: scene('shisui', 'midnight', 'brook', 'leaf', '#89e3c3', '#fa4c46'),
  itachi: scene('crowMoon', 'midnight', 'rain', 'wing', '#ff3944', '#f8c2b9'),
  'valley-scar': scene('clash', 'rift', 'rain', 'spark', '#ff945e', '#96dbed'),
  'valley-rift': scene('ripple', 'rift', 'brook', 'skip', '#559ca8', '#df8039'),
  'valley-reunion': scene('lights', 'reunion', 'falls', 'spark', '#ffae54', '#85b5ff')
} satisfies Record<typeof featuredThemes[number]['id'], Scene>

export function sceneFor(id: string): Scene | undefined {
  return Object.hasOwn(scenes, id) ? scenes[id as keyof typeof scenes] : undefined
}

export const battleSounds = { wheel: 'skyfall', circle: 'altar', middle: 'shatter' } as const
export const cues = ['tap', 'scene', 'story', 'task', 'heading', 'save', 'milestone', 'wheel', 'circle', 'middle'] as const
export type Cue = typeof cues[number]
export function isCue(value: unknown): value is Cue {
  return cues.some(cue => cue === value)
}
