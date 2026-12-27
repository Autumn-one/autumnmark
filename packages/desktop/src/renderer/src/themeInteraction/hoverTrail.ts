import type { Scene } from '../themeExperience/registry'
import { trail as soulTrail } from './teng/motion'
import { prepareTeng } from './teng/sprites'
import { arcFor } from './arcs'
import { beginTrailFrame, trailCanvas, type Point } from './canvas'
import { chapterScene, paintFujihana } from './fujihana'
import { techniqueResponse } from './jujutsu'
import { distance } from './pointerPath'
import { tempestTrail } from './tempest'
import { pathTrail } from './eren/gestures'
import { streak } from './mar/ink'
import { emberTrail } from './berserk/gestures'
import { rainbowTrail } from './monv'
import { featherTrail as goldenTrail } from './huang/gestures'
import { danxinTrail } from './danxin/gestures'
import { willowTrail } from './willow/gestures'
import { jadeTrail } from './shiYi'
import { ribbon } from './fireMulberry/paint'
import { ribbon as pupilTrail } from './doublePupils/ink'
import { featherTrail } from './twinShi/gestures'
import { sandTrail } from './sandBone/gestures'
import { nerveTrail } from './parasyte/gestures'
import { bladeTrail } from './shanks/effects'
import { scaleTrail } from './bijuu'
import { stream } from './moonLions/ink'
import { featherTrail as youjiTrail, trailTime } from './youji/feathers'
import { sixPathTrail } from './sixPaths'
import { dragonTrail } from './madara'
import { commandTrail } from './geass'
import { lightThread } from './heaven/movement'
import { fireTrail } from './marineford/gestures'
import { swordTrail } from './tianya/gestures'
import { current } from './shisui/ink'
import { crowTrail } from './itachi'
import { braid } from './dorothy/magic'
import { electricTrail } from './namek/gestures'
import { boneTrail } from './sevenGods'
import { gearTrail } from './gearFourth'
import { steamTrail } from './eightGates'

interface Mark {
  point: Point
  born: number
  artwork: Scene
}

