import { fireOath } from './marineford'
import { dragonSeal } from './sevenGods'
import { lastBell } from './rainBells'
import { kiSurge } from './namek'
import { spiritArrow } from './kikyo'
import { moonBlade } from './tianya'

export type { Reaction } from './ink'

const reactions = {
  fireOath: { duration: 1960, draw: fireOath },
  dragonSeal: { duration: 2280, draw: dragonSeal },
  lastBell: { duration: 2350, draw: lastBell },
  kiSurge: { duration: 1780, draw: kiSurge },
  spiritArrow: { duration: 2120, draw: spiritArrow },
  moonBlade: { duration: 2040, draw: moonBlade }
}

export type ArcEffect = keyof typeof reactions

export function arcFor(effect: string) {
  return Object.hasOwn(reactions, effect) ? reactions[effect as ArcEffect] : undefined
}
