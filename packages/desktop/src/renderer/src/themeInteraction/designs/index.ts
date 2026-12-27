import type { bundledThemes } from 'common/theme'
import type { Design } from './motion'
import { airmail } from './summer'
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
} satisfies Record<(typeof bundledThemes)[number]['id'], Design>

export function designFor(id: string): Design | undefined {
  return Object.hasOwn(designs, id) ? designs[id as keyof typeof designs] : undefined
}
