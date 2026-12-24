import { drawStorm, isStorm } from '../themeMotion/storm'
import type { Scene } from '../themeExperience/registry'
import { positionCanvas, responseCanvas, type Point } from './canvas'
import { boneResponse, type BoneEffect } from './kimimaro'
import { coverTechnique, isTechnique, techniqueResponse, type Technique } from './jujutsu'
import { twinLions } from './hinata'
import { paintFujihana, type FujihanaEffect } from './fujihana'
import { arcFor, type Reaction } from './arcs'
import type { AnimeTheme } from '@shared/themeExperience'
import type { Gesture } from './anime/actions'
import { animeResponse } from './anime/response'

type Pen = CanvasRenderingContext2D
type ResponseKind = Gesture | Reaction | 'twin-lions' | BoneEffect | Technique | FujihanaEffect
const turn = Math.PI * 2

function durationMs(kind: ResponseKind, full: boolean, storm: boolean, fujihana: boolean) {
  if (kind === 'hover' || kind === 'type') return 450
  if (kind === 'cut') return 660
  if (kind === 'scene') {
    if (fujihana) return 3000
    return storm ? 2600 : 1550
  }
  return full ? 1080 : 730
}

function ring(c: Pen, radius: number, ratio = 1) {
  c.beginPath()
  c.ellipse(0, 0, radius, radius * ratio, 0, 0, turn)
  c.stroke()
}

function glow(c: Pen, color: string, radius: number) {
  const gradient = c.createRadialGradient(0, 0, 0, 0, 0, radius)
  gradient.addColorStop(0, color)
  gradient.addColorStop(1, color + '00')
  c.fillStyle = gradient
  c.fillRect(-radius, -radius, radius * 2, radius * 2)
}

function star(c: Pen, size: number) {
  c.beginPath()
  for (let i = 0; i < 8; i++) {
    const angle = turn * i / 8
    const r = i % 2 ? size * 0.24 : size
    c.lineTo(Math.cos(angle) * r, Math.sin(angle) * r)
  }
  c.closePath()
  c.fill()
}

function fragment(c: Pen, kind: string, t: number, index: number) {
  if (kind === 'feather' || kind === 'leaf' || kind === 'petal' || kind === 'butterfly') {
    const w = kind === 'feather' ? 12 : 7
    c.rotate(index + 2.6 * t)
    c.scale(1, 0.35 + Math.abs(Math.sin(index + t * 6)) * 0.65)
    c.beginPath()
    c.moveTo(-w, 0)
    c.bezierCurveTo(-2, -6, w + 3, -6, w, 0)
    c.bezierCurveTo(w + 2, 5, -2, 6, -w, 0)
    c.fill()
    if (kind !== 'petal') {
      c.strokeStyle = '#ffffff99'
      c.beginPath()
      c.moveTo(-w - 1, 0)
      c.lineTo(w * 0.8, -1)
      c.stroke()
    }
  } else if (kind === 'pixels') {
    c.fillRect(-3, -3, 6, 6)
  } else if (kind === 'gold') {
    c.rotate(index + 8 * t)
    c.fillRect(-2, -4, 4, 8)
  } else if (kind === 'ink' || kind === 'ripple') {
    c.beginPath()
    c.arc(0, 0, 1.3 + index % 3, 0, turn)
    c.fill()
  } else star(c, 3 + index % 5)
}

