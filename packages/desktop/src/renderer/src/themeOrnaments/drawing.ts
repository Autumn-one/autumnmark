export const accent = 'var(--accent)'

export const paper = 'var(--paper)'

export function line(d: string, color = 'currentColor', width = 1.25) {
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}"/>`
}

export function fill(d: string, color = 'currentColor', opacity = 1) {
  return `<path d="${d}" fill="${color}" opacity="${opacity}"/>`
}

export function dot(x: number, y: number, r = 1.5, color = accent) {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`
}

export function ring(r: number, x = 0, y = 0, color = 'currentColor', width = 1.3) {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${color}" stroke-width="${width}"/>`
}

export function at(art: string, x: number, y: number, scale = 1, angle = 0) {
  return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">${art}</g>`
}

export const fade = (art: string, opacity = 0.5) => `<g opacity="${opacity}">${art}</g>`

export const mirror = (art: string) => art + `<g transform="scale(-1 1)">${art}</g>`

export const repeat = (count: number, draw: (index: number) => string) =>
  Array.from({ length: count }, (_, i) => draw(i)).join('')

export function radial(art: string, count: number) {
  return repeat(count, (i) => `<g transform="rotate(${(i * 360) / count})">${art}</g>`)
}

export function points(count: number, gap = 5, r = 1.3) {
  return repeat(count, (i) => dot((i - (count - 1) / 2) * gap, 0, r))
}

export function flower(petals = 5) {
  return radial(fill('M0 0Q-7 -7 -1 -10L0 -8 1 -10Q7 -7 0 0'), petals) + dot(0, 0, 2.5)
}

export const star = fill('M0 -10Q1 -1 8 0Q1 1 0 10Q-1 1 -8 0Q-1 -1 0 -10', accent)

export const moon = fill('M5 -10A10.6 10.6 0 1 0 11 4A10 10 0 0 1 5 -10', accent)

export const drop =
  fill('M0 -9C-1 -4 -6 0 -6 3A6 6 0 0 0 6 3C6 0 1 -4 0 -9') + line('M-3 3q0 2 2 3', paper)

export const leaf =
  fill('M-9 8Q-13 -6 10 -9Q8 12 -9 8') + line('M-8 7L5 -5M-3 2v-5M-1 0h6', paper, 0.9)

export const spiral = line(
  'M0 0c-3 3 -6 -3 -1 -4c9 -2 9 11 -1 11C-14 7 -10 -13 3 -10Q11 -9 11 0',
  'currentColor',
  2
)

export const shard =
  fill('M0 -10L6 -2 0 10 -6 -2Z') + fill('M0 -9L5 -2 0 8Z', accent) + line('M-4 -2H4', paper, 0.9)

export const blade =
  fill('M-14 -2L28 0 -14 2Z') + line('M-14 -5V5M-24 0H-14', accent, 2.4) + dot(-26, 0, 2)

export const band =
  line('M-30 0Q-21 -6 -10 0T10 0T30 0') + line('M-24 4Q-20 0 -10 4T10 4T24 4', accent, 0.9)

export const ripple = line(
  'M-6 -2C-30 -2 -25 6 0 6S30 -2 6 -2M-26 4Q-24 7 -13 8M26 4Q24 7 13 8M-11 1Q0 5 11 1'
)

export const seal = line('M-8 -9H8V9H-8ZM-4 -5V4H4V-5M0 -4V8') + dot(0, -5)

export const bird = fill('M-14 -4Q-7 -6 0 1Q6 -7 15 -5Q6 -3 2 3L0 6 -3 4Q-5 -1 -14 -4')

export const petals =
  at(flower(), -16, -3, 0.58) + at(leaf, 0, 3, 0.66, 75) + at(leaf, 14, -4, 0.36)

export const light =
  line('M-6 -7H6M-6 7H6M0 -11V-8M0 7V11') + fill('M-5 -6H5Q10 0 5 6H-5Q-10 0 -5 -6') + dot(0, 0, 4)

export const compass = ring(9) + radial(fill('M0 -12L2 0H-2Z'), 4) + dot(0, 0, 2)

export const lens = ring(9) + radial(line('M0 -9L5 1'), 6)

export const tree =
  fill('M-2 9L-1 -2 -6 -7 -1 -5 0 -10 2 -4 8 -8 2 -1 3 9 8 10H-8Z') +
  line('M-1 -2L-7 -2 -10 -6M1 1L7 -2 10 -5')

export const pine = fill('M0 -13L6 -5H3L9 2H5L11 8H1V12H-1V8H-11L-5 2H-9L-3 -5H-6Z')

export const hills =
  fill(
    'M-100 28L-72 11 -53 22 -36 8 -27 13 0 -9 15 3 23 0 49 14 75 -3 100 8V44H-100Z',
    'currentColor',
    0.19
  ) + fill('M-93 43L-4 24 9 28 41 12 64 18 100 4V44Z', 'currentColor', 0.32)

export const lake = fade(
  line('M-94 8H96M-69 13H-10M-41 18H50M3 23H69M40 29H94M-87 26H-22M-12 34H35'),
  0.55
)

export const clouds = fade(
  line(
    'M-91 2H-66a6 6 0 0 1 9 -5a9 9 0 0 1 17 0q8 -3 10 5H1M38 -14H59a8 8 0 0 1 16 0H99M-31 22H22M7 27H41'
  ),
  0.5
)

export const sky =
  at(star, -41, -10, 0.55) +
  at(star, 61, -25, 0.38) +
  at(star, 76, 9, 0.6) +
  repeat(21, (i) => dot(((i * 47) % 173) - 83, ((i * 17) % 67) - 33, ((i % 3) + 1) / 3))

export const rain = fade(
  repeat(21, (i) => line(`M${((i * 43) % 166) - 70} ${((i * 13) % 65) - 36}l-4 11`)),
  0.3
)

export const arch = line(
  'M-74 12Q-14 -39 56 12M-77 8Q-14 -45 59 8M-74 5Q-14 -57 56 5M-53 -3V-11M-34 -10V-19M-14 -13V-26M6 -10V-20M27 -3V-13',
  'currentColor',
  2
)

export const windowFrame = fade(
  line(
    'M-24 -41V40M-18 -41V40M70 -41V40M76 -41V40M-90 18H100M-90 -16H100M25 -40V18',
    'currentColor',
    2
  ),
  0.5
)

export const house =
  fill('M-16 0L0 -12 16 0H12V11H-12V0Z') +
  line('M-18 1L0 -13 18 1') +
  fill('M-7 2H-2V7H-7ZM2 2H6V7H2Z', accent)

export const fan = radial(fill('M0 0Q-11 -5 -3 -11Q6 -12 0 0'), 3) + dot(0, 0, 2)

export const frame = line('M-13 -7H13V7H-13ZM-9 0H9') + mirror(dot(10, 0, 1.5))
