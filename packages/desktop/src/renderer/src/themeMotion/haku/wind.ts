import { anchors, panels, strands, type Material, type Point, type Row } from './patterns'

type Pen = CanvasRenderingContext2D
interface Vertex {
  u: number
  v: number
  x: number
  y: number
  z: number
  light: number
  coverage: number
}

interface Guide extends Vertex {
  b: number
  p: number
  force: number
}

interface Influence {
  a: Guide
  b: Guide
  d: Guide
  A: number
  B: number
  C: number
  weight: number
}

interface Particle extends Vertex {
  influences: Influence[]
  normal: number
  mobility: number
  last?: Panel
}

interface Panel {
  grid: {
    s: number
    major: number
    weight: number
    v0: number
    v1: number
    v2: number
    v3: number
    verts: Guide[]
  }[]
  series: Float32Array
  axis: 'x' | 'y'
  amp: number
  phase: number
  kind: Material
  reverse: boolean
}

interface Strand {
  vertices: { x: number; y: number; q: number; dx: number; dy: number; len: number }[]
  width: number
  amp: number
  phase: number
  color: string
  detail: string
  mode: Material
  seq: Float32Array
}

interface Texture {
  px: Uint8ClampedArray
  width: number
  height: number
  m: number
}

interface Raster {
  sw: number
  sh: number
  screen: Uint8ClampedArray
  ox: number
  units: number
}
const { PI, sin, cos, abs, max, min, sqrt, floor, hypot } = Math
const tau = PI * 2
const limit = (v: number, a: number, b: number) => min(b, max(a, v))
const mix = (a: number, b: number, p: number) => a + p * (b - a)
const clamp = (v: number) => max(0, min(1, v))
const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t))
const breeze = [0, 1.01, 1.12, 1.45, 1.63, 0.9, 1.02]
const modes = {
  hair: [10.6, 1.05, 0.51, 0.8],
  silk: [12.4, 0.92, 0.48, 1.18],
  cloth: [7.7, 1.12, 0.84, 1.05],
  tie: [13.1, 0.74, 0.39, 1.07],
  wisp: [14.4, 0.85, 0.39, 1.28]
}
const period = 10.8
const samplesPerSecond = 60
const cycleSamples = period * samplesPerSecond
const segments = 14
const stride = (segments + 1) * 2
function wind(t: number, s: number, phase: number, speed: number, flex: number) {
  const a = (t * tau) / period
  const u = a - s * 0.198 * flex
  return (
    0.64 * sin(u * 2 + phase * 0.39) +
    0.38 * sin((u - 0.08 * s) * 3 + phase * 0.54 + 1.7) +
    0.28 * sin(5 * u + phase + 2.4) +
    0.13 * cos(8 * u + phase * 1.3) +
    0.11 * sin(u * 11 + phase * 1.83) * speed
  )
}

// A warm-up period settles the springs before we sample one loop at 60 Hz.
// Interpolating those samples keeps a strand in sync at both motion frame rates.
function motion(id: number, kind: Material, phase: number, lag: number) {
  const [stiffness, damping, delay, detail] = modes[kind]
  const dt = 1 / samplesPerSecond
  const omega = stiffness * breeze[id]
  const data = new Float32Array(cycleSamples * stride)
  for (let depth = 0; depth <= 1; depth++) {
    const offsets = new Float64Array(segments + 1)
    const velocities = new Float64Array(segments + 1)
    // The force repeats on the second pass. Each stored target can be replaced
    // with its final displacement immediately after its last use.
    for (let frame = 0; frame < cycleSamples; frame++) {
      const t = frame * dt
      for (let i = 1; i <= segments; i++) {
        const u = i / segments
        const drive = wind(t - lag * delay * u, u, phase + depth * 0.94, detail, lag)
        data[frame * stride + i * 2 + depth] =
          drive * (0.76 + 0.24 * u) + 0.12 * sin(((t * tau) / period) * 7 + phase * 0.12 - u * 4)
      }
    }
    for (let pass = 0; pass < 2; pass++) {
      for (let frame = 0; frame < cycleSamples; frame++) {
        const base = frame * stride + depth
        for (let i = 1; i <= segments; i++) {
          const target = data[base + i * 2]
          const bend = offsets[i - 1] + offsets[min(i + 1, segments)] - 2 * offsets[i]
          const spring = (target - offsets[i] + 1.64 * bend) * omega * omega
          velocities[i] += (spring - 1.55 * damping * omega * velocities[i]) * dt
        }
        for (let i = 1; i <= segments; i++) {
          offsets[i] += velocities[i] * dt
          if (pass === 1) data[base + i * 2] = offsets[i]
        }
      }
    }
  }
  return data
}

