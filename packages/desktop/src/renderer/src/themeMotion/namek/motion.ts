import { makeScene, lightSubject, type Artwork } from './artwork'
import { createAura } from './aura'
import { ground, flare, crawl, bolt, discharge } from './lightning'
import { cycle, wave, unit, fract, rand, light, powerAt, type Frame, type Pen } from './timing'

const { abs, sin, PI } = Math

function drift(c: Pen, art: Artwork, f: Frame) {
  const { t, charge, lift, flash } = f
  const rocks = art.stones
  const amount = (f.full ? 1 : 0.55) * (art.rift ? 0.73 : 1)
  for (let i = 0; i < rocks.length; i++) {
    const { x, y, r, tile } = rocks[i]
    const side = x > (art.rift ? 1053 : 1284) ? 1 : -1
    const sway = wave(t, 2 + (i % 3), 3.17 * i)
    const dx = amount * (sway * 5 + side * (8 * lift + 4 * charge))
    const dy = amount * (wave(t, 1 + (i % 3), i * 1.7) * 13 + wave(t, 4, i) * 2.5 - 28 * lift - 10 * charge)
    c.save()
    c.translate(x + dx, y + dy)
    c.rotate(amount * (sway * 0.127 + side * lift * 0.33))
    c.drawImage(tile, -r, -r)
    c.restore()
    light(c, x + dx - side * r * 0.56, y + dy, r * 1.5, r * 1.2, '106,211,255', flash * 0.62)
  }
}

function plume(c: Pen, f: Frame, rift: boolean) {
  const { t, charge, lift } = f
  c.save()
  if (rift) {
    c.translate(1053, 315)
    c.scale(0.32, 0.46)
  } else c.translate(1282, 650)
  const k = f.full ? 1 : 0.72
  for (let i = 0; i < (f.full ? 46 : 22); i++) {
    const side = i % 2 === 0 ? 1 : -1
    const a = fract((t / cycle) * (5 + (i % 6)) + rand(i + 251))
    const w = rand(i * 11.42)
    const distance = (rift ? 80 : 197) + w * (rift ? 112 : 145)
    const amp = (rift ? 0.73 : 1) + lift * 0.33 + charge * 0.08
    const y = 53 - a * 930
    const len = 78 + rand(i + 235) * 183
    const x = (distance + 55 * sin((a + 0.05) * 5) + wave(t, 7, i * 72) * 26) * amp
    const angle = (-0.5 + rand(i + 4)) * 0.6 - 0.09
    const width = 1.3 + rand(i + 513) * 11
    const bend = wave(t, 6, i * 62) * 34
    const alpha = unit((1 - abs(0.41 - a) * 1.87) * (0.23 + w * 0.57) * k)
    if (alpha < 0.01) continue
    c.save()
    c.scale(side, 1)
    c.translate(x, y)
    c.rotate(angle)
    c.globalAlpha = alpha
    c.fillStyle = i % 5 === 0 ? '#ffae06' : i % 3 === 0 ? '#ffed48' : '#ffffc8'
    c.beginPath()
    c.moveTo(0, 0)
    c.bezierCurveTo(bend - width, -len * 0.3, bend + width * 0.51, -len * 0.67, width, -len)
    c.quadraticCurveTo(bend + width, -0.41 * len, bend * 0.5 + width * 0.5, -0.37 * len)
    c.lineTo(bend * 0.4 + width * 1.05, -0.49 * len)
    c.quadraticCurveTo(width * 0.72 + bend * 0.43, -len * 0.19, 0, 0)
    c.fill()
    c.restore()
  }
  c.restore()
}

function sparks(c: Pen, f: Frame, rift: boolean) {
  const { t, charge, flash, lift } = f
  const n = f.full ? (rift ? 111 : 131) : 58
  for (let i = 0; i < n; i++) {
    const ember = rift && i > 50
    const seed = i * 43.37 + 37
    const side = i % 2 ? 1 : -1
    const v = fract((t / cycle) * (2 + (i % 6)) + rand(seed))
    const u = rand(seed + 1)
    const z = rand(seed + 2)
    const a = v * 0.65 + v * v * 0.35
    const angle = (wave(t, 3, seed) * 0.34 + side * 0.29) * (0.24 + v)
    const spray = ember ? 302 : rift ? 125 : 526
    const spread = ember ? 0.04 : rift ? 0.14 : 0.32
    const x =
      (ember ? 1220 : rift ? 1052 : 1286) +
      side * (spray * (u * 0.91 + spread) + spray * (lift * 0.25 + 0.18 * v)) +
      sin(v * 7 + seed) * (rift ? 10 : 28)
    const y = (ember ? 515 : rift ? 365 : 676) - a * (ember ? 289 : rift ? 401 : 779)
    const heat = unit(sin(PI * v) * (0.46 + z * 0.55))
    if (heat < 0.03) continue
    const r = (0.83 + z * z * 2.62) * (rift ? 0.73 : 1)
    const tail = (0.61 + z ** 3 * 6 + charge * 3.5) * r
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.globalAlpha = heat
    c.fillStyle = i % 5 === 0 ? '#fffef0' : i % 3 === 0 ? '#ffc21e' : '#ffec79'
    c.beginPath()
    c.moveTo(0, -r * 1.6)
    c.lineTo(r, 0.35 * r)
    c.lineTo(-0.29 * r, tail)
    c.lineTo(-r * 0.69, 0)
    c.closePath()
    c.fill()
    c.restore()
    if (z > 0.73) {
      light(c, x, y, r * 5, r * 5, ember ? '255,111,6' : '255,191,36', heat * 0.65)
      if (z > 0.953) flare(c, x, y, heat * (0.15 + flash * 0.2), false)
    }
  }
}

