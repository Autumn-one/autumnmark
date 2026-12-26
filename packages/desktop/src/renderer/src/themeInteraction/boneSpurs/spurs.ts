import type { Pen } from '../arcs/ink'
import { generator, path, shadow } from './ink'
import url from './spurs.webp?url'
import jointsUrl from './joints.webp?url'
import groveUrl from './grove.webp?url'

// The atlas contains 24 views of the sculpt in 0.12 radian steps, then one strip of broken tips.
// Panes share the decoded texture. Small selection tiles need only a single draw per spike.
const tileWidth = 176
const tileHeight = 528
const shardSize = 80
let atlas: HTMLImageElement | undefined
let joints: HTMLImageElement | undefined
let grove: HTMLImageElement | undefined

function load(url: string) {
  const image = new Image()
  image.src = url
  return image
}

export function prepareJoints() {
  if (!joints) joints = load(jointsUrl)
}

export function prepareGrove() {
  if (!grove) grove = load(groveUrl)
}

export function prepareSpurs() {
  if (atlas) return
  atlas = load(url)
}

interface Bone {
  x: number
  y: number
  angle: number
  size: number
  width: number
  frame: number
  chip: boolean
}

export function spike(
  x: number,
  y: number,
  tipX: number,
  tipY: number,
  roll = 0.2,
  tilt = 0.1,
  width = 1
): Bone {
  const dx = tipX - x
  const dy = tipY - y
  const size = Math.hypot(dx, dy) / 1.99
  // The asymmetrical root ends just short of the lower edge of the tile.
  return {
    x: x + dx * 0.476,
    y: y + dy * 0.476,
    angle: Math.atan2(dx, -dy),
    size,
    width: width / Math.cos(tilt),
    frame: Math.max(0, Math.min(23, Math.round(roll / 0.12) + 10)),
    chip: false
  }
}

export function chip(x: number, y: number, size: number, angle: number, index: number): Bone {
  return { x, y, size, angle, width: 1, frame: index % 12, chip: true }
}

export function fragments(count: number, progress: number, seed: number, range = 146, dy = 0) {
  const parts: Bone[] = []
  if (progress <= 0.015) return parts
  const random = generator(seed)
  for (let i = 0; i < count; i++) {
    const angle = random() * 2 * Math.PI
    const radius = (0.42 + 0.58 * random()) * range * progress
    const x = Math.cos(angle) * radius
    const y = dy + Math.sin(angle) * radius + 0.16 * range * progress * progress
    const size = (4 + random() * 12) * Math.min(1, 5 * progress)
    parts.push(chip(x, y, size, angle + 2 * progress, i))
  }
  return parts
}

export function drawBone(g: Pen, bone: Bone) {
  if (bone.size < 0.1) return
  prepareSpurs()
  g.save()
  g.translate(bone.x, bone.y)
  g.rotate(bone.angle)
  g.scale(bone.width * bone.size, bone.size)
  if (atlas?.complete && atlas.naturalWidth) {
    const frame = bone.frame
    if (bone.chip) {
      g.drawImage(
        atlas,
        frame * shardSize,
        4 * tileHeight,
        shardSize,
        shardSize,
        -0.95,
        -0.95,
        1.9,
        1.9
      )
    } else {
      const x = (frame % 6) * tileWidth
      const y = Math.floor(frame / 6) * tileHeight
      g.drawImage(atlas, x, y, tileWidth, tileHeight, -tileWidth / 480, -1.1, tileWidth / 240, 2.2)
    }
  } else {
    // A gesture can begin before the first image decode completes.
    const outline = bone.chip
      ? 'M-.6 -.16L-.12 -.5L.59 -.34L.3 .45L-.41 .38Z'
      : 'M0 -1.03L.14 .45L.26 .32L.14 .91L-.16 .87L-.27 .16L-.12 .38Z'
    path(g, outline, '#f0e6cb', '#705f49', 0.017)
    if (!bone.chip) path(g, 'M0 -.99L.14 .45L.08 .87L0 .76Z', '#ae9773')
  }
  g.restore()
}

export function barbs(g: Pen, parts: Bone[], fade = 1) {
  if (fade <= 0) return
  g.save()
  g.globalAlpha *= fade
  for (const { x, y, angle, size, width, chip } of parts) {
    if (chip) continue
    shadow(
      g,
      x - Math.sin(angle) * size * 0.48 + 2,
      y + Math.cos(angle) * size * 0.48 + 3,
      angle,
      size * 0.34 * width,
      size * 0.84,
      '#16272189'
    )
  }
  for (const part of parts) drawBone(g, part)
  g.restore()
}

export function tip(
  g: Pen,
  x: number,
  y: number,
  endX: number,
  endY: number,
  width: number,
  index: number
) {
  drawBone(g, spike(x, y, endX, endY, index % 2 ? 0.89 : 0.18, -0.11, width))
}

export function fragment(
  g: Pen,
  x: number,
  y: number,
  width: number,
  angle: number,
  index: number
) {
  drawBone(g, chip(x, y, width * 0.75, angle, index))
}

// Six spear angles sit beside a 3×3 grid of articulated vertebrae.
export function vertebra(g: Pen, radius: number, turn: number) {
  prepareJoints()
  if (!joints?.naturalWidth) {
    drawBone(g, chip(0, 0, radius, turn, 0))
    return
  }
  const f = Math.round(Math.max(0, Math.min(1, turn)) * 8)
  const s = radius / 110
  g.drawImage(
    joints,
    1092 + (f % 3) * 236,
    Math.floor(f / 3) * 194,
    236,
    194,
    -118 * s,
    -97 * s,
    236 * s,
    194 * s
  )
}

export function dart(g: Pen, x: number, length: number, frame: number, spread: number) {
  prepareJoints()
  if (!joints?.naturalWidth) {
    tip(g, x - length / 2, 0, x + length / 2, 0, 1, 0)
    return
  }
  const w = ((182 * length) / 522) * 1.085 * spread
  const h = (580 * length) / 522
  g.save()
  g.translate(x, 0)
  g.rotate(Math.PI / 2)
  g.drawImage(joints, 182 * frame, 0, 182, 580, -w / 2, -h / 2, w, h)
  g.restore()
}

// Each variant has six rotations. Keep the tip 15 pixels below the tile edge when revealing its shaft.
export function shaft(g: Pen, variant: number, length: number, height: number, breadth: number) {
  prepareGrove()
  if (!grove?.naturalWidth) {
    tip(g, 0, length - height, 0, -height, breadth, variant)
    return
  }
  const row = variant % 3
  const column = (variant * 7 + 2 * row + 3) % 6
  const s = length / 676
  g.drawImage(
    grove,
    column * 206,
    row * 716,
    206,
    716,
    -103 * s * breadth,
    -height - 15 * s,
    206 * s * breadth,
    716 * s
  )
}
