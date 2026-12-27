import { shisuiReaction } from '../shisui/reactions'
import { sixPathResponse } from '../sixPaths'
import { youjiResponse, youjiTimes } from '../youji'
import { madaraResponse } from '../madara'
import { tempestScene } from '../tempest'
import { paths } from '../eren/scenes'
import { westWind } from '../dorothy/scenes'
import { magicStones } from '../mar/scenes'
import { requiem } from '../geass'
import { ironResponse } from '../berserk/scenes'
import { jietianResponse } from '../monv'
import { huangResponse } from '../huang/scenes'
import { danxinResponse } from '../danxin/scenes'
import { willowResponse } from '../willow/scenes'
import { shiYiResponse } from '../shiYi'
import { mulberryResponse } from '../fireMulberry/scenes'
import { doublePupilsResponse } from '../doublePupils'
import { duelResponse } from '../twinShi/scenes'
import { sandResponse } from '../sandBone/scenes'
import { symbiosis } from '../parasyte/scenes'
import { pineMoon, begoniaPost, springBranch, moonFan } from './garden'
import { paperFlight, violetQuill, encore } from './paper'
import { brassAtlas, nightFlight, solarFlare, zodiacDial, spiralArms, meteorShower } from './sky'
import { sunlitLeaves, unroll, ravenFlight, crimsonIris } from './shinobi'
import { coastLine, pixelWings, seaChart } from './summer'
import { moonResponse } from '../moon'
import { bloodMoon } from './xianni'
import { heavenWheel } from '../heaven'
import { ripple, lights, clash } from './valley'
import { ivoryDance } from '../kimimaro'
import { shanksReaction } from '../shanks/reactions'
import { bijuuReaction } from '../bijuu'
import { lionReaction } from '../moonLions/ink'
import { lionGuard } from '../hinata'
import { fireOath } from './marineford'
import { dragonSeal } from './sevenGods'
import { lastBell } from './rainBells'
import { crowMoon } from '../itachi'
import { gearReaction } from '../gearFourth'
import { gateReaction } from '../eightGates'
import { kiSurge } from './namek'
import { spiritArrow } from './kikyo'
import { moonBlade } from './tianya'
import { frostResponse } from '../../themeMotion/haku/weather'

export type { Reaction } from './ink'

const reactions = {
  youji: { duration: youjiTimes.click, draw: youjiResponse },
  sixPaths: { duration: 1250, draw: sixPathResponse },
  madara: { duration: 1000, draw: madaraResponse },
  gearFourth: { duration: 2170, draw: gearReaction },
  eightGates: { duration: 1660, draw: gateReaction },
  tempest: { duration: 1750, draw: tempestScene },
  paths: { duration: 1620, draw: paths },
  westWind: { duration: 1280, draw: westWind },
  magicStones: { duration: 1410, draw: magicStones },
  requiem: { duration: 2450, draw: requiem },
  symbiosis: { duration: 2450, draw: symbiosis },
  pineMoon: { duration: 2100, draw: pineMoon },
  begoniaPost: { duration: 2120, draw: begoniaPost },
  springBranch: { duration: 1940, draw: springBranch },
  moonFan: { duration: 2200, draw: moonFan },
  paperFlight: { duration: 2140, draw: paperFlight },
  violetQuill: { duration: 1930, draw: violetQuill },
  encore: { duration: 2180, draw: encore },
  brassAtlas: { duration: 2120, draw: brassAtlas },
  nightFlight: { duration: 2200, draw: nightFlight },
  solarFlare: { duration: 1850, draw: solarFlare },
  zodiacDial: { duration: 2310, draw: zodiacDial },
  spiralArms: { duration: 2040, draw: spiralArms },
  meteorShower: { duration: 2100, draw: meteorShower },
  sunlitLeaves: { duration: 1940, draw: sunlitLeaves },
  unroll: { duration: 1810, draw: unroll },
  ravenFlight: { duration: 2000, draw: ravenFlight },
  crimsonIris: { duration: 1850, draw: crimsonIris },
  coastLine: { duration: 2300, draw: coastLine },
  pixelWings: { duration: 2030, draw: pixelWings },
  seaChart: { duration: 2400, draw: seaChart },
  bloodMoon: { duration: 2150, draw: bloodMoon },
  heavenWheel: { duration: 2160, draw: heavenWheel },
  soulPearl: { duration: 2600, draw: moonResponse },
  ripple: { duration: 1650, draw: ripple },
  lights: { duration: 1750, draw: lights },
  clash: { duration: 2600, draw: clash },
  berserk: { duration: 2010, draw: ironResponse },
  jietian: { duration: 2120, draw: jietianResponse },
  huang: { duration: 1820, draw: huangResponse },
  danxin: { duration: 2120, draw: danxinResponse },
  willow: { duration: 1400, draw: willowResponse },
  shiYi: { duration: 2980, draw: shiYiResponse },
  fireMulberry: { duration: 1460, draw: mulberryResponse },
  doublePupils: { duration: 2180, draw: doublePupilsResponse },
  twinShi: { duration: 2010, draw: duelResponse },
  sandBone: { duration: 1740, draw: sandResponse },
  ivoryDance: { duration: 1850, draw: ivoryDance },
  shanks: { duration: 1450, draw: shanksReaction },
  bijuu: { duration: 3300, draw: bijuuReaction },
  moonLions: { duration: 880, draw: lionReaction },
  lionGuard: { duration: 1800, draw: lionGuard },
  fireOath: { duration: 1960, draw: fireOath },
  frost: { duration: 2250, draw: frostResponse },
  dragonSeal: { duration: 2280, draw: dragonSeal },
  lastBell: { duration: 2350, draw: lastBell },
  shisui: { duration: 980, draw: shisuiReaction },
  crowMoon: { duration: 1850, draw: crowMoon },
  kiSurge: { duration: 1780, draw: kiSurge },
  spiritArrow: { duration: 2120, draw: spiritArrow },
  moonBlade: { duration: 2040, draw: moonBlade }
}

export type ArcEffect = keyof typeof reactions

export function arcFor(effect: string) {
  return Object.hasOwn(reactions, effect) ? reactions[effect as ArcEffect] : undefined
}
