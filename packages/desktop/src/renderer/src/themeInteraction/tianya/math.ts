const { sin, cos, pow, min, max, floor } = Math

export const tau = 2 * Math.PI

export const clamp = (x: number, a = 0, b = 1) => min(b, max(a, x))
export const mix = (a: number, b: number, t: number) => a + t * (b - a)
export const step = (a: number, b: number, x: number) => clamp((x - a) / (b - a))
const ease = (x: number) => x * x * (3 - 2 * x)
export const ramp = (a: number, b: number, x: number) => ease(step(a, b, x))
export const pop = (a: number, b: number, x: number) => 1 - pow(1 - step(a, b, x), 3)
export const envelope = (t: number, start: number, peak: number, fade: number, end: number) =>
  ramp(start, peak, t) * ramp(end, fade, t)
export const polar = (a: number, radius: number, h = radius): [number, number] => [
  cos(a) * radius,
  sin(a) * h
]
export const random = (i: number) => {
  const a = sin(12.984 * i + 21.479) * 43758.4353
  return a - floor(a)
}
export const range = (i: number, a: number, b: number) => mix(a, b, random(i))