function readChain(series: Float32Array, t: number, q: number, d = 0) {
  const time = (((t % period) + period) % period) * samplesPerSecond
  const i = floor(time) % cycleSamples
  const s = clamp(q) * segments
  const a = min(floor(s), segments - 1)
  const f = s - a
  const b = i * stride + a * 2 + d
  const k = ((i + 1) % cycleSamples) * stride + a * 2 + d
  return mix(mix(series[b], series[b + 2], f), mix(series[k], series[k + 2], f), time - floor(time))
}

function sampleRows(rows: Row[], at: number) {
  const i = rows.findIndex((r, j) => j > 0 && at <= r[0] + 0.00001)
  if (i < 1) return rows[rows.length - 1]
  const a = rows[i - 1],
    b = rows[i],
    u = clamp((at - a[0]) / (b[0] - a[0]))
  return a.map((n, j) => mix(n, b[j], u))
}
const columns = [
  [-1, 0],
  [-0.83, 0.08],
  [-0.63, 0.33],
  [-0.41, 0.65],
  [-0.23, 0.91],
  [0, 1],
  [0.2, 1],
  [0.5, 1],
  [0.8, 1],
  [1, 1],
  [1.23, 0.91],
  [1.41, 0.65],
  [1.63, 0.33],
  [1.83, 0.08],
  [2, 0]
]
function surface(
  id: number,
  kind: Material,
  axis: Panel['axis'],
  amp: number,
  phase: number,
  rows: Row[],
  reverse: boolean,
  lag: number
): Panel {
  const grid: Panel['grid'] = [],
    series = motion(id, kind, phase, lag)
  const start = rows[0][0],
    end = rows[rows.length - 1][0]
  const dim = end - start,
    cloth = kind === 'cloth'
  const stations = []
  for (let k = 0; k < rows.length - 1; k++) {
    const a = rows[k][0],
      b = rows[k + 1][0],
      parts = Math.ceil((b - a) / (cloth ? 5 : 3.35))
    for (let j = 0; j < parts; j++) stations.push(mix(a, b, j / parts))
  }
  stations.push(end)
  for (const major of stations) {
    const [, v0, v1, v2, v3, weight] = sampleRows(rows, major)
    const s = reverse ? (end - major) / dim : (major - start) / dim
    const verts: Guide[] = []
    for (const [b, p] of columns) {
      const cross = b < 0 ? mix(v0, v1, b + 1) : b > 1 ? mix(v2, v3, b - 1) : mix(v1, v2, b)
      const X = axis === 'y' ? cross : major,
        Y = axis === 'y' ? major : cross
      verts.push({
        u: X,
        v: Y,
        x: X,
        y: Y,
        b,
        p,
        force: clamp(weight * 3),
        z: 0,
        coverage: min(1, p * 6),
        light: 1
      })
    }
    grid.push({ s, major, weight, v0, v1, v2, v3, verts })
  }
  if (reverse) grid.reverse()
  return { grid, series, axis, amp, phase, kind, reverse }
}