function burst(c: Pen, scene: Scene, t: number, count: number, reach: number) {
  const { effect, primary, secondary } = scene
  const ease = 1 - (1 - t) ** 3
  c.strokeStyle = primary
  if (effect === 'lights') {
    for (const side of [-1, 1]) {
      c.save()
      c.translate(side * reach * (1 - ease), -5 * Math.sin(t * turn))
      glow(c, side === -1 ? primary : secondary, 12 + t * 8)
      c.restore()
    }
  }
  if (effect === 'ink') {
    c.globalAlpha *= 0.42
    glow(c, primary, 6 + reach * ease)
  }
  if (effect === 'ripple' || effect === 'seal' || effect === 'moon' || effect === 'orbit') {
    c.rotate(effect === 'orbit' ? -0.45 : 0)
    const ratio = effect === 'orbit' || effect === 'ripple' ? 0.42 : 1
    ring(c, reach * ease, ratio)
    ring(c, reach * ease * 0.64, ratio)
    if (effect === 'ripple') return
  }
  if (effect === 'plane') {
    c.translate(reach * t, -reach * 0.6 * Math.sin(2 * t))
    c.rotate(-0.62 + 0.62 * t)
    c.fillStyle = primary
    c.fill(new Path2D('M-12 -8 L15 0 L-12 8 L-7 0 Z'))
    c.fillStyle = secondary
    c.fill(new Path2D('M-12 -8 L15 0 L-7 0 Z'))
    return
  }
  for (let i = 0; i < count; i++) {
    const orbit = ['galaxy', 'seal', 'orbit', 'lights'].includes(effect)
    const angle = i * 2.4 + (orbit ? t * 4 : 0)
    const r = reach * (0.43 + (i * 17 % 11) / 18) * ease
    c.save()
    c.translate(Math.cos(angle) * r, Math.sin(angle) * r * (orbit ? 0.55 : 1) + (orbit ? 0 : 16 * t * t))
    c.fillStyle = i % 2 ? primary : secondary
    fragment(c, effect, t, i)
    c.restore()
  }
}

