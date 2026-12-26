import type { Pen } from '../../arcs/ink'
import { unit as cl, turn as tau } from '../../arcs/ink'
import {
  alpha,
  dot,
  generator as rng,
  gradient as grad,
  mix,
  path as shape,
  place,
  type Pair
} from '../ink'
import { band, bell, glint, glow, mountainSpike, petal, rock, step, wave } from './drawing'
import { fieldGeometry, renderPillar, type Anchor, type Pillar } from './field'
import { figures } from './figures'
import sunsetUrl from './sky.webp?url'
import bonesUrl from './ridge.webp?url'
import firstUrl from './reach.avif?url'
import secondUrl from './dive.avif?url'
import finalUrl from './close.avif?url'

export const duration = 8920
const { sin, cos, PI, hypot, abs, pow, min, max } = Math
const ease = (s: number, e: number, t: number) => 1 - (1 - cl((t - s) / (e - s))) ** 3
const on = (a: number, b: number, c: number, d: number, t: number) =>
  step(a, b, t) * (1 - step(c, d, t))

export function loadArt() {
  return Promise.all(
    [sunsetUrl, bonesUrl, firstUrl, secondUrl, finalUrl].map(async(url) => {
      const image = new Image()
      image.src = url
      await image.decode()
      return image
    })
  )
}