// Bending shortens the projected length. Limit the correction near the seam so the
// outer edge stays fixed to the still illustration even at the peak of a gust.
function pose(patch: Panel, t: number, power: number, hit: number) {
  const { grid, axis, amp, phase, kind, series, reverse } = patch
  const cloth = kind === 'cloth'
  let lastA = 0,
    lastZ = 0,
    shortening = 0
  for (let i = 0; i < grid.length; i++) {
    const row = grid[i]
    const { s, major, weight, v0, v1, v2, v3, verts } = row
    const wave = readChain(series, t, s)
    const second = readChain(series, t, s, 1)
    const impulse = hit * 0.46 * sin(s * 3.9 - hit * 2.05)
    const scale = power * amp * weight
    const across = scale * (wave + impulse)
    const z = scale * (second * 0.61 + 0.14)
    if (i > 0) {
      const pitch = max(0.1, abs(major - grid[i - 1].major))
      const transverse = (across - lastA) ** 2 + (z - lastZ) ** 2
      shortening += pitch - sqrt(max(pitch * pitch * 0.79, pitch * pitch - transverse))
    }
    lastA = across
    lastZ = z
    const tetherWeight = clamp(weight * 2.8)
    const axial = min(shortening, abs(amp) * 0.24) * tetherWeight * (reverse ? 1 : -1)
    const span = v2 - v1
    for (const pt of verts) {
      const { u, v, b, p } = pt
      const center = clamp(b)
      const theta = s * 6.6 - t * (kind === 'cloth' ? 3.8 : 4.55) + phase
      const ripple = sin(5 * center + theta) + 0.28 * sin(10 * center + 1.36 * theta)
      const twist = (center - 0.5) * sin(theta * 0.8 + phase)
      const depth = (z + scale * (cloth ? 0.39 * ripple + 0.31 * twist : 0.16 * twist)) * p
      const roll = cloth ? scale * (0.21 * ripple + 0.21 * twist) : scale * 0.033 * twist
      const vdiff = limit(across + roll, -0.62 * (v1 - v0), 0.62 * (v3 - v2))
      const slide = cloth
        ? scale * (0.31 * second + 0.13 * sin(theta + center * 2))
        : 0.24 * scale * twist
      const projected = 620 / (620 - depth)
      const offset = ((center - 0.5) * span + (across + roll - vdiff) * 0.08) * (projected - 1)
      const a = (axial + slide) * p * projected
      const k = vdiff * p + offset
      pt.x = u + (axis === 'y' ? k : a)
      pt.y = v + (axis === 'y' ? a : k)
      pt.z = depth
      pt.light =
        1 +
        (cloth
          ? 0.057 * cos(theta + 5 * center) + 0.028 * ripple
          : 0.028 * cos(theta + phase + center * 3)) *
          power *
          weight *
          p
    }
  }
}

// Rasterize only the moving regions, using the original cover as the texture.
// Sampling both sides of a shared edge avoids the hairline gaps left by canvas clips.
function triangle(a: Vertex, b: Vertex, d: Vertex, src: Texture, raster: Raster) {
  const { sw, sh, screen, ox, units } = raster
  const ax = (a.x - ox) * units,
    ay = a.y * units
  const bx = (b.x - ox) * units,
    by = b.y * units
  const dx = (d.x - ox) * units,
    dy = d.y * units
  const det = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax)
  if (abs(det) < 0.0001) return
  const ix = max(0, floor(min(ax, bx, dx))),
    ex = min(sw - 1, floor(max(ax, bx, dx)))
  const iy = max(0, floor(min(ay, by, dy))),
    ey = min(sh - 1, floor(max(ay, by, dy)))
  const ta = (dy - ay) / det,
    tb = (ax - dx) / det,
    tc = (ay - by) / det,
    td = (bx - ax) / det
  const { px, width, height, m } = src
  const u0 = a.u * m - 0.5,
    u1 = (b.u - a.u) * m,
    u2 = (d.u - a.u) * m
  const v0 = a.v * m - 0.5,
    v1 = (b.v - a.v) * m,
    v2 = (d.v - a.v) * m
  const ca = a.coverage,
    cb = b.coverage - ca,
    cc = d.coverage - ca
  const la = a.light,
    lb = b.light - la,
    lc = d.light - la
  for (let y = iy; y <= ey; y++) {
    let t = ta * (ix + 0.5 - ax) + tb * (y + 0.5 - ay),
      s = tc * (ix + 0.5 - ax) + td * (y + 0.5 - ay)
    for (let x = ix, j = (y * sw + ix) * 4; x <= ex; x++, j += 4, t += ta, s += tc) {
      if (t < -0.00001 || s < -0.00001 || s + t > 1.00001) continue
      const a0 = ca + cb * t + cc * s
      if (a0 < 0.004) continue
      const u = max(0, min(width - 1.0001, u0 + t * u1 + s * u2))
      const v = max(0, min(height - 1.0001, v0 + t * v1 + s * v2))
      const x0 = u | 0,
        y0 = v | 0,
        fx = u - x0,
        fy = v - y0
      const adr = 4 * (y0 * width + x0),
        adr2 = adr + 4 * width
      const light = la + lb * t + lc * s
      const w00 = (1 - fx) * (1 - fy) * light,
        w01 = fx * (1 - fy) * light,
        w10 = (1 - fx) * fy * light,
        w11 = fx * fy * light
      const a1 = (screen[j + 3] * (1 - a0)) / 255,
        an = a0 + a1
      for (let k = 0; k < 3; k++) {
        const col =
          px[adr + k] * w00 + px[adr + k + 4] * w01 + px[adr2 + k] * w10 + px[adr2 + k + 4] * w11
        screen[j + k] = (col * a0 + screen[j + k] * a1) / an
      }
      screen[j + 3] = 255 * an
    }
  }
}