function gust(c: Pen, f: Frame, rift: boolean) {
  for (const { d, strength } of f.strikes) {
    if (d < 0.02 || d > 0.77) continue
    const a = (d - 0.02) / 0.75
    const push = 1 - (1 - a) ** 2.6
    const fade = unit(4.7 * sin(a * PI) * (1 - a) ** 2)
    c.save()
    c.translate(rift ? 1054 : 1294, rift ? 289 : 618)
    if (rift) c.scale(0.49, 0.5)
    c.rotate(-0.113)
    c.globalCompositeOperation = 'screen'
    const r = 238 + push * 638
    for (const side of [-1, 1]) {
      c.save()
      c.scale(side, 1)
      c.translate(0, side === 1 ? -38 : 21)
      for (let j = 0; j < 2; j++) {
        const x = r * (j === 0 ? 1 : 0.95)
        const y = -(side === 1 ? 160 : 240) * push + j * 54
        const lift = (j === 0 ? 130 : 57) * push
        c.beginPath()
        c.moveTo(x * (j ? 0.7 : 0.14), y + lift * 0.4)
        c.bezierCurveTo(x * 0.53, y + lift * 0.41, x * 1.19, y - lift * 0.13, x * 1.08, y - lift * 1.31)
        c.bezierCurveTo(x * 1.14, y - lift * 0.62, x * 0.88, y + lift * 0.22, x * 0.65, y + lift * 0.22)
        c.lineTo(x * 0.86, y + lift * 0.05)
        c.quadraticCurveTo(x * 0.76, y + lift * 0.45, x * (j ? 0.7 : 0.14), y + lift * 0.4)
        c.globalAlpha = fade * strength * (j === 1 ? 0.39 : 0.72)
        c.fillStyle = '#fffacd'
        c.fill()
      }
      c.restore()
    }
    c.restore()
  }
}

export function bindCover(img: HTMLImageElement, rift: boolean, full: boolean) {
  const art = makeScene(img, rift)
  const aura = createAura(rift, full)
  return (ctx: Pen, seconds: number, width: number, height: number) => {
    const f = powerAt(seconds, full)
    ctx.save()
    ctx.scale(width / 1800, height / 600)
    ctx.drawImage(art.ambient, 0, 0)
    const x = rift ? 1053 : 1291,
      y = rift ? 166 : 382
    light(ctx, x, y, rift ? 243 : 699, rift ? 269 : 579, '255,155,21', 0.3 + f.power * 0.21)
    light(ctx, 1159, 7, 687, 520, '81,191,255', f.flash * 0.42)
    aura(ctx, f)
    plume(ctx, f, rift)
    if (rift) {
      ctx.drawImage(art.foreground, 0, 0)
      light(ctx, 1304, 438, 370, 220, '255,118,9', 0.16 + f.charge * 0.4 + 0.06 * wave(f.t, 11))
      light(ctx, 1349, 330, 137, 115, '255,159,0', 0.25 + f.flash * 0.78 + 0.1 * wave(f.t, 19, 5))
      light(ctx, 914, 377, 87, 114, '255,171,12', 0.26 + 0.12 * wave(f.t, 13))
      light(ctx, 1131, 538, 207, 88, '255,126,9', 0.3 + 0.095 * wave(f.t, 9))
      bolt(ctx, ground, 28831, 3.5, 0.19 + 0.075 * wave(f.t, 8) + f.charge * 0.4, true, 3, 0.38)
    }
    lightSubject(ctx, art, f)
    drift(ctx, art, f)
    crawl(ctx, f, rift)
    discharge(ctx, f, rift)
    sparks(ctx, f, rift)
    gust(ctx, f, rift)
    ctx.restore()
  }
}
