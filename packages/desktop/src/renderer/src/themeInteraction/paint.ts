import { drawStorm, isStorm } from '../themeMotion/storm'
import type { Scene } from '../themeExperience/registry'
import { positionCanvas, responseCanvas, type Point } from './canvas'
import { boneResponse, type BoneEffect } from './kimimaro'
import { coverTechnique, isTechnique, techniqueResponse, type Technique } from './jujutsu'
import { twinLions } from './hinata'
import { paintFujihana, type FujihanaEffect } from './fujihana'
import { arcFor, type Reaction } from './arcs'
import { isAnimeTheme } from '@shared/themeExperience'
import type { Gesture } from './anime/actions'
import { animeResponse } from './anime/response'

type Pen = CanvasRenderingContext2D
type ResponseKind = Gesture | Reaction | 'twin-lions' | BoneEffect | Technique | FujihanaEffect

function durationMs(kind: ResponseKind, full: boolean, sceneDuration?: number) {
  if (kind === 'hover' || kind === 'type') return 450
  if (kind === 'cut') return 660
  if (kind === 'scene') return sceneDuration ?? 3000
  return full ? 1080 : 730
}

export function painter(host: HTMLElement, scene: Scene, full: boolean) {
  const arc = arcFor(scene.effect)
  const anime = isAnimeTheme(scene.effect) ? scene.effect : undefined
  const active = new Map<HTMLCanvasElement, number>()
  function clear(canvas: HTMLCanvasElement) {
    cancelAnimationFrame(active.get(canvas) ?? 0)
    active.delete(canvas)
    canvas.remove()
  }
  function draw(point: Point & { angle?: number }, kind: ResponseKind, rect?: DOMRect, step = 0, side = 1, artwork = scene) {
    if (scene.effect === 'frost' && host.closest('[data-haku-wind-only]')) return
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
      if (anime) response = animeResponse(anime, 'hover', point, bounds, full, rect)
      else if (scene.effect === 'void') response = techniqueResponse(coverTechnique(artwork.effect), point, full, rect)
    } else if (anime && (kind === 'click' || kind === 'double' || kind === 'context' || kind === 'hover' || kind === 'save' || kind === 'reward')) {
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
    if (arc) {
      canvas.dataset.arc = scene.effect
      canvas.dataset.slot = String(artwork.slot ?? 1)
    }
    if (kind === 'scene' && scene.effect === 'void') canvas.dataset.technique = artwork.effect
    positionCanvas(c, bounds, left, top)
    const start = performance.now()
    const storm = scene.effect === 'clash' && kind === 'scene' && isStorm(artwork.effect) ? artwork.effect : undefined
    const duration = response?.duration ?? durationMs(kind, full, arc?.duration)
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
      } else if (scene.effect === 'water') {
        paintFujihana(c, artwork, kind, origin, width, height, full, t)
      } else if (storm) {
        drawStorm(c, storm, width, height, t * duration / 1000, full)
      } else if (arc && (kind === 'click' || kind === 'hover' || kind === 'reward' || kind === 'save' || kind === 'scene')) {
        arc.draw(c, { kind, t, full, origin, width, height, slot: artwork.slot ?? 1, step, side })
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