function freedom(id: number, x: number, y: number) {
  let strength = 1
  for (const [l, t, r, b, d] of anchors[id]) {
    strength = min(strength, smooth(max(l - x, x - r, t - y, y - b) / d))
  }
  return strength
}

// Adjacent locks and sleeves share vertices. Competing influences are normalized
// once at bind time so overlapping strips cannot tear when they move apart.
function joinPanels(id: number, regions: Panel[]) {
  const step = 2
  const mesh = new Map<number, Particle>()
  const sampleVertex = (u: number, v: number): Particle => {
    const index = v * 1024 + u
    let pt = mesh.get(index)
    if (!pt) {
      pt = { u, v, x: u, y: v, z: 0, coverage: 0, light: 1, influences: [], normal: 0, mobility: 0 }
      mesh.set(index, pt)
    }
    return pt
  }
  function face(a: Guide, b: Guide, d: Guide, sheet: Panel) {
    const x0 = Math.ceil(min(a.u, b.u, d.u) / step) * step,
      y0 = Math.ceil(min(a.v, b.v, d.v) / step) * step
    const x1 = floor(max(a.u, b.u, d.u) / step) * step,
      y1 = floor(max(a.v, b.v, d.v) / step) * step
    const D = (b.u - a.u) * (d.v - a.v) - (d.u - a.u) * (b.v - a.v)
    if (abs(D) < 1e-7) return
    for (let y = y0; y <= y1; y += step)
      for (let x = x0; x <= x1; x += step) {
        const B = ((x - a.u) * (d.v - a.v) - (y - a.v) * (d.u - a.u)) / D
        const C = ((b.u - a.u) * (y - a.v) - (b.v - a.v) * (x - a.u)) / D,
          A = 1 - B - C
        if (min(A, B, C) < -0.0001) continue
        const pt = sampleVertex(x, y)
        if (pt.last === sheet) continue
        pt.last = sheet
        const w = A * a.p * a.force + B * b.p * b.force + C * d.p * d.force
        if (w <= 0.0005) continue
        pt.influences.push({ a, b, d, A, B, C, weight: w * w })
        pt.coverage = max(pt.coverage, clamp(5 * w))
        pt.normal += w * w
      }
  }
  for (const patch of regions) {
    for (let i = 1; i < patch.grid.length; i++) {
      const a = patch.grid[i - 1].verts,
        b = patch.grid[i].verts
      for (let j = 1; j < columns.length; j++) {
        face(a[j - 1], a[j], b[j], patch)
        face(a[j - 1], b[j - 1], b[j], patch)
      }
    }
  }
  const vertices = [...mesh.values()].filter((p) => p.normal > 0)
  for (const p of vertices) {
    p.mobility = freedom(id, p.u, p.v)
    p.coverage *= p.mobility
  }
  for (const pt of vertices)
    for (const edge of pt.influences) {
      const k = edge.weight / pt.normal
      edge.A *= k
      edge.B *= k
      edge.C *= k
    }
  const coords = new Set<number>()
  for (const { u, v } of vertices)
    for (const i of [0, -step]) for (const j of [0, -step]) coords.add((v + i) * 1024 + u + j)
  const triangles: Particle[] = []
  for (const cell of coords) {
    const y = floor(cell / 1024),
      x = cell - y * 1024
    const tl = sampleVertex(x, y),
      tr = sampleVertex(x + step, y),
      br = sampleVertex(x + step, y + step),
      bl = sampleVertex(x, y + step)
    triangles.push(tl, tr, br, tl, bl, br)
  }
  const normals = vertices.map((p) => ({
    p,
    left: sampleVertex(p.u - step, p.v),
    right: sampleVertex(p.u + step, p.v),
    top: sampleVertex(p.u, p.v - step),
    bottom: sampleVertex(p.u, p.v + step)
  }))
  return { vertices, triangles, normals, regions }
}