function cover(c: Pen, scene: Scene, t: number, width: number, height: number, step: number, side: number, origin: Point) {
  const { primary, secondary, effect } = scene
  const r = Math.min(width * 0.22, height * 0.4)
  if (effect === 'wake') {
    c.translate(origin.x, origin.y)
    c.lineWidth = 2
    for (let i = 0; i < 3; i++) {
      const progress = t - i * 0.13
      if (progress <= 0) continue
      c.strokeStyle = i === 1 ? primary : secondary
      ring(c, r * progress, 0.36)
    }
    burst(c, scene, t, 12, r * 0.6)
  } else if (effect === 'pixels') {
    c.translate(origin.x, origin.y - t * r * 0.7)
    burst(c, scene, t, 17, r)
    c.scale(0.25 + Math.abs(Math.cos(t * 19)), 1)
    c.fillStyle = secondary
    c.strokeStyle = '#ffffff'
    const wings = new Path2D('M0 0Q-20 -25 -17 -9Q-16 -1 -7 0Q-13 5 -8 10Q-4 12 0 4Q4 12 8 10Q13 5 7 0Q16 -1 17 -9Q20 -25 0 0Z')
    c.fill(wings)
    c.stroke(wings)
  } else if (effect === 'ripple') {
    const jumps = step + 1
    const phase = Math.min(1, t * 1.25) * jumps
    const distance = width * 0.72 / 3
    c.translate(width * 0.14, height * 0.78)
    for (let i = 1; i <= phase; i++) {
      c.save()
      c.translate(i * distance, 0)
      c.strokeStyle = primary
      ring(c, (phase - i) * 14 + t * 18, 0.24)
      c.restore()
    }
    if (phase < jumps) {
      c.translate(distance * phase, -r * Math.abs(Math.sin(phase * Math.PI)) * (1 - phase * 0.15))
      c.fillStyle = '#785538'
      c.beginPath()
      c.ellipse(0, 0, 5, 3, t * turn, 0, turn)
      c.fill()
    }
  } else if (effect === 'lights') {
    if (step === 2) {
      c.save()
      const arc = Math.min(1, t * 1.5)
      c.translate(width * (0.86 - arc * 0.36), height * 0.64 - r * Math.abs(Math.sin(arc * Math.PI * 2)))
      glow(c, '#ffde8c', 15)
      c.fillStyle = '#fff5da'
      c.beginPath()
      c.ellipse(0, 0, 5, 3, turn * t, 0, turn)
      c.fill()
      c.restore()
    }
    for (const bank of [-1, 1]) {
      if (!step && bank !== side) continue
      c.save()
      const x = (step ? 1 - Math.min(1, t * 1.5) : 1 - t * 0.25) * bank
      c.translate(width * (0.5 + x * 0.39), height * 0.64 - Math.sin(t * 4) * r * 0.3)
      glow(c, bank === -1 ? primary : secondary, r)
      c.fillStyle = '#fff5da'
      star(c, r * 0.35)
      c.restore()
    }
    if (step && t > 0.66) {
      c.translate(width / 2, height * 0.65)
      c.strokeStyle = '#fff9df'
      ring(c, (t - 0.66) * width * 0.7, 0.15)
    }
  } else if (effect === 'plane') {
    c.translate(width * 0.08, height * 0.76)
    c.strokeStyle = primary
    c.setLineDash([4, 5])
    c.beginPath()
    for (let i = 0; i < t; i += 0.01) c.lineTo(width * 0.84 * i, -height * 0.48 * Math.sin(i * 2))
    c.stroke()
    c.translate(width * 0.84 * t, -height * 0.48 * Math.sin(t * 2))
    c.rotate(Math.atan2(-height * 0.96 * Math.cos(t * 2), width * 0.84))
    c.scale(1.45, 1.45)
    burst(c, scene, 0, 1, 0)
  } else if (effect === 'feather') {
    for (let i = 0; i < 8; i++) {
      c.save()
      const flight = Math.sin(t * Math.PI)
      c.translate(width * (0.81 - flight * (0.12 + i * 0.08)), height * (0.53 + 0.37 * Math.sin(i * 5) * flight))
      c.scale(1 + i * 0.07, Math.cos(t * 25 + i))
      c.fillStyle = '#201528'
      c.fill(new Path2D('M0 0 Q-6 -10 -17 -6 Q-6 -4 0 5 Q5 -4 17 -7 Q6 -11 0 0'))
      c.restore()
    }
  } else if (effect === 'stars') {
    c.translate(width * 0.49, height * 0.51)
    c.strokeStyle = primary
    c.fillStyle = secondary
    c.beginPath()
    for (let i = 0; i <= t * 14; i++) {
      const x = width * 0.036 * i
      const y = r * 0.74 * Math.sin(i * 4)
      c.lineTo(x, y)
      c.stroke()
      c.save()
      c.translate(x, y)
      star(c, 7)
      c.restore()
      c.beginPath()
      c.moveTo(x, y)
    }
  } else {
    c.translate(width * (effect === 'ink' ? 0.77 : 0.8), height * (effect === 'ink' ? 0.29 : 0.46))
    if (effect === 'ink' || effect === 'moon') {
      c.globalAlpha *= 0.56
      glow(c, '#ffda79', r * (0.9 + Math.sin(Math.PI * t)))
    } else burst(c, scene, t, 24, r * 1.35)
  }
}