// Height is in drawing units, independent of the desktop zoom and the canvas pixel budget.
export function createFernScene(g: Pen, [sky, bone, ...cels]: HTMLImageElement[], full: boolean) {
  const H = 900
  const scale = g.canvas.height / H
  const W = g.canvas.width / scale
  const heroX = W * (W < 1250 ? 0.583 : 0.551)
  const settled = fieldGeometry(W, 1.35)
  const character = figures(g, W, bone, cels, scale)
  function ridgeMap(seed: number, range: number, y: number, lift: number, steps: number) {
    const rand = rng(seed)
    const p = new Path2D()
    p.moveTo(-range, H * 1.8)
    let edge = 0,
      drift = 0
    for (let i = 0; i <= steps; i++) {
      const x = ((2 * i) / steps - 1) * range
      edge = 0.74 * edge + rand() * 7 - 3.5
      drift = 0.94 * drift + rand() * 19 - 9.5
      const depth =
        0.58 * cos(x * 0.009 + seed) + 0.32 * sin(x * 0.023 + seed) + 0.22 * cos(x * 0.068 - seed)
      const yy = y + depth * lift + edge + drift * 0.8 + max(0, 0.9 - abs(x * 0.00185)) * 87
      p.lineTo(x, yy)
    }
    p.lineTo(range, 1.8 * H)
    p.closePath()
    return p
  }
  const ranges = [
    ridgeMap(127, 1600, 447, 93, 850),
    ridgeMap(34, 1600, 495, 77, 668),
    ridgeMap(495, 1600, 569, 114, 630)
  ]
  function scenery(t: number) {
    const intro = 1 - step(0.44, 1.42, t)
    const impact = bell(t - 1.09, 0.156)
    const atmosphere = 1.012 + intro * 0.14 + 0.025 * sin(t * 1.33) + impact * 0.048
    const ss = max(W / 1745, 1.045) * atmosphere
    const y = 332 + intro * 58 - 10 * (t - 3.6)
    g.drawImage(sky, heroX - 990 * ss, y - 336 * ss, 1980 * ss, 900 * ss)
    alpha(g, 0.53, () => {
      for (let j = 0; j < 5; j++) {
        g.beginPath()
        g.arc(heroX, y, (279 + j * 12) * ss, 1.68 + t * 0.1 + j * 0.35, 3.92 + t * 0.15 + j * 0.36)
        g.strokeStyle = j % 2 ? '#fee6a552' : '#fff1ae81'
        g.lineWidth = j === 1 ? 1.56 : 0.76
        g.stroke()
      }
    })
    const r = rng(87098)
    for (let j = 0; j < 76; j++) {
      const x = r() * W,
        v = r() * 490
      const a = 0.63 + 0.35 * sin(t * 2 + j)
      alpha(g, a, () => dot(g, x, v, 1.33 * r(), '#f9ddb177'))
    }
    place(g, heroX, 0, 0, 1, 1, () => {
      for (let j = 0; j < 3; j++) {
        const col = [
          ['#7a4435', '#e5af6a', '#7c7e58'],
          ['#263c3a', '#8a8157', '#447210'],
          ['#13272d', '#243737', '#112024']
        ][j]
        place(
          g,
          -t * 3 * j,
          15 * intro - j * impact * 7,
          0,
          max(1, W / 2510) * (1 + 0.06 * j * intro),
          1,
          () => {
            shape(g, ranges[j], grad(g, 0, 330, 0, 735, ...col))
          },
          0.6 + j * 0.165
        )
      }
      glow(g, -21, 495, 880, '#ffd27899', 0.16)
    })
    g.fillStyle = grad(
      g,
      0,
      0,
      W,
      0,
      '#011115c8',
      '#07212814',
      '#28160800',
      '#0e20181a',
      '#03101894'
    )
    g.fillRect(0, 0, W, H)
    glow(g, heroX, y + 176, 315, '#ff7e2141')
  }
  function birds(t: number) {
    const birdRandom = rng(87)
    for (let i = 0; i < 16; i++) {
      const u = birdRandom(),
        s = 3.3 + 8.4 * birdRandom()
      const x = heroX - 100 - 411 * u + (t - 3.25) * 65
      const y = 93 + 178 * birdRandom() + u * 38 + sin(t * 4 + i) * 8
      const flap = 0.5 + 0.5 * sin(i * 0.96 + (12 * t) / (s * 0.063 + 0.6))
      place(
        g,
        x,
        y,
        -0.16 + 0.5 * u,
        s,
        s * (0.15 + flap),
        () => {
          shape(
            g,
            'M-1.1 -.66Q-.31 -.64 0 0Q.5 -.54 1 -.37Q.36 -.22 .05 .33L-.18 .25Q-.37 -.25 -1.1 -.66Z',
            '#1a1815'
          )
        },
        0.85
      )
    }
  }
  function debris(t: number, front = false) {
    const rand = rng(front ? 186 : 314)
    const birth = front ? 0.75 : 0.39
    const span = front ? 1.55 : 1.38
    for (let i = 0; i < (front ? 48 : 108); i++) {
      const u = (t - birth - rand() * 0.56) / span
      const a = rand() * PI
      const f = 0.26 + 0.79 * rand()
      const size = (front ? 18 : 11) * (0.26 + rand() ** 2)
      if (u < 0 || u > 1) continue
      const x = cos(a) * (front ? 1175 : 915) * f * u + sin(i) * 135
      const y = H - 120 - 1700 * f * u * sin(a) + 1080 * u * u
      if (y < 0 || y > H + 42 || (front && abs(x) < 123)) continue
      rock(g, bone, x, y, size * (u + 0.71), i + t * 4.57, 3 * i, 1 - step(0.46, 1, u))
    }
  }
  function drift(t: number, near: boolean, grip?: Anchor) {
    const r = rng(near ? 6003 : 1173)
    const v = t + 0.85 * step(1.96, 2.75, t)
    const n = (near ? 16 : 35) * (full ? 1 : 0.65)
    for (let j = 0; j < n; j++) {
      const speed = 0.109 + r() * 0.135
      const seed = r() * 52
      const x = (((r() + v * speed) % 1) * 1.18 - 0.09) * W
      const y = (r() * 0.99 + 0.083 * t) * H + 47 * sin(v * 2.5 + seed) - 108 * step(1.98, 3.2, t)
      const size = (near ? 21 : 7) * (1 + r() ** 2 * 1.28)
      if (near && abs(x - heroX) < 146 && y < 502) continue
      if (t > 3.09 && abs(x - max(90, W * 0.139)) < 104 && y > 96 && y < 792) continue
      const fold = 0.35 + 0.65 * cos(v * 6.6 + seed)
      const clearance = grip
        ? hypot((x - grip.x) / (138 * grip.size), (y - grip.y) / (92 * grip.size))
        : 2
      alpha(g, step(0.72, 1.14, clearance), () =>
        petal(g, x, y, size, -0.25 + sin(seed + v * 4.22) * 1.54, fold, !near || j % 4 === 0)
      )
    }
    if (near) return
    for (let j = 0; j < 126; j++) {
      const x = ((r() + 0.08 * v) % 1) * W
      const y = ((r() + 2.78 - 0.138 * v) % 1) * H + 21 * cos(j + v * 8.8)
      const L = 1 + 3 * r() ** 3
      if (j % 13 === 0) glint(g, x, y, L * 1.64, 0.1)
      else dot(g, x, y, L, '#ffc570b3', L * 0.47, -0.63)
    }
  }
  function speedLines(x: number, y: number, t: number, k: number, ink: string, seed = 77) {
    if (k < 0.008) return
    const r = rng(seed)
    alpha(g, k, () => {
      for (let i = 0; i < 108; i++) {
        const a = tau * r(),
          radius = 1 / hypot(cos(a) / (W * 0.61), sin(a) / 589)
        const d = radius * (0.36 + 0.61 * ((r() + t * 2.7) % 1))
        const w = 0.27 + 5.4 * r() ** 4
        const length = radius * (0.07 + 0.48 * r())
        const p = new Path2D()
        const u = cos(a),
          v = sin(a)
        p.moveTo(x + u * d, y + v * d)
        p.lineTo(x + u * (d + length) - v * w, y + v * (d + length) + u * w)
        p.lineTo(x + u * (d + length) + v * w, y + v * (d + length) - u * w)
        shape(g, p, i % 4 ? ink : '#ffd18982')
      }
    })
  }
  function title(t: number) {
    const u = step(3.155, 3.34, t)
    if (u === 0) return
    const x = max(90, W * 0.139)
    const w = min(0.94, W / 1330)
    const chars = Array.from('早蕨之舞')
    const base = 181

    const rand = rng(427)
    place(g, x, base, -0.046, w, w, () => {
      alpha(g, 0.84 * u, () => {
        glow(g, 0, 212, 202, '#030d13fb', 2.45)
        for (let j = 0; j < 9; j++) {
          const d = (rand() - 0.5) * 93
          const y = -71 + rand() * 87
          const tall = 478 + rand() * 174
          band(
            g,
            (a) => [d + a * ((j % 3) - 1) * 28 + 19 * cos(7 * a + j * 0.19), y + a * tall],
            (a) => (14 + rand() * 20) * pow(sin(PI * a), 0.73),
            '#061316ba'
          )
        }
        for (let i = 0; i < 80; i++)
          dot(g, (rand() - 0.5) * 181, 461 * rand(), 0.34 + rand() ** 4 * 4, '#d59a5478')
      })
      for (let i = 0; i < 4; i++) {
        const amount = ease(3.129 + i * 0.103, 3.39 + i * 0.103, t)
        const dy = 32 + i * 132 + (i > 1 ? 3 : 0)
        const big = i === 1 || i === 3
        const s = big ? 147 : 132
        const nudge = (1 - amount) * 21
        place(
          g,
          [1, 8, -4, -5][i],
          dy - nudge,
          [0.01, -0.08, 0.04, -0.02][i],
          1 + 0.15 * (1 - amount),
          1 + 0.15 * (1 - amount),
          () => {
            g.beginPath()
            g.rect(-117, -100, 238, amount * 217)
            g.clip()
            g.font = '400 ' + s + 'px "Kimimaro Brush", KaiTi, STKaiti, serif'
            g.textAlign = 'center'
            g.textBaseline = 'middle'
            g.shadowColor = '#051216'
            g.shadowBlur = 9
            g.shadowOffsetY = 4
            g.fillStyle = grad(g, -21, -55, 17, 77, '#fff9e2', '#fff1c8', '#e2ab63')
            g.fillText(chars[i], 0, 5)
            g.shadowBlur = 0
            g.shadowOffsetY = 0
            g.shadowColor = 'transparent'
            if (amount < 0.986) glint(g, 0, -100 + amount * 206, 12, -0.03)
          },
          amount
        )
      }
      const seal = step(3.58, 3.73, t)
      const size = 1 + 0.77 * (1 - seal)
      place(
        g,
        -10,
        567,
        -0.038,
        size,
        size,
        () => {
          g.fillStyle = '#aa2014'
          g.fillRect(-34, -34, 68, 68)
          g.strokeStyle = '#ffac60'
          g.lineWidth = 1.2
          g.strokeRect(-31, -31, 62, 62)
          g.fillStyle = '#ffe9b0'
          g.textAlign = 'center'
          g.textBaseline = 'middle'
          g.font = '33px "Kimimaro Brush", KaiTi, serif'
          for (let j = 0; j < 4; j++) g.fillText('骨上生花'[j], j > 1 ? -14 : 14, j % 2 ? 15 : -13)
          for (let j = 0; j < 37; j++)
            dot(g, (rand() - 0.5) * 68, (rand() - 0.5) * 68, rand() * 1.2, '#41161e94')
        },
        seal
      )
    })
  }
  function opening(t: number) {
    if (t <= 0) return
    const u = cl(t / 0.66)
    const r = rng(5916)
    const reach = ease(0.047, 0.59, t)
    const x = W * 0.51,
      y = H * 0.52
    if (u < 1) {
      alpha(g, step(0.204, 0.507, t), () => {
        g.fillStyle = grad(g, 0, 0, 0, H, '#041720e0', '#0e1424af', '#07111be9')
        g.fillRect(0, 0, W, H)
      })
      alpha(g, 1 - step(0.4, 0.6, t), () => {
        for (let j = 0; j < 21; j++) {
          const a = r() * tau
          const len = (0.18 + 0.52 * r()) * W * reach
          place(g, x, y, a, len / 300, len / 300, () => {
            const p = new Path2D()
            p.moveTo(0, 0)
            const trace: Pair[] = []
            for (let k = 0; k < 11; k++) {
              const a = (k + 1) * 27,
                h = sin(k * 4.57 + j) * r() * 18
              trace.push([a, h])
              p.lineTo(a, h)
            }
            for (let k = 10; k >= 0; k--) p.lineTo(trace[k][0], trace[k][1] + (12 - k) * 0.23)
            p.closePath()
            shape(g, p, j % 4 === 0 ? '#a42119' : j % 3 ? '#102923' : '#917347')
          })
        }
        glow(g, x, y, 217 * reach, '#ff852bb3', 0.47)
        glint(g, x, y, 65 * cl(t / 0.274), -0.29)
        wave(g, x, y, t / 0.47, W * 0.676, '#981d11')
      })
      if (t > 0.174) {
        for (let j = 0; j < 11; j++) {
          const k = step(0.139 + 0.008 * j, 0.533, t)
          const X = ((j + 0.5) / 11) * W
          const d = j % 2 ? 1 : -1
          const Y = d < 0 ? H + 41 : -41
          const len = 357 + r() * 648
          mountainSpike(
            g,
            bone,
            X,
            Y,
            len,
            d < 0 ? (j - 4) * 0.05 : PI + (j - 6) * 0.041,
            0.81 + r() * 0.5,
            j % 3,
            j % 2,
            k,
            X > x ? 1 : -1,
            1,
            1
          )
        }
      }
    }
  }
  function edgeMask(t: number) {
    const q = step(4.67, 5.38, t)
    if (!q) return
    if (q === 1) {
      g.clearRect(0, 0, W, H)
      return
    }
    g.save()
    g.globalCompositeOperation = 'destination-out'
    const rand = rng(5)
    const x = mix(-0.5 * W, 1.59 * W, q)
    const ink = grad(
      g,
      x - W * 0.46,
      H * 0.72,
      x + 0.25 * W,
      H * 0.14,
      '#000',
      '#000',
      '#000000bf',
      '#00000000'
    )
    g.fillStyle = ink
    g.fillRect(0, 0, W, H)
    const c = cl((t - 4.72) / 0.53)
    for (let i = 0; i < 250; i++) {
      const u = rand(),
        v = rand()
      const age = cl((c - v * 0.33 - u * 0.21) * 2.12)
      if (age <= 0) continue
      dot(g, u * W + age * 127, H * v - age * 65, (9 + 76 * rand()) * age, '#000', age * 26, -0.48)
    }
    g.restore()
  }
  function groundMist(t: number, y: number, front: boolean) {
    const wind = ease(0.45, 1.57, t)
    const r = rng(front ? 948 : 236)
    const phase = front ? step(0.68, 1.33, t) : step(0.51, 1.13, t)
    const hue = front ? '#43716b5b' : '#fce4a186'
    if (phase <= 0) return
    alpha(g, phase * (1 - 0.45 * step(3.25, 4.42, t)), () => {
      for (let j = 0; j < (front ? 18 : 30); j++) {
        const sign = j % 2 ? 1 : -1
        const width = 92 + r() * 228
        const d = (120 + 787 * r()) * (0.24 + 0.76 * wind)
        const h = y + r() * 81 - 46 + (front ? 19 : 5) * cos(12 * j + t * 2.53)
        const x = heroX + sign * d + (t - 3.5) * 51
        const sy = 0.08 + r() * 0.156
        if (abs(x - heroX) < 171) continue
        place(g, x, h, -0.046 + sin(j + t) * 0.072, 1, sy, () => glow(g, 0, 0, width, hue))
      }
    })
  }
  function drawBackground(t: number, list: Pillar[]) {
    const crush = bell(t - 0.702, 0.121) + bell(t - 1.012, 0.119) * 0.67
    scenery(2.05 + 0.65 * t)
    birds(1 + 0.75 * t)
    for (let k = 0; k < 4; k++) {
      for (const p of list) {
        if (p.depth === k) renderPillar(g, bone, p, W)
      }
      if (k < 3) {
        const y = 515 + k * 99
        g.fillStyle = grad(
          g,
          0,
          y - 91,
          0,
          y + 146,
          '#759a8700',
          k === 0 ? '#bdb28e7b' : '#627e756c',
          '#163133bb'
        )
        g.fillRect(0, y - 91, W, 700)
        glow(g, heroX, y, 806, k < 2 ? '#fce3a779' : '#e0984e38', 0.135)
      }
    }
    groundMist(1.43 + t, 641, false)
    place(g, heroX, 0, 0, 1, 1, () => debris(t))
    for (const p of list) {
      if (p.depth === 4) renderPillar(g, bone, p, W)
    }
    if (t < 1.484) {
      const fade = step(0.41, 0.82, t) * (1 - step(1.14, 1.48, t))
      alpha(g, fade, () => {
        wave(g, heroX, 725, (t - 0.51) / 0.84, W * 0.74, '#ffe1a8')
        wave(g, heroX, 710, (t - 0.68) / 0.74, W * 0.63, '#f8b34a')
        glow(g, heroX, 706, 671, '#fbb66594', 0.26)
      })
      speedLines(heroX, 497, t, crush * 0.56, '#f4f5ac90', 14)
    }
    g.fillStyle = grad(g, 0, H * 0.66, 0, H, '#06202300', '#07191f3d', '#050e16df')
    g.fillRect(0, H * 0.66, W, H * 0.35)
    groundMist(1.2 + t, 811, true)
    drift(t, false)
  }
  // The environment has its own clock so the poses can hold still while mist and petals drift.
  const cues = [
    [0, 0],
    [1.25, 1.25],
    [2.22, 1.66],
    [2.76, 1.8],
    [3.32, 2.08],
    [4.24, 2.44],
    [4.77, 2.68],
    [5.34, 3.01],
    [6.76, 3.6],
    [7.66, 4.32],
    [8.38, 4.84],
    [8.92, 5.48]
  ]
  function fieldClock(t: number) {
    for (let i = 1; i < cues.length; i++) {
      const [at, v] = cues[i]
      if (t > at) continue
      const [last, base] = cues[i - 1]
      return mix(base, v, cl((t - last) / (at - last)))
    }
    return 5.48
  }
  return function drawScene(time: number) {
    const seconds = time / 1000
    const t = fieldClock(seconds)
    g.setTransform(scale, 0, 0, scale, 0, 0)
    g.clearRect(0, 0, W, H)
    g.lineJoin = 'round'
    g.lineCap = 'round'
    if (t <= 0 || t >= 5.46) return

    const shake =
      (bell(t - 0.583, 0.071) + 0.63 * bell(t - 0.942, 0.101)) *
      (1 - step(1.08, 1.23, t)) *
      (full ? 1 : 0)
    const cover = 1 + 0.024 * shake
    const camX = shake * 8 * sin(seconds * 198.36),
      camY = shake * 7 * cos(seconds * 276.11)
    if (t < 0.61) opening(t)
    g.save()
    g.translate(camX + W / 2, camY + H / 2)
    g.scale(cover, cover)
    g.translate(-W / 2, -H / 2)
    if (t > 0.37)
      alpha(g, step(0.37, 0.562, t), () => {
        const list = t < 1.35 ? fieldGeometry(W, t) : settled
        drawBackground(t, list)
        const attachment = character(seconds, list)
        alpha(g, 0.86, () => place(g, heroX, 0, 0, 1, 1, () => debris(t, true)))
        title(t + 0.056)
        drift(t, true, attachment)
      })
    g.restore()
    if (t > 4.47) {
      edgeMask(t)
      const q = step(4.51, 5.32, t)
      const rand = rng(764)
      alpha(g, on(4.49, 4.78, 5.123, 5.469, t), () => {
        for (let i = 0; i < (full ? 74 : 42); i++) {
          const X = (rand() - 0.5) * W * 1.16 + W * 1.77 * q
          const Y = (rand() * 1.65 - 0.03 - q * 0.63) * H
          const size = 9 + 79 * rand() ** 2
          petal(g, X, Y, size, 23 * q + i * 0.71, 0.23 + 0.77 * sin(16 * q + i * 3), i % 4 !== 0)
        }
      })
    }
  }
}