function drape(
  mesh: ReturnType<typeof joinPanels>,
  t: number,
  power: number,
  hit: number,
  tex: Texture,
  raster: Raster
) {
  const { vertices, triangles, normals } = mesh
  for (const patch of mesh.regions) pose(patch, t, power, hit)
  for (let i = 0; i < vertices.length; i++) {
    const p = vertices[i]
    let x = 0,
      y = 0,
      z = 0,
      l = 0
    for (let j = 0; j < p.influences.length; j++) {
      const { a, b, d, A, B, C } = p.influences[j]
      x += a.x * A + b.x * B + d.x * C
      y += a.y * A + b.y * B + d.y * C
      z += a.z * A + b.z * B + d.z * C
      l += a.light * A + b.light * B + d.light * C
    }
    p.x = mix(p.u, x, p.mobility)
    p.y = mix(p.v, y, p.mobility)
    p.z = z * p.mobility
    p.light = 1 + (l - 1) * p.mobility
  }
  for (const { p, left, right, top, bottom } of normals) {
    const ax = right.x - left.x,
      ay = right.y - left.y,
      az = right.z - left.z
    const bx = bottom.x - top.x,
      by = bottom.y - top.y,
      bz = bottom.z - top.z
    const nx = ay * bz - az * by,
      ny = az * bx - ax * bz,
      nz = ax * by - ay * bx
    const lit = (0.4 * nx - 0.74 * ny + 0.52 * nz) / sqrt(nx * nx + ny * ny + nz * nz + 1e-6)
    p.light += limit((lit - 0.52) * 0.155, -0.11, 0.083)
  }
  for (let i = 0; i < triangles.length; i += 3)
    triangle(triangles[i], triangles[i + 1], triangles[i + 2], tex, raster)
}

function strand(
  id: number,
  mode: Material,
  pts: Point[],
  width: number,
  amp: number,
  phase: number,
  color: string,
  detail: string,
  lag: number
): Strand {
  const seq = motion(id, mode, phase, lag)
  const vertices: Strand['vertices'] = []
  const n = 24
  for (let j = 0; j <= n; j++) {
    const z = (j / n) * (pts.length - 1)
    const i = min(floor(z), pts.length - 2),
      f = z - i
    const coord = (k: number) => {
      const a = pts[max(0, i - 1)][k],
        b = pts[i][k],
        d = pts[i + 1][k],
        e = pts[min(i + 2, pts.length - 1)][k]
      return b + 0.5 * f * (d - a + f * (2 * a - 5 * b + 4 * d - e + f * (3 * b - a - 3 * d + e)))
    }
    const x = coord(0),
      y = coord(1)
    const v = { x, y, q: j / n, dx: 0, dy: 0, len: 0 }
    if (j > 0) {
      const prev = vertices[j - 1]
      v.dx = x - prev.x
      v.dy = y - prev.y
      v.len = hypot(v.dx, v.dy)
    }
    vertices.push(v)
  }
  return { vertices, width, amp, phase, color, detail, mode, seq }
}