export function painter(host: HTMLElement, scene: Scene, full: boolean, anime?: AnimeTheme) {
  const active = new Map<HTMLCanvasElement, number>()
  function clear(canvas: HTMLCanvasElement) {
    cancelAnimationFrame(active.get(canvas) ?? 0)
    active.delete(canvas)
    canvas.remove()
  }
  function draw(point: Point & { angle?: number }, kind: ResponseKind, rect?: DOMRect, step = 0, side = 1, artwork = scene) {
    if (kind === 'forest') {
      for (const canvas of active.keys()) {
        if (canvas.dataset.response === 'spikes') clear(canvas)
      }
    }
    if (active.size >= 6) {
      const canvases = Array.from(active.keys())
      const transient = canvases.find(canvas => canvas.dataset.response === 'hover' || canvas.dataset.response === 'type')
      clear(transient ?? canvases[0])
    }
    const bounds = host.getBoundingClientRect()
    let response: {
      rect: DOMRect
      duration: number
      paint(pen: Pen, progress: number): void
    } | undefined
    if (kind === 'twin-lions') {
      response = twinLions(point, bounds, full, artwork.primary, rect)
    } else if (kind === 'spikes' || kind === 'forest' || kind === 'seal') {
      response = boneResponse(kind, point, bounds, full)
    } else if (kind === 'scene') {
      if (scene.effect === 'void') response = techniqueResponse(coverTechnique(artwork.effect), point, full, rect)
    } else if (anime && (kind === 'click' || kind === 'double' || kind === 'context' || kind === 'hover' || kind === 'save')) {
      response = animeResponse(anime, kind, point, bounds, full, rect)
    } else if (scene.effect === 'void' && isTechnique(kind)) {
      response = techniqueResponse(kind, point, full)
    }
    const area = response?.rect ?? rect
    const size = kind === 'type' ? 72 : full ? 174 : 110
    const width = Math.min(area?.width ?? size, window.innerWidth)
    const height = Math.min(area?.height ?? size, window.innerHeight)
    if (width <= 0 || height <= 0) return
    const left = area?.left ?? point.x - width / 2
    const top = area?.top ?? point.y - height / 2
    const origin = { x: point.x - left, y: point.y - top }
    const c = responseCanvas(width, height, anime ? anime + '-' + kind : kind)
    if (!c) return
    const { canvas } = c
    const arc = arcFor(artwork.effect)
    if (arc) {
      canvas.dataset.arc = artwork.effect
      canvas.dataset.slot = String(artwork.slot ?? 1)
    }
    if (kind === 'scene' && scene.effect === 'void') canvas.dataset.technique = artwork.effect
    positionCanvas(c, bounds, left, top)
    const start = performance.now()
    const storm = kind === 'scene' && isStorm(artwork.effect) ? artwork.effect : undefined
    const fujihana = scene.effect === 'water' && kind !== 'save'
    const duration = response?.duration ?? (kind === 'scene' ? arc?.duration : undefined) ?? durationMs(kind, full, !!storm, fujihana)
    function frame(now: number) {
      const t = Math.max(0, (now - start) / duration)
      if (t >= 1 || !c) {
        clear(canvas)
        return
      }
      c.clearRect(0, 0, width, height)
      c.save()
      c.globalAlpha = Math.min(1, t * 14, (1 - t) * 3) * (kind === 'hover' && !anime ? 0.48 : full ? 1 : 0.81)
      if (response) {
        response.paint(c, t)
      } else if (arc && (kind === 'click' || kind === 'hover' || kind === 'reward' || kind === 'save' || kind === 'scene')) {
        arc.draw(c, { kind, t, full, origin, width, height, slot: artwork.slot ?? 1 })
      } else if (fujihana) {
        paintFujihana(c, artwork, kind, origin, width, height, full, t)
      } else if (storm) {
        drawStorm(c, storm, width, height, t * duration / 1000, full)
      } else if (kind === 'scene') cover(c, artwork, t, width, height, step, side, origin)
      else if (kind === 'save') {
        c.translate(width * t, height / 2)
        glow(c, scene.secondary, height / 2)
      } else {
        c.translate(width / 2, height / 2)
        if (kind === 'hover') {
          c.scale(0.45, 0.45)
          if (scene.effect === 'stars' || scene.effect === 'galaxy') {
            c.strokeStyle = scene.secondary
            c.beginPath()
            c.moveTo(-44, 21)
            c.lineTo(0, 0)
            c.lineTo(29, -26)
            c.stroke()
          }
        }
        burst(c, scene, t, kind === 'reward' ? 16 : full ? 10 : 5, size * 0.38)
      }
      c.restore()
      active.set(canvas, requestAnimationFrame(frame))
    }
    active.set(canvas, requestAnimationFrame(frame))
  }
  function respond(point: Point, kind: 'click' | 'hover' | FujihanaEffect, artwork: Scene, rect?: DOMRect) {
    draw(point, kind, rect, 0, 1, artwork)
  }
  return { draw, respond, reset() { for (const canvas of active.keys()) clear(canvas) } }
}
