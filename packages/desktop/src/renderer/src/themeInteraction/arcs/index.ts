import { pineMoon, begoniaPost, springBranch, moonFan } from './garden'
import { paperFlight, violetQuill, encore } from './paper'
import { brassAtlas, nightFlight, solarFlare, zodiacDial, spiralArms, meteorShower } from './sky'

export type { Reaction } from './ink'

const reactions = {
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
}

export type ArcEffect = keyof typeof reactions

export function arcFor(effect: string) {
  return Object.hasOwn(reactions, effect) ? reactions[effect as ArcEffect] : undefined
}
