import { accent, dot, fill, line, mirror, points, repeat } from './drawing'

// The repeat unit is 32 × 6. The table's native cell padding keeps the band clear of text.
export const borders = {
  brush: fill('M0 5L13 2 28 3 32 5Z') + line('M2 1H15M21 1H30', accent),
  thread: line('M0 1H32M0 5H32') + line('M6 1V5M26 1V5', accent),
  post: fill('M0 6L6 0H14L8 6Z') + fill('M16 6L22 0H30L24 6Z', accent),
  rail: line('M0 3H32') + dot(8, 3, 2.3) + dot(24, 3, 1.3, 'currentColor'),
  wave: line('M0 3Q4 -1 8 3T16 3T24 3T32 3') + line('M0 5H32', accent, 0.8),
  scale: repeat(8, (i) => line(`M${2 + 4 * i} 6v-${i % 4 ? 2 : 5}`)),
  stitch: line('M0 3H11M15 3H28', 'currentColor', 1.6),
  signal: line('M0 4H9L11 1L13 4H20M24 4H32') + dot(22, 4, 1),
  fan: line('M0 6Q8 -5 16 6Q24 -5 32 6M5 2L8 6 11 2M21 2L24 6 27 2') + dot(16, 4),
  ridge: fill('M0 6L8 2 16 4 24 0 32 6Z') + line('M0 5L10 5 23 3 28 5', accent),
  stars: dot(2, 3, 1, 'currentColor') + dot(17, 4, 1.6) + dot(22, 1, 0.8),
  film: fill('M1 1H7V5H1ZM12 1H18V5H12ZM23 1H29V5H23Z')
}

export const tabs = {
  bound: '2px 8px 0 0',
  arch: '50% 50% 0 0 / 12px 12px 0 0',
  soft: '12px 12px 3px 3px',
  frame: '3px',
  capsule: '2em',
  ticket: '6px',
  stamp: '1px',
  blade: '0 14px 0 0',
  facet: '7px 7px 0 0',
  peak: '50% 50% 0 0 / 6px 6px 0 0',
  step: '0'
}

export const ends = {
  double: line('M-26 -2H26M-15 2H15', accent),
  dots: points(5, 9),
  ripple: mirror(line('M0 0Q8 5 15 0T30 0')),
  fold: line('M-29 -2L0 3 29 -2'),
  dash: line('M-27 0h8m5 0h3m5 0h12m5 0h3m5 0h8'),
  rail: repeat(9, (i) => line(`M${(i - 4) * 6} -2V2`)),
  still: line('M-28 1h5l2 -3 3 4 2 -2h32l2 -2 3 4 2 -3h5'),
  blade: fill('M-30 1L18 -1 30 1Z')
}
