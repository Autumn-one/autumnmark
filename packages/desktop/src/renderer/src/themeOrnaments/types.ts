import type { borders, tabs } from './borders'

export interface Ornament {
  ink: string
  accent: string
  paper: string
  contentsPaper?: string
  headerTint?: string
  motion:
    'sway' | 'fly' | 'drift' | 'ripple' | 'focus' | 'turn' | 'open' | 'sink' | 'appear' | 'tick'
  duration: number
  rule: 'ink' | 'crease' | 'dash' | 'twin' | 'wave' | 'ticks' | 'orbit' | 'split' | 'stars'
  // The two divider layers share a centred 72 × 28 viewport. Only the detail moves.
  base: string
  detail: string
  border: keyof typeof borders
  corner: string
  tab: keyof typeof tabs
  tabArt: string
  mark: string
  end: string
  seal: string
  scene: string
}

export type Collection = Record<string, () => Ornament>
