export type Pen = CanvasRenderingContext2D
export type Frame = ReturnType<typeof powerAt>

const { sin, PI, min, max, floor, exp } = Math
export const TAU = PI * 2
export const unit = (a: number) => min(1, max(0, a))
export const smooth = (a: number) => {
  a = unit(a)
  return a * a * (3 - 2 * a)
}
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const fract = (x: number) => x - floor(x)
export const rand = (x: number) => fract(sin(x * 117.401 + 52.347) * 32457.27)
export const cycle = 7.2
export const wave = (t: number, n: number, offset = 0) => sin((t * TAU * n) / cycle + offset)
export const age = (t: number, start: number) => ((t - start + cycle * 1.5) % cycle) - cycle / 2
export const layer = (width = 1800, height = 600) => {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const pen = canvas.getContext('2d')
  if (!pen) throw new Error('Canvas 2D unavailable')
  return pen
}

export function light(
  c: Pen, x: number, y: number, w: number, h: number, rgb: string, alpha: number,
  blend: GlobalCompositeOperation = 'screen'
) {
  if (alpha < 0.003) return
  c.save()
  c.globalCompositeOperation = blend
  c.translate(x, y)
  c.scale(w, h)
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  g.addColorStop(0, 'rgba(' + rgb + ',' + unit(alpha) + ')')
  g.addColorStop(0.32, 'rgba(' + rgb + ',' + unit(alpha * 0.58) + ')')
  g.addColorStop(1, 'rgba(' + rgb + ',0)')
  c.fillStyle = g
  c.fillRect(-1, -1, 2, 2)
  c.restore()
}

export function powerAt(seconds: number, full: boolean) {
  const t = (seconds * (full ? 1 : 0.72)) % cycle
  let charge = 0,
    flash = 0,
    lift = 0
  const strikes = []
  for (const [i, start] of [0.82, 2.73, 4.63, 6.34].entries()) {
    const d = age(t, start)
    const strength = [1, 0.55, 1, 0.42][i] * (full ? 1 : 0.58)
    const impact = (d < 0 ? smooth(1 + d / 0.8) ** 2 : exp(-d * 2.32)) * strength
    charge += impact
    lift += (d < 0 ? 0 : (1 - exp(-d * 14)) * exp(-d * 2)) * strength
    const flicker =
      d < 0
        ? smooth(1 + d / 0.115) * 0.21
        : 0.9 * exp(-d * 7.9) +
          0.53 * exp(-((d - 0.185) ** 2) / 0.00145) +
          0.17 * exp(-((d - 0.345) ** 2) / 0.0011)
    flash += strength * flicker
    if (d > -0.135 && d < 0.78) strikes.push({ i, d, strength })
  }
  return {
    t,
    strikes,
    charge,
    lift,
    flash,
    full,
    power: charge * 0.76 + 0.12 * wave(t, 3, 1.1) + 0.055 * wave(t, 8)
  }
}
