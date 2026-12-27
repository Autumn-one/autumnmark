import type { featuredThemes } from 'common/theme'
import type { Design } from './motion'
import { kimimaro, haku, fujihana, hinata, jujutsu } from './winter'
import { shanks } from '../shanks/effects'
import { bijuu } from '../bijuu'
import { moonLions } from '../moonLions/ink'
import { shisui } from '../shisui'
import { sixPaths } from '../sixPaths'
import { youji } from '../youji'
import { madara } from '../madara'
import { tempest } from '../tempest'
import { eren } from '../eren/gestures'
import { dorothy } from '../dorothy/gestures'
import { marHeaven } from '../mar/gestures'
import { berserk } from '../berserk/gestures'
import { monv } from '../monv'
import { huang } from '../huang/gestures'
import { danxin } from '../danxin/gestures'
import { willow } from '../willow/gestures'
import { shiYi } from '../shiYi'
import { fireMulberry } from '../fireMulberry/gestures'
import { doublePupils } from '../doublePupils'
import { twinShi } from '../twinShi/gestures'
import { sandBone } from '../sandBone/gestures'
import { parasyte } from '../parasyte/gestures'
import { geass } from '../geass'
import { gearFourth } from '../gearFourth'
import { eightGates } from '../eightGates'
import { marinefordEmbers } from '../marineford/gestures'
import { bleach } from './bleach'
import { xianniMoon } from '../moon'
import { xianniHeaven } from '../heaven'
import { inuyasha, attackOnTitan, kikyoStarlight, tianyaDance } from './blades'
import {
  valleyScar,
  valleyRift,
  valleyReunion,
  akatsukiNight,
  akatsukiMoon,
  konohaDawn,
  konohaScroll
} from './valley'
import {
  xianniTeng,
  sevenGods,
  rainBells
} from './legends'
import { itachi } from '../itachi'
import { namekAwakening } from '../namek/gestures'
import { shonanSummer, augustStory, merryVoyage, airmail } from './summer'
import {
  pineInk,
  sakuraBreeze,
  moonlitSakura,
  begoniaLetter,
  violetDiary,
  grandTheatre
} from './garden'
import {
  planetaryAtlas,
  zodiacCosmos,
  nightOrbit,
  spiralGalaxy,
  spiralNight,
  celestialPlanet
} from './sky'

export const designs = {
  youji,
  'six-paths': sixPaths,
  madara,
  berserk,
  monv,
  'huang-tiandi': huang,
  'xianni-danxin': danxin,
  'willow-god': willow,
  'shi-yi': shiYi,
  'huo-linger': fireMulberry,
  'double-pupils': doublePupils,
  'twin-shi': twinShi,
  'sand-bone': sandBone,
  kimimaro,
  haku,
  fujihana,
  hinata,
  shanks,
  bijuu,
  'moon-lions': moonLions,
  jujutsu,
  tempest,
  eren,
  dorothy,
  'mar-heaven': marHeaven,
  parasyte,
  'code-geass': geass,
  'gear-fourth': gearFourth,
  'eight-gates': eightGates,
  bleach,
  inuyasha,
  'attack-on-titan': attackOnTitan,
  'kikyo-starlight': kikyoStarlight,
  'tianya-dance': tianyaDance,
  'valley-scar': valleyScar,
  'valley-rift': valleyRift,
  'valley-reunion': valleyReunion,
  'akatsuki-night': akatsukiNight,
  'akatsuki-moon': akatsukiMoon,
  shisui,
  itachi,
  'konoha-dawn': konohaDawn,
  'konoha-scroll': konohaScroll,
  'xianni-teng': xianniTeng,
  'xianni-heaven': xianniHeaven,
  'xianni-moon': xianniMoon,
  'seven-gods': sevenGods,
  'marineford-embers': marinefordEmbers,
  'namek-awakening': namekAwakening,
  'rain-bells': rainBells,
  'shonan-summer': shonanSummer,
  'august-story': augustStory,
  'merry-voyage': merryVoyage,
  airmail,
  'pine-ink': pineInk,
  'sakura-breeze': sakuraBreeze,
  'moonlit-sakura': moonlitSakura,
  'begonia-letter': begoniaLetter,
  'violet-diary': violetDiary,
  'grand-theatre': grandTheatre,
  'planetary-atlas': planetaryAtlas,
  'zodiac-cosmos': zodiacCosmos,
  'night-orbit': nightOrbit,
  'spiral-galaxy': spiralGalaxy,
  'spiral-night': spiralNight,
  'celestial-planet': celestialPlanet
} satisfies Record<(typeof featuredThemes)[number]['id'], Design>

export function designFor(id: string): Design | undefined {
  return Object.hasOwn(designs, id) ? designs[id as keyof typeof designs] : undefined
}
