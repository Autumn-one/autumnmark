import {
  accent,
  arch,
  at,
  band,
  bird,
  clouds,
  compass,
  dot,
  drop,
  fill,
  flower,
  hills,
  house,
  lake,
  leaf,
  lens,
  light,
  line,
  mirror,
  moon,
  paper,
  pine,
  points,
  radial,
  rain,
  repeat,
  ring,
  ripple,
  seal,
  shard,
  sky,
  star,
  tree,
  windowFrame
} from './drawing'
import { ends } from './borders'
import type { Collection } from './types'

export const stationery: Collection = {
  'pine-ink': () => ({
    ink: '#396953',
    accent: '#ab7941',
    paper: '#faf7ef',
    contentsPaper: '#fdfbf5',
    headerTint: '#dce8d9',
    motion: 'sway',
    duration: 1250,
    rule: 'ink',
    base: dot(7, -2, 8) + line('M-33 6Q-6 9 24 4L33 6'),
    detail:
      line('M-25 6L-9 -4 1 -2M-14 -1L-15 -8M-9 -4L-7 -9') +
      fill('M-26 -6L-13 -9 -4 -6 -12 -5 -8 -3 -21 -3 -17 -5ZM-11 1L-3 -4 5 0H-2L1 2H-13Z'),
    border: 'brush',
    corner: at(pine, 6, 0) + at(pine, -6, 4, 0.65),
    tab: 'bound',
    tabArt: `var(--am-mark) right 3px top 3px / 13px 13px no-repeat,
      var(--am-rail) center bottom -1px / 64px 6px repeat-x,
      linear-gradient(var(--am-ink) 0 0) left 4px center / 1px 72% no-repeat`,
    mark: at(points(2, 11, 3), 0, 0, 1, 90),
    end: ends.double,
    seal: light,
    scene:
      rain +
      dot(23, -10, 16) +
      hills +
      at(pine, 67, 8, 2.6) +
      at(pine, 87, 18, 1.7) +
      at(house, 8, 20, 0.7) +
      at(light, 19, 24, 0.35)
  }),
  'begonia-letter': () => ({
    ink: '#a2353e',
    accent: '#996334',
    paper: '#fffbf5',
    motion: 'sway',
    duration: 1050,
    rule: 'crease',
    base: line('M-33 7Q0 -1 32 -3M-10 3L-17 -7M9 -1L17 8') + at(leaf, -17, -5, 0.6, 85),
    detail: at(flower(), -3, -2, 0.91) + at(flower(), 13, -4, 0.58) + at(drop, 18, 6, 0.48, 140),
    border: 'thread',
    corner: line('M-7 -10V10M-2 -10V10'),
    tab: 'soft',
    tabArt: `var(--am-mark) left 2px bottom 1px / 16px 16px no-repeat,
      var(--am-corner) right 2px top 3px / 16px 11px no-repeat,
      var(--am-end) center bottom / min(52%, 32px) 5px no-repeat`,
    mark: flower(),
    end: ends.fold,
    seal: seal + at(flower(), 0, 0, 0.54),
    scene:
      windowFrame +
      line('M96 25Q28 -8 -27 -21M50 5L34 -25M23 -7L-6 7', 'currentColor', 3) +
      at(flower(), 16, -11, 1.6) +
      at(flower(), 39, -19, 1.05) +
      at(flower(), 56, 7, 1.18) +
      at(leaf, -5, 5) +
      at(leaf, 72, 13, 1.35, 92) +
      fill('M64 40H96V12Z', accent, 0.6)
  }),
  airmail: () => ({
    ink: '#1953ba',
    accent: '#c84436',
    paper: '#fafcff',
    motion: 'fly',
    duration: 860,
    rule: 'dash',
    base: line('M-35 3Q-18 -9 -18 2C-18 9 -31 5 -18 1L-10 -1', accent, 1),
    detail: fill('M-12 0L17 -10 6 10 -1 4 -7 9 -6 2Z') + line('M-9 0L-6 2 14 -9 -1 4 6 9', paper),
    border: 'post',
    corner: at(band, 0, 0, 0.5),
    tab: 'stamp',
    tabArt: `var(--am-mark) right 2px center / 16px 16px no-repeat,
      radial-gradient(circle at 4px 0, var(--editorBgColor) 2px, var(--am-ink) 2.5px 3px, transparent 3.5px) left top / 8px 4px repeat-x,
      repeating-linear-gradient(115deg, var(--am-ink) 0 5px, transparent 5px 10px, var(--am-foil) 10px 15px, transparent 15px 20px) bottom / 100% 3px no-repeat`,
    mark: ring(9) + at(band, 3, 0, 0.5),
    end: ends.dash,
    seal: ring(10) + ring(7) + at(bird, 0, 0, 0.45),
    scene:
      lake +
      clouds +
      fill('M6 13L27 3H57L89 14ZM34 5L37 -18H44L47 5Z') +
      line('M34 -14H47M41 -25V-22', accent, 3) +
      line('M-90 -4Q-48 -48 27 -17', accent) +
      at(bird, -28, -17, 0.52) +
      at(bird, -11, -12, 0.3)
  }),
  'sakura-breeze': () => ({
    ink: '#b33264',
    accent: '#678862',
    paper: '#fff9fb',
    motion: 'drift',
    duration: 1400,
    rule: 'twin',
    base: mirror(line('M18 -1H36M16 3H35')),
    detail:
      fill(
        'M-21 6Q-22 -2 -13 -5L-14 -2 -11 -3Q-11 6 -21 6ZM-3 0Q0 -9 8 -10L6 -7 10 -8Q8 1 -3 0ZM8 4Q16 1 21 6L18 6 20 9Q11 10 8 4Z'
      ) + dot(-8, 7),
    border: 'rail',
    corner: ring(6) + line('M-16 0H-6M6 0H16'),
    tab: 'ticket',
    tabArt: `var(--am-mark) right 3px center / 13px 13px no-repeat,
      repeating-linear-gradient(var(--am-foil) 0 2px, transparent 2px 5px) right 17px center / 1px 100% no-repeat,
      var(--am-corner) left 2px top 2px / 16px 12px no-repeat`,
    mark: ring(7) + dot(0, 0, 4),
    end: ends.rail,
    seal: line('M-8 -9H8V-4A4 4 0 0 0 8 4V9H-8Z') + dot(-2, 0, 3),
    scene:
      hills +
      line('M-82 22H96M-80 -8L96 -18M51 -29V22') +
      fill('M-42 16V-2H25L32 4V16Z') +
      repeat(6, (i) => fill(`M${i * 11 - 39} 1h8v7h-8Z`, paper)) +
      at(tree, 76, 5, 2) +
      at(flower(), 58, -15, 1.3) +
      at(flower(), 80, -21, 2) +
      at(flower(), 93, -6)
  }),
  'moonlit-sakura': () => ({
    ink: '#9c3051',
    accent: '#b07a34',
    paper: '#fffcf7',
    motion: 'ripple',
    duration: 1650,
    rule: 'wave',
    base: fill('M-9 0A9 9 0 0 0 9 0Z', accent) + at(leaf, 5, -4, 0.58, 48),
    detail: at(ripple, 0, 1),
    border: 'wave',
    corner: at(moon, 0, 0, 0.9, 60),
    tab: 'arch',
    tabArt: `var(--am-mark) left 3px center / 15px 15px no-repeat,
      var(--am-end) center bottom / 32px 5px repeat-x,
      radial-gradient(ellipse at left, color-mix(in srgb, var(--am-foil) 24%, transparent), transparent 65%)`,
    mark: at(moon, 0, 0, 1, 42),
    end: ends.ripple,
    seal: ring(6, 0, -4) + line('M0 2V10M-3 5V11M3 5V11'),
    scene:
      dot(44, -5, 17) +
      lake +
      at(arch, 10, 0, 0.86) +
      at(ripple, 47, 14, 1.4) +
      line('M96 -18L70 -25 60 -20') +
      at(flower(), 68, -23) +
      at(flower(), 85, -14, 1.4)
  }),
  'planetary-atlas': () => ({
    ink: '#006763',
    accent: '#b97636',
    paper: '#fbfaf4',
    motion: 'focus',
    duration: 1200,
    rule: 'ticks',
    base: line('M-33 3H33M0 -9V3M-3 3H3') + dot(-13, -6, 5) + dot(12, -4, 3),
    detail: line('M-19 9L0 3 12 8', accent, 1.6),
    border: 'scale',
    corner: at(compass, 0, 0),
    tab: 'blade',
    tabArt: `var(--am-mark) left 2px center / 16px 16px no-repeat,
      var(--am-rail) center bottom / 48px 5px repeat-x,
      linear-gradient(45deg, transparent 47%, var(--am-foil) 48% 54%, transparent 55%) right top / 13px 13px no-repeat`,
    mark: compass,
    end: ends.rail,
    seal: radial(fill('M0 -11L2 0 -2 0Z'), 4) + ring(6),
    scene:
      at(ring(30), 24, 6) +
      at(
        line(
          'M0 -30C-22 -28 -22 28 0 30C22 28 22 -28 0 -30M-30 0H30M-25 -16H25M-25 16H25M0 -30V30'
        ),
        24,
        6,
        1,
        -26
      ) +
      line('M-80 23L85 -17M-24 33L71 10') +
      dot(-16, -14, 10) +
      dot(73, -22, 6) +
      at(compass, -37, 18)
  }),
  'violet-diary': () => ({
    ink: '#efabc8',
    accent: '#afbfea',
    paper: '#221e2e',
    contentsPaper: '#2a2337',
    headerTint: 'var(--violet-diary-tint)',
    motion: 'turn',
    duration: 1550,
    rule: 'dash',
    base: line('M-20 9L-17 -9H17L20 9ZM-9 6H9M-3 -3H3') + at(band, -25, 4, 0.38),
    detail: mirror(at(ring(5) + radial(line('M0 -5V-3', accent), 5), 9, -1)),
    border: 'stitch',
    corner: at(fill('M-14 -4H14V4H-14Z', accent, 0.7), 0, 0, 1, -13),
    tab: 'soft',
    tabArt: `var(--am-mark) right 2px center / 16px 16px no-repeat,
      repeating-linear-gradient(60deg, var(--am-foil) 0 3px, var(--am-ink) 3px 7px) left 6px center / 4px 100% no-repeat,
      linear-gradient(var(--am-foil) 0 0) left 12px center / 1px 100% no-repeat`,
    mark: at(line('M-10 0H-7L-5 -5 -2 7 2 -7 5 5 7 0H11'), 0, 0),
    end: ends.still,
    seal: ring(9) + dot(0, 0, 5),
    scene:
      windowFrame +
      rain +
      dot(49, -9, 11) +
      at(line('M-24 10V-10H24V10Z') + mirror(at(ring(6), 11, 0)), 22, 21, 1.23, -5) +
      line('M56 20C73 42 80 8 63 22S88 37 95 23', accent)
  }),
  'night-orbit': () => ({
    ink: '#70e5ef',
    accent: '#a398fb',
    paper: '#0b1326',
    motion: 'fly',
    duration: 950,
    rule: 'orbit',
    base: line('M-36 6Q0 -3 36 6M-26 8Q0 2 19 8', accent),
    detail: at(
      line('M-17 -5H-6V5H-17ZM17 -5H6V5H17ZM-6 0H6M0 -7V7') + fill('M-4 -4H4V4H-4Z'),
      1,
      -2,
      1,
      -18
    ),
    border: 'signal',
    corner: at(points(4, 7, 2), 0, 0),
    tab: 'capsule',
    tabArt: `var(--am-mark) right 4px center / 14px 14px no-repeat,
      radial-gradient(ellipse at center bottom, transparent 59%, var(--am-foil) 70%, transparent 83%) center top / 100% 5px no-repeat,
      radial-gradient(ellipse at center top, transparent 59%, var(--am-foil) 70%, transparent 83%) center bottom / 100% 5px no-repeat`,
    mark: dot(0, 0, 5, 'currentColor') + ring(9),
    end: ends.dash,
    seal: ring(9) + points(2, 7, 2.5),
    scene:
      sky +
      fill('M-100 40Q-16 -10 100 26V42Z', 'currentColor', 0.24) +
      at(
        mirror(fill('M8 -5H31V5H8Z') + line('M8 0H31M14 -5V5M21 -5V5M28 -5V5', paper, 0.7)) +
          line('M-14 0H14M0 -12V12', accent, 3) +
          dot(0, 0, 5),
        26,
        -6,
        1.54,
        -21
      )
  }),
  'grand-theatre': () => ({
    ink: '#eac585',
    accent: '#c06c62',
    paper: '#1b1416',
    motion: 'open',
    duration: 1320,
    rule: 'twin',
    base: mirror(fill('M0 -10H23L21 11H13L17 2Q4 -2 0 -10') + line('M16 3H21M17 4V9', accent)),
    detail: fill('M-2 -9H2L14 10H-14Z', accent, 0.68) + points(3),
    border: 'fan',
    corner: at(radial(line('M0 -2V-10'), 10), 0, 7),
    tab: 'step',
    tabArt: `var(--am-mark) left 2px center / 16px 16px no-repeat,
      var(--am-mark) right 2px center / 16px 16px no-repeat,
      var(--am-end) center bottom -1px / 40px 6px repeat-x,
      linear-gradient(90deg, var(--am-foil), transparent 21% 79%, var(--am-foil)) center top / calc(100% - 20px) 2px no-repeat`,
    mark: points(3, 7, 2),
    end: ends.dots,
    seal: at(shard, 0, 0) + ring(9),
    scene:
      fill('M-11 -40L8 -40 75 31 3 31Z', 'currentColor', 0.34) +
      fill('M96 -40H19Q37 -10 78 3L64 40H96Z', accent) +
      line('M78 4H95M84 4V24', 'currentColor', 3) +
      at(
        fill('M-11 -5Q-11 -15 0 -15Q11 -15 11 -5V6H-11Z') +
          line('M-13 7H13M-9 7V14M9 7V14', 'currentColor', 3),
        33,
        23
      )
  }),
  'celestial-planet': () => ({
    ink: '#e8a862',
    accent: '#79c2cc',
    paper: '#10151c',
    motion: 'sink',
    duration: 1600,
    rule: 'split',
    base: line('M-35 5L-12 0 7 6 16 3 35 6M-18 10L3 7', accent),
    detail: fill('M-12 0A12 12 0 0 1 12 2Z'),
    border: 'ridge',
    corner: line('M-15 -6L-4 4 12 2M-14 0L-3 10 15 8'),
    tab: 'facet',
    tabArt: `var(--am-mark) right 2px center / 16px 16px no-repeat,
      linear-gradient(60deg, var(--am-ink) 0 38%, transparent 39%) left bottom / 16px 60% no-repeat,
      linear-gradient(120deg, var(--am-foil) 0 38%, transparent 39%) left top / 16px 52% no-repeat,
      radial-gradient(ellipse at right, color-mix(in srgb, var(--am-ink) 35%, transparent), transparent 64%)`,
    mark: fill('M-10 1L1 -4 -1 1 10 0 1 5Z'),
    end: ends.blade,
    seal: fill('M-5 -10L5 -7V10H-5Z') + line('M-3 1H4', accent),
    scene:
      dot(40, -10, 25, 'currentColor') +
      dot(-6, -20, 8) +
      fill('M-93 24Q-10 -15 53 4L96 -6V41H-95Z', accent, 0.49) +
      fill('M-98 39Q-10 35 21 20T96 3V41H-98Z', 'currentColor', 0.6) +
      at(
        line('M-10 0H10L5 -6H-8ZM2 -5V-12', 'currentColor', 2) + dot(-6, 2, 3) + dot(6, 2, 3),
        19,
        17,
        0.94,
        -15
      )
  }),
  'spiral-galaxy': () => ({
    ink: '#c996ff',
    accent: '#6ce5f0',
    paper: '#0b0a17',
    motion: 'turn',
    duration: 1800,
    rule: 'stars',
    base: at(star, -23, -4, 0.5) + at(star, 24, 4, 0.49) + dot(-30, 0, 1),
    detail: radial(line('M0 0C-5 -8 10 -11 15 -2Q19 6 6 9'), 2) + dot(0, 0, 3),
    border: 'stars',
    corner: at(star, 10, -1, 0.68) + points(3),
    tab: 'capsule',
    tabArt: `var(--am-mark) right 4px top 4px / 15px 15px no-repeat,
      var(--am-end) center bottom -1px / 40px 6px repeat-x,
      conic-gradient(from 50deg, transparent, color-mix(in srgb, var(--am-foil) 22%, transparent), transparent 50%, color-mix(in srgb, var(--am-ink) 26%, transparent), transparent)`,
    mark: fill('M-11 4L9 -5 3 1Z') + dot(6, -3, 3),
    end: ends.dots,
    seal: ring(9) + at(star, 0, 0, 0.76),
    scene:
      sky +
      at(
        radial(
          line('M0 0C-14 -15 14 -27 31 -9S23 29 -5 27', 'currentColor', 3) +
            line('M-5 1C-14 -23 32 -34 43 -1', accent),
          2
        ) + dot(0, 0, 5),
        19,
        -1,
        1.2,
        21
      ) +
      at(star, 66, 14)
  }),
  'spiral-night': () => ({
    ink: '#c1b2ff',
    accent: '#f6bd9c',
    paper: '#111122',
    motion: 'appear',
    duration: 1450,
    rule: 'dash',
    base: mirror(line('M13 8H32V-8H13') + at(points(3, 6), 22, -5) + at(points(3, 6), 22, 5)),
    detail: lens,
    border: 'film',
    corner: line('M-11 -8H-4M-11 -8V-1M11 8H4M11 8V1'),
    tab: 'frame',
    tabArt: `var(--am-mark) left 2px center / 16px 18px no-repeat,
      var(--am-mark) right 2px center / 16px 18px no-repeat,
      var(--am-end) center top -1px / 40px 6px repeat-x,
      var(--am-band) center bottom / 20px 4px repeat-x`,
    mark: mirror(line('M-4 -7H-9V-2M-9 2V7H-4')),
    end: ends.dash,
    seal: line('M-4 -9V6Q-4 12 1 10L5 8V-4H0V5H-1V-10Z'),
    scene:
      sky +
      line('M-72 22Q-10 -64 87 -20M-60 24Q8 -56 95 -14') +
      fill('M-80 34L10 23H96V42H-80Z') +
      line('M37 24L48 4 59 24M48 5V24', 'currentColor', 2) +
      at(fill('M-17 -4H22V4H-17Z') + line('M20 -6V6', accent, 4), 46, 1, 1, -27)
  }),
  'zodiac-cosmos': () => ({
    ink: '#eab85f',
    accent: '#58c9b8',
    paper: '#101218',
    motion: 'tick',
    duration: 680,
    rule: 'ticks',
    base: ring(11) + radial(line('M0 -8V-10'), 12) + dot(0, 0, 2),
    detail: line('M-5 3L0 0V-8', accent, 2),
    border: 'fan',
    corner: at(radial(line('M0 -6V-10'), 12), 0, 0),
    tab: 'peak',
    tabArt: `var(--am-mark) left 2px center / 16px 16px no-repeat,
      var(--am-corner) right 1px center / 18px 14px no-repeat,
      radial-gradient(circle, var(--am-foil) 1px, transparent 1.5px) center bottom / 15px 4px repeat-x`,
    mark: mirror(line('M0 7Q-1 -10 -8 -5Q-12 3 -6 1')),
    end: ends.rail,
    seal: line('M0 -11V3') + ring(5, 0, 5) + dot(0, 5),
    scene:
      sky +
      at(
        ring(34) +
          ring(29) +
          radial(line('M0 -34V-26', 'currentColor', 3), 12) +
          line('M-12 -7L0 0 12 -21', accent, 2),
        32,
        4
      ) +
      line('M-61 -5L-38 -15 -22 4 -4 7') +
      dot(-38, -15, 3) +
      dot(-22, 4) +
      at(radial(fill('M-3 -10H3V-5H-3Z'), 9) + ring(6), 76, 22, 1.78)
  })
}