function drawPart(ctx: Pen, part: Strand, t: number, strength: number, hit: number) {
  const { vertices, width, amp, phase, color, detail, mode, seq } = part
  const silk = mode === 'silk'
  const left: Point[] = [],
    right: Point[] = [],
    fold: Point[] = []
  let x = vertices[0].x,
    y = vertices[0].y,
    z = 0
  let dx: number
  let dy: number
  for (let j = 0; j < vertices.length; j++) {
    const v = vertices[j],
      q = v.q
    const d = readChain(seq, t, q, 0),
      b = readChain(seq, t, q, 1)
    const angle = amp * strength * (d + hit * 0.38 * cos(q * 3.8 - 1.3)) * smooth(q * 3.4)
    const curl = amp * strength * b * 0.57
    if (j) {
      dx = (v.dx * cos(angle) - v.dy * sin(angle)) * cos(curl)
      dy = (v.dx * sin(angle) + v.dy * cos(angle)) * cos(curl)
      x += dx
      y += dy
      z += v.len * sin(curl)
    } else {
      dx = vertices[1].dx
      dy = vertices[1].dy
    }
    const tilt = 0.65 * sin(t * (silk ? 3.6 : 2.4) + phase - q * 5.4) * strength
    const w =
      0.5 *
      width *
      (silk
        ? (0.42 + 0.72 * q) * (0.96 - 0.25 * cos(q * 7 + phase + t * 2) * strength)
        : Math.pow(1 - q, 0.63) * (0.57 + 0.82 * sin(PI * q))) *
      cos(tilt)
    const f = 690 / (690 - z)
    const ax = vertices[0].x + (x - vertices[0].x) * f,
      ay = vertices[0].y + (y - vertices[0].y) * f
    const k = (w * f) / max(0.001, hypot(dx, dy))
    left.push([ax - dy * k, ay + dx * k])
    right.push([ax + dy * k, ay - dx * k])
    const crease = 0.28 + 0.47 * sin(q * 8 - 3 * t + phase)
    fold.push([ax + dy * k * crease, ay - dx * k * crease])
  }
  const trace = (arr: Point[], rev = false) => {
    for (let i = 0; i < arr.length; i++) {
      const [a, b] = arr[rev ? arr.length - 1 - i : i]
      ctx.lineTo(a, b)
    }
  }
  ctx.beginPath()
  trace(left)
  trace(right, true)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.globalAlpha = clamp(strength * 2.3) * (silk ? 0.95 : 0.94)
  ctx.fill()
  ctx.strokeStyle = silk ? '#263449' : '#141e2a'
  ctx.lineWidth = silk ? 0.29 : 0.085
  ctx.stroke()
  if (width > 1.15) {
    ctx.beginPath()
    trace(left)
    trace(fold, true)
    ctx.closePath()
    ctx.fillStyle = detail
    ctx.globalAlpha *= silk ? 0.74 : 0.36
    ctx.fill()
  }
}

type WindPainter = (pen: Pen, seconds: number, force: number, gust: number) => void

// Each pane owns its decoded textures. Reuse the same buffers for repeated
// copies of a cover and release them when that pane detaches its motion layer.
export function bindWind(
  id: number,
  image: HTMLImageElement,
  ratio: number
): WindPainter | undefined {
  const buffer = document.createElement('canvas')
  const graphics = buffer.getContext('2d')
  if (!graphics) return
  const m = ratio > 1 ? 3 : 2
  buffer.width = 600 * m
  buffer.height = 200 * m
  graphics.imageSmoothingQuality = 'high'
  graphics.drawImage(image, 0, 0, buffer.width, buffer.height)
  const tex: Texture = {
    px: graphics.getImageData(0, 0, buffer.width, buffer.height).data,
    width: buffer.width,
    height: buffer.height,
    m
  }
  const ox = [0, 226, 294, 160, 252, 360, 224][id]
  const units = ratio > 1 ? 2 : 1.5
  const sw = (600 - ox) * units,
    sh = 200 * units
  buffer.width = sw
  buffer.height = sh
  const result = graphics.createImageData(sw, sh)
  const raster = { sw, sh, screen: result.data, ox, units }
  const regions: Panel[] = [],
    curves: Strand[] = []
  panels(id, (...args) => {
    regions.push(surface(id, ...args))
  })
  strands(id, (...args) => {
    curves.push(strand(id, ...args))
  })
  const mesh = joinPanels(id, regions)
  return (pen, seconds, force, gust) => {
    result.data.fill(0)
    const power = force * (1 + gust * 0.26)
    const t = seconds + gust * 0.12
    drape(mesh, t, power, gust, tex, raster)
    graphics.putImageData(result, 0, 0)
    graphics.save()
    graphics.setTransform(units, 0, 0, units, -ox * units, 0)
    for (const part of curves) drawPart(graphics, part, t, power, gust)
    graphics.restore()
    pen.save()
    pen.globalCompositeOperation = 'destination-over'
    pen.drawImage(buffer, ox, 0, 600 - ox, 200)
    pen.restore()
  }
}