export function hoverTrail(host: HTMLElement, scene: Scene, full: boolean) {
  const arc = arcFor(scene.effect)
  const teng = scene.effect === 'bloodMoon'
  const dust = scene.effect === 'void' ? techniqueResponse('dust', { x: 0, y: 0 }, full) : undefined
  const size = full ? 480 : 360
  const silk = scene.effect === 'heavenWheel'
  const nerve = scene.effect === 'symbiosis'
  const tempest = scene.effect === 'tempest'
  const paths = scene.effect === 'paths'
  const iron = scene.effect === 'berserk'
  const huang = scene.effect === 'huang'
  const pupils = scene.effect === 'doublePupils'
  const duel = huang || scene.effect === 'twinShi' || scene.effect === 'shiYi'
  const sand = scene.effect === 'sandBone'
  const gems = scene.effect === 'magicStones'
  const command = scene.effect === 'requiem'
  const fire = scene.effect === 'fireOath'
  const tianya = scene.effect === 'moonBlade'
  const namek = scene.effect === 'kiSurge'
  const gates = scene.effect === 'eightGates'
  const mulberry = scene.effect === 'fireMulberry'
  const jietian = scene.effect === 'jietian'
  const willow = scene.effect === 'willow'
  const wind = scene.effect === 'westWind'
  const madara = scene.effect === 'madara'
  const crow = scene.effect === 'crowMoon'
  const danxin = scene.effect === 'danxin'
  const seven = scene.effect === 'dragonSeal'
  const lions = scene.effect === 'moonLions'
  const gear = scene.effect === 'gearFourth'
  const bijuu = scene.effect === 'bijuu'
  const shisui = scene.effect === 'shisui'
  const shanks = scene.effect === 'shanks'
  const sixPaths = scene.effect === 'sixPaths'
  const youji = scene.effect === 'youji'
  const continuous = youji || sixPaths || gear || bijuu || shisui || shanks || lions || seven || danxin || wind || jietian || crow || pupils || madara || mulberry || willow || silk || nerve || paths || tempest || gems || command || iron || duel || sand || fire || tianya || namek || gates
  const limit = continuous ? 32 : teng ? 48 : full ? 8 : 6
  const duration = youji ? trailTime : sixPaths ? 655 : bijuu ? 670 : danxin || seven ? 430 : shisui || wind || lions ? 180 : jietian ? 440 : crow ? 420 : namek ? 270 : command || iron || duel || pupils || madara || mulberry ? 360 : tempest ? 465 : gems || teng ? 380 : continuous ? 218 : dust?.duration ?? 450
  const width = dust?.rect.width ?? (full ? 174 : 110)
  const origin = { x: width / 2, y: width / 2 }
  const marks: Mark[] = []
  let anchor: Point = origin
  let pending: { point: Point; target: Element } | undefined
  let pen: CanvasRenderingContext2D | undefined
  let frame = 0

  function reset() {
    cancelAnimationFrame(frame)
    frame = 0
    pending = undefined
    marks.length = 0
    pen?.canvas.remove()
    pen = undefined
  }

  function sample(point: Point, target: Element, now: number) {
    if (continuous || teng) {
      if (marks.length >= limit) marks.shift()
      marks.push({ point, born: now, artwork: scene })
      return
    }
    const last = marks.at(-1)
    const span = distance(point, anchor)
    // The tip follows every frame. Only the marks left behind are spaced out.
    if (last && span < 32 && (span < 6 || now - last.born < 60)) {
      last.point = point
      return
    }
    anchor = point
    const artwork = scene.effect === 'water' ? chapterScene(target, scene) : scene
    if (marks.length >= limit) marks.shift()
    marks.push({ point, born: now, artwork })
  }

  function render(now: number) {
    while (marks.length && now - marks[0].born >= duration) marks.shift()
    if (pending) {
      sample(pending.point, pending.target, now)
      pending = undefined
    }
    const tip = marks.at(-1)
    if (!tip || (scene.effect === 'frost' && host.closest('[data-haku-wind-only]'))) {
      reset()
      return
    }
    if (!pen) {
      pen = trailCanvas(size, dust ? 'dust' : 'hover')
      if (!pen) {
        reset()
        return
      }
      if (arc) {
        pen.canvas.dataset.arc = scene.effect
        pen.canvas.dataset.slot = String(scene.slot ?? 1)
      }
      if (youji || huang || madara) pen.canvas.style.mixBlendMode = 'screen'
      if (teng) {
        void prepareTeng()
        pen.canvas.style.mixBlendMode = 'lighten'
      }
    }
    beginTrailFrame(pen, host, tip.point, size)
    if (continuous || teng) {
      if (continuous) {
        pen.globalAlpha = Math.min(1, 1.1 * (1 - (now - tip.born) / duration)) * (full ? 0.85 : 0.65)
        const points = marks.map(mark => mark.point)
        if (shanks) bladeTrail(pen, points, Math.floor(now / 94), full ? 6.3 : 4)
        else if (bijuu) scaleTrail(pen, points, now / 1000)
        else if (lions) stream(pen, points, now / 1000)
        else if (seven) boneTrail(pen, points)
        else if (wind) braid(pen, points)
        else if (jietian) rainbowTrail(pen, points)
        else if (shisui) current(pen, points, now / 1000)
        else if (crow) crowTrail(pen, points, full)
        else if (gear) gearTrail(pen, points)
        else if (gates) steamTrail(pen, points, now)
        else if (namek) electricTrail(pen, points, now / 1000, true)
        else if (tianya) swordTrail(pen, points, now / 1000, full ? 1 : 0.72)
        else if (youji) youjiTrail(pen, marks, now, full)
        else if (sixPaths) sixPathTrail(pen, marks, now, full)
        else if (madara) dragonTrail(pen, marks, full, now)
        else if (fire) fireTrail(pen, points, now / 1000, full)
        else if (command) commandTrail(pen, points)
        else if (tempest) tempestTrail(pen, points, now / 1000)
        else if (paths) pathTrail(pen, points, now)
        else if (gems) streak(pen, points)
        else if (nerve) nerveTrail(pen, points)
        else if (iron) emberTrail(pen, points)
        else if (huang) goldenTrail(pen, points)
        else if (danxin) danxinTrail(pen, points)
        else if (willow) willowTrail(pen, points)
        else if (scene.effect === 'shiYi') jadeTrail(pen, points)
        else if (mulberry) ribbon(pen, points, now / 1000, false, full ? 1 : 0.72)
        else if (pupils) pupilTrail(pen, points)
        else if (duel) featherTrail(pen, points)
        else if (sand) sandTrail(pen, points)
        else lightThread(pen, points, full ? 0.84 : 0.65)
      } else {
        pen.globalAlpha = full ? 1 : 0.74
        soulTrail(pen, marks.map(({ point, born }) => ({ ...point, t: born / 1000 })), now / 1000)
      }
      pen.restore()
      frame = requestAnimationFrame(render)
      return
    }
    for (const { point, born, artwork } of marks) {
      const margin = size / 2 - distance(point, tip.point)
      if (margin <= 0) continue
      const t = 0.08 + 0.92 * (now - born) / duration
      pen.save()
      pen.translate(point.x - origin.x, point.y - origin.y)
      pen.globalAlpha = Math.min(1, (1 - t) * 3, margin / origin.x) * (dust ? (full ? 1 : 0.81) : 0.48)
      if (dust) dust.paint(pen, t)
      else if (scene.effect === 'water') paintFujihana(pen, artwork, 'hover', origin, width, width, full, t)
      else arc?.draw(pen, {
        kind: 'hover', t, full, origin, width, height: width, slot: artwork.slot ?? 1, step: 0, side: 1
      })
      pen.restore()
    }
    pen.restore()
    frame = requestAnimationFrame(render)
  }

  function follow(point: Point, target: Element) {
    pending = { point, target }
    if (!frame) frame = requestAnimationFrame(render)
  }

  return { follow, reset }
}
