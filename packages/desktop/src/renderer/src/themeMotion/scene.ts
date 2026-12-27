import { featuredThemes } from 'common/theme'
import nightWatch from '../assets/themes/akatsuki-night.svg?raw'
import './akatsuki-night.css'
import './after-school.css'
import './xianni.css'
import './hinata.css'
import './moonLions.css'
import { valleyCover } from './valley'

type Layer = HTMLElement | SVGElement
const randomizer = (seed: number) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
const pct = (v: number) => v + '%'
const px = (v: number) => v + 'px'
const duration = (v: number) => v + 's'
const make = (host: HTMLElement, cls: string, style: Record<string, string | number> = {}, tag = 'span') => {
  const el = document.createElement(tag)
  el.className = cls
  Object.assign(el.style, style)
  host.append(el)
  return el
}
const shape = <K extends keyof SVGElementTagNameMap>(host: Layer, tag: K, attrs: Record<string, string | number>) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v))
  host.append(el)
  return el
}
export function createThemeScene(id: string, full: boolean, preview = false): HTMLElement {
  const scene = document.createElement('div')
  scene.className = 'theme-motion-scene'
  scene.setAttribute('aria-hidden', 'true')
  const title = make(scene, 'am-title-fx')
  const air = document.createElement('div')
  air.className = 'am-air'
  const index = featuredThemes.findIndex((theme) => theme.id === id)
  const rng = randomizer(32107 + index * 97)
  const random = (a: number, b: number) => a + (b - a) * rng()
  const side = (width = 10) => {
    const x = random(-width, width)
    return x < 0 ? x + 100 : x
  }
  function loop(
    el: Layer,
    animation: string,
    seconds: number,
    timing = 'ease-in-out',
    direction = 'normal',
    phase = rng()
  ) {
    el.style.animation = `am-${animation} ${seconds}s ${timing} ${-seconds * phase}s infinite ${direction}`
  }
  function point(host: HTMLElement, x: number, y: number, size: number, tint: string, kind = 'dot') {
    return make(host, 'am-' + kind, {
      left: pct(x),
      top: pct(y),
      height: px(size),
      width: px(size),
      color: tint,
      translate: '-50% -50%'
    })
  }
  function haze(
    host: HTMLElement,
    x: number,
    y: number,
    w: number,
    h: number,
    tint: string,
    type = 'halo',
    speed = 11
  ) {
    const el = make(host, 'am-haze', {
      left: pct(x - w / 2),
      top: pct(y - h / 2),
      width: pct(w),
      height: pct(h),
      background: 'radial-gradient(ellipse closest-side,' + tint + ',transparent)'
    })
    loop(el, type, speed, 'ease-in-out', 'alternate')
    return el
  }
  function sky(host: HTMLElement, n: number, colors: string[], twinkle = 6, right = 96) {
    for (let i = 0; i < n; i++) {
      const x = host === air ? side(14) : random(3, right)
      const y = random(1, 99)
      const glint = i % twinkle === 0
      const el = point(
        host,
        x,
        y,
        glint ? random(5, 12) : random(0.9, 2.6),
        colors[i % colors.length],
        glint ? 'glint' : 'dot'
      )
      if (i % 3 === 0 || glint) loop(el, 'glimmer', random(2.7, 6.8))
      else el.style.opacity = String(random(0.22, 0.75))
    }
  }
  function flecks(host: HTMLElement, n: number, colors: string[], kind = 'dot', sizes: [number, number] = [1.5, 4.5]) {
    for (let i = 0; i < n; i++) {
      const el = point(
        host,
        host === air ? side(14) : random(5, 95),
        random(2, 106),
        random(...sizes),
        colors[i % colors.length],
        kind
      )
      loop(el, 'mote', random(5, 13), 'ease-in-out')
    }
  }
  function shooting(host: HTMLElement, n: number, tint: string) {
    for (let i = 0; i < n; i++) {
      const el = make(host, 'am-meteor', {
        left: pct(host === title ? random(31, 95) : i % 2 ? random(4, 19) : random(85, 110)),
        top: pct(random(5, 86)),
        color: tint,
        width: px(random(45, 105))
      })
      loop(el, 'shoot', random(6, 10), 'linear', 'normal', (0.62 + i * 0.38) % 1)
    }
  }
  function arc(x: number, y: number, size: number, color: string, tilt: number, ratio = 0.52, ornament = false) {
    const stand = make(air, 'am-axis', {
      left: pct(x),
      top: pct(y),
      width: pct(size),
      aspectRatio: '1',
      translate: '-50% -50%',
      transform: 'rotate(' + tilt + 'deg) scaleY(' + ratio + ')',
      color
    })
    const inner = make(stand, 'am-spinner', { width: '100%', height: '100%', position: 'relative' })
    if (ornament) {
      make(inner, 'am-dial-track', { position: 'absolute', inset: '2%' })
      make(inner, 'am-spinner', {
        position: 'absolute',
        inset: '12%',
        borderStyle: 'dashed',
        animationDirection: 'reverse'
      })
    }
    for (let i = 0; i < (ornament ? 9 : 3); i++) {
      const angle = i * 2.4 + 1
      const d = point(inner, 50 + 50 * Math.sin(angle), 50 + 50 * Math.cos(angle), i % 3 === 0 ? 7 : 3, 'currentColor')
      Object.assign(d.style, { position: 'absolute', transform: 'scaleY(' + 1 / ratio + ')' })
    }
    return stand
  }
  function satellite(x: number, y: number, radius: string, tilt: number, speed: number, tint: string, unit: number) {
    const frame = make(title, 'am-satellite-track', {
      top: pct(y),
      left: pct(x),
      transform: 'rotate(' + tilt + 'deg) scaleY(.32)',
      zIndex: '4'
    })
    const dot = make(frame, 'am-dot', {
      position: 'absolute',
      width: px(unit),
      height: px(unit * 3.125),
      translate: '-50% -50%',
      background: tint,
      boxShadow: '0 0 8px ' + tint,
      color: tint
    })
    dot.style.setProperty('--am-reach', radius)
    loop(dot, 'satellite', speed, 'linear')
  }
  function falls(
    host: HTMLElement,
    n: number,
    kind: 'feather' | 'petal' | 'leaf' | 'spore',
    a: string,
    b: string,
    range: [number, number],
    speed: number,
    up = false
  ) {
    for (let i = 0; i < n; i++) {
      const sz = random(range[0], range[1])
      const x = host === title ? side(29) : side()
      const wrap = make(host, 'am-fall', {
        left: pct(x),
        width: px(sz),
        height: px(sz * (kind === 'feather' ? 1.95 : 1.34)),
        rotate: random(-65, 65) + 'deg'
      })
      const seconds = random(speed * 0.74, speed * 1.26)
      wrap.style.setProperty('--strength', String(random(0.38, 0.84)))
      wrap.style.setProperty('--petal-a', a)
      wrap.style.setProperty('--petal-b', b)
      wrap.style.setProperty('--travel', px(random(9, host === air ? 44 : 20)))
      wrap.style.setProperty('--dur', duration(seconds))
      wrap.style.setProperty('--flip', duration(random(4.8, 9.3)))
      wrap.style.animationDelay = duration((-seconds * (i + rng())) / n)
      if (up) wrap.style.animationDirection = 'reverse'
      const el = make(wrap, 'am-' + kind, {}, 'i')
      el.style.animationDelay = duration(-random(1, 6))
    }
  }
  function blooms(x: number, y: number, count: number, color: string, dark: string) {
    for (let i = 0; i < count; i++) {
      const s = random(10, 25)
      const el = make(air, 'am-flower', {
        left: pct(x + random(-6, 6)),
        top: pct(y + random(-7, 7)),
        rotate: random(-45, 45) + 'deg',
        width: px(s),
        height: px(s)
      })
      el.style.setProperty('--petal-a', color)
      el.style.setProperty('--petal-b', dark)
      for (let j = 0; j < 5; j++) make(el, '', { rotate: j * 72 + 'deg' }, 'i')
      loop(el, 'bloom', random(3, 6), 'ease-in-out', 'alternate')
    }
  }
  function landscape(fills: string[]) {
    for (let j = 0; j < 3; j++) {
      const layer = shape(air, 'svg', { viewBox: '0 0 1000 190', preserveAspectRatio: 'none', class: 'am-sky-line' })
      Object.assign(layer.style, { width: '115%', height: '40%', left: '-7.5%', bottom: '-2%', overflow: 'visible' })
      let d = 'M0 204'
      for (let i = 0; i <= 1000; i += 10) {
        const height =
          34 +
          Math.sin(i / 48 + j * 5) * 14 +
          Math.cos(i / 90) * 12 +
          random(-6, 6) +
          (1 - Math.pow(Math.abs(i - 500) / 500, 2)) * 82 +
          j * 31
        d += ' L' + i + ' ' + height.toFixed(1)
      }
      shape(layer, 'path', { d: d + ' L1000 204 Z', fill: fills[j] })
      loop(layer, 'slide', 14 + j * 4, 'ease-in-out', j % 2 ? 'alternate-reverse' : 'alternate')
    }
  }
  function lines(tint: string, flip = false) {
    const host = shape(air, 'svg', { viewBox: '0 0 110 320', fill: 'none', stroke: tint, 'stroke-width': '.85' })
    Object.assign(host.style, {
      width: '13%',
      height: '72%',
      left: flip ? 'auto' : '0',
      right: flip ? '0' : 'auto',
      top: flip ? '22%' : '0',
      transform: flip ? 'rotate(180deg)' : 'none'
    })
    const points = [
      [6, 33],
      [38, 51],
      [68, 43],
      [88, 78],
      [62, 116],
      [26, 131],
      [50, 155],
      [62, 116],
      [97, 189],
      [45, 227],
      [66, 261]
    ]
    const path = shape(host, 'polyline', { points: points.map((p) => p.join(',')).join(' '), opacity: '.42' })
    const trace = path.cloneNode() as SVGPolylineElement
    host.append(trace)
    trace.setAttribute('stroke-dasharray', '18 92')
    loop(trace, 'dash', 6, 'linear')
    for (const [x, y] of points) {
      const star = shape(host, 'circle', { cx: x, cy: y, r: random(1.1, 2.5), fill: tint, stroke: 'none' })
      star.style.transformOrigin = x + 'px ' + y + 'px'
      loop(star, 'glimmer', random(3.8, 7))
    }
  }
  function plane(reverse: boolean) {
    const route = make(air, 'am-route', {
      left: reverse ? 'auto' : '0',
      right: reverse ? '0' : 'auto',
      top: '0',
      height: '100%',
      width: '13%',
      maxWidth: '112px',
      overflow: 'hidden',
      transform: reverse ? 'rotate(180deg)' : 'none',
      maskImage: 'linear-gradient(transparent,#000 18%,#000 88%,transparent)'
    })
    const svg = shape(route, 'svg', {
      viewBox: '0 0 110 490',
      width: '100%',
      height: '100%',
      preserveAspectRatio: 'none'
    })
    const path = shape(svg, 'path', {
      d: 'M 8 471 Q 120 385 66 292 C 16 215 8 340 66 292 Q 113 231 1 99',
      fill: 'none',
      stroke: '#557cba77',
      'stroke-dasharray': '5 5',
      'stroke-width': '1.2'
    })
    loop(path, 'dash', 7, 'linear')
    const paper = shape(svg, 'path', { d: 'M-11 -10L16 0L-11 10L-5 0Z', fill: '#5389ce' })
    const flap = shape(svg, 'path', { d: 'M-11 -10L16 0L-5 0Z', fill: '#b2d7f2' })
    for (const p of [paper, flap]) {
      p.style.offsetPath = "path('M 8 471 Q 120 385 66 292 C 16 215 8 340 66 292 Q 113 231 1 99')"
      p.style.offsetAnchor = '0px 0px'
      loop(p, 'path', 13, 'linear', 'normal', reverse ? 0.66 : 0.25)
    }
  }
  function butterflies(host: HTMLElement) {
    for (const i of [0, 1]) {
      const fly = make(host, 'am-butterfly', {
        left: pct(host === title ? 48 + i * 18 : 6 + i * 86),
        top: pct(i ? 69 : 35),
        width: px(i ? 24 : 19),
        height: px(i ? 22 : 17),
        opacity: host === title ? '1' : '.78'
      })
      make(fly, 'am-wing')
      make(fly, 'am-wing')
      loop(fly, host === title ? 'meadow' : 'flight', 10 + i * 2, 'ease-in-out', 'normal', 0.27 + i * 0.36)
    }
  }
  function rain(host: HTMLElement, count: number) {
    for (let i = 0; i < count; i++) {
      const x = host === air ? side(9) : random(0, 105)
      const drop = make(host, 'am-bell-rain', { left: pct(x), height: px(random(10, 25)) })
      loop(drop, 'bell-rain', random(1.4, 2.8), 'linear')
    }
  }
  function reflections(coast: boolean) {
    for (let i = 0; i < (full ? 44 : 24); i++) {
      const x = coast ? random(1, 43) : random(40, 99)
      const y = coast ? random(66, 92 - x * 0.42) : random(x < 58 || x > 94 ? 70 : 95, 99)
      const glint = point(title, x, y, i % 5 ? random(2, 5) : random(9, 19), '#fffde1', i % 5 ? 'dot' : 'glint')
      loop(glint, 'reflection', random(1.6, 4.4))
    }
  }
  const champagne = ['#f8bd69', '#ffefcf', '#72daca']
  const crystal = ['#c8eaff', '#b098fc', '#fff1dd', '#82e1ff']
  switch (id) {
    case 'jujutsu':
      sky(title, full ? 32 : 15, ['#89d2ff', '#608dff', '#effaff'], 8, 43)
      break
    case 'shisui':
      flecks(title, full ? 16 : 7, ['#bafce3', '#86c9c8'], 'glint', [1.4, 3])
      break
    case 'shanks':
      flecks(title, full ? 24 : 9, ['#ff4024', '#ffc272'], 'ember', [1.2, 2.6])
      for (let i = 0; i < (full ? 16 : 6); i++) {
        const glint = point(title, random(6, 43), random(84, 95), random(2, 6), '#ffce8c', 'glint')
        loop(glint, 'reflection', random(1.9, 4.2))
      }
      break
    case 'bijuu':
      flecks(title, full ? 33 : 14, ['#ff742c', '#ffc97c'], 'ember', [1.4, 3])
      break
    case 'gear-fourth':
      flecks(title, full ? 23 : 9, ['#ff5125', '#ffb855', '#fff6df'], 'ember', [1, 3])
      break
    case 'moon-lions':
      haze(title, 44, 64, 28, 60, '#48c8ff63', 'halo', 2.4)
      haze(title, 91, 72, 21, 58, '#7defff66', 'halo', 3.2)
      flecks(title, full ? 24 : 10, ['#b7ecff', '#bdb1ff'], 'glint', [1.5, 4])
      break
    case 'madara':
      flecks(title, full ? 16 : 8, ['#ff4524', '#ffb061'], 'ember', [1, 2.2])
      break
    case 'tempest':
    case 'eren':
    case 'dorothy':
    case 'mar-heaven':
    case 'code-geass':
    case 'berserk':
    case 'huang-tiandi':
    case 'willow-god':
    case 'shi-yi':
    case 'huo-linger':
    case 'double-pupils':
    case 'twin-shi':
    case 'sand-bone':
    case 'parasyte':
    case 'bleach':
    case 'inuyasha':
    case 'attack-on-titan':
    case 'hinata':
    case 'haku':
    case 'monv':
    case 'namek-awakening':
    case 'fujihana':
      title.classList.add('am-cover-layer')
      break
    case 'eight-gates':
      flecks(title, full ? 20 : 8, ['#ff491b', '#ffa968', '#ff7321'], 'ember', [1.2, 3.2])
      break
    case 'marineford-embers':
      haze(title, 92, 45, 22, 72, '#ff923871', 'glimmer', 3)
      flecks(title, full ? 22 : 9, ['#ffda76', '#fa6732', '#fff9df'], 'dot', [1, 3])
      break
    case 'seven-gods':
      haze(title, 64, 4, 47, 40, '#ffcf7966', 'breathe', 5)
      sky(title, full ? 27 : 12, ['#ffde8c', '#ffe8c6', '#e69b23'], 5, 77)
      break
    case 'six-paths':
      rain(title, full ? 64 : 26)
      for (let i = 0; i < (full ? 20 : 8); i++) {
        const drop = make(title, 'am-rain-ripple', {
          top: pct(random(78, 92)), left: pct(random(55, 85)), width: pct(random(1.8, 4.4))
        })
        loop(drop, 'rain-ripple', random(1.2, 2.7))
      }
      break
    case 'youji':
      flecks(title, full ? 31 : 12, ['#ff462d', '#ffd2b1', '#eadcff'], 'ember', [1.2, 3])
      break
    case 'rain-bells':
      rain(title, full ? 24 : 12)
      break
    case 'kikyo-starlight':
      sky(title, full ? 38 : 19, ['#cecbff', '#defefa', '#fcdfae'])
      flecks(title, full ? 16 : 7, ['#9be8df', '#ffcbe1'], 'dot', [1.4, 3.5])
      break
    case 'tianya-dance':
      haze(title, 87, 27, 23, 58, '#c7efffb8', 'glimmer', 5)
      falls(title, full ? 10 : 5, 'petal', '#ffdcec', '#ec8eb5', [5, 10], 11)
      break
    case 'kimimaro': {
      const lake = make(title, 'am-lake')
      for (let i = 0; i < 3; i++) {
        const ring = make(lake, 'am-water-ring', { left: pct(8 + i * 12), top: pct(72 + (i % 2) * 15) })
        loop(ring, 'ripple', 3.8, 'ease-out', 'normal', i / 3)
      }
      break
    }
    case 'xianni-danxin':
      haze(title, 14, 82, 46, 24, '#63eeda38', 'mist', 9)
      sky(title, full ? 30 : 12, ['#ffcc74', '#9de7da', '#fff3ce'], 3, 36)
      break
    case 'xianni-teng': {
      haze(title, 16, 96, 43, 82, '#ef351958', 'breathe', 6)
      for (let i = 0; i < (full ? 44 : 20); i++) {
        const ember = point(title, random(0, 38), random(8, 108), random(1, 3), i % 3 ? '#ff823c' : '#ffe498', 'ember')
        loop(ember, 'mote', random(3, 7))
      }
      if (full) {
        const stroke = shape(title, 'svg', { viewBox: '0 0 340 32', class: 'am-red-arc' })
        const arc = shape(stroke, 'path', {
          d: 'M0 25L34 20 45 24 73 16 80 20 125 12 143 15 171 9 180 14 204 13 218 16 258 8 271 12 295 5 300 9 340 2M143 15l9 5 12-1 11 7M258 8l12-6',
          pathLength: 1
        })
        loop(arc, 'red-arc', 5.7, 'linear', 'normal', 0)
      }
      break
    }
    case 'xianni-heaven': {
      haze(title, 15, 12, 32, 75, '#ffdc6788', 'glimmer', 5)
      for (let i = 0; i < (full ? 26 : 12); i++) {
        const spark = point(title, random(0, 36), random(4, 96), random(3, 10), i % 2 ? '#fffbce' : '#e69b23', 'glint')
        loop(spark, 'mote', random(5, 10))
      }
      if (full) {
        loop(make(title, 'am-golden-wheel'), 'spin', 54, 'linear')
      }
      break
    }
    case 'xianni-moon':
      sky(title, full ? 42 : 20, crystal, 6, 37)
      if (full) {
        for (const phase of [0.65, 0.14]) {
          const star = make(title, 'am-meteor', { left: '24%', top: pct(phase * 32), width: '14%', color: '#baecff' })
          loop(star, 'shoot', 7.6, 'linear', 'normal', phase)
        }
      }
      break
    case 'shonan-summer': {
      for (const x of [49.47, 55.68]) {
        const lamp = make(title, 'am-crossing', { left: pct(x), top: '39.2%' })
        loop(lamp, 'shonan-lamp', 1.48, 'ease-in-out', 'normal', x < 50 ? 0 : 0.5)
      }
      haze(title, 70.2, 64.4, 7, 21, '#ffda82bf', 'glimmer', 4)
      reflections(true)
      falls(title, full ? 9 : 4, 'leaf', '#bee464', '#57912f', [5, 12], 8)
      break
    }
    case 'august-story':
      butterflies(title)
      for (let i = 0; i < (full ? 42 : 22); i++) {
        const pixel = point(title, random(69, 100), random(7, 52), random(2, 8), i % 4 ? '#75faff' : '#fffcd8', 'pixel')
        loop(pixel, 'digitize', random(3, 6), 'linear')
      }
      break
    case 'merry-voyage': {
      reflections(false)
      haze(title, 55.1, 56.6, 13, 39, '#ffdf86d4', 'glimmer', 3.9)
      haze(title, 93.5, 68.3, 4, 12, '#ffc04e', 'glimmer', 2.2)
      // Half-size artwork coordinates keep the beacon on the painted route at every zoom level.
      const map = shape(title, 'svg', { viewBox: '0 0 1086 362', width: '100%', height: '100%', preserveAspectRatio: 'none' })
      const beacon = shape(map, 'circle', { class: 'am-beacon', r: 5, fill: '#bd4221', stroke: '#fffbc9', 'stroke-width': 2 })
      beacon.style.offsetPath = "path('M0 319C60 312 62 377 146 344S244 384 285 325C322 289 324 368 383 344S455 389 519 334')"
      loop(beacon, 'sailing', 8.6, 'linear')
      for (let i = 0; i < 3; i++) {
        const bird = make(title, 'am-gull', { top: pct(22 + 7 * i), left: '48%' })
        make(bird, 'am-pinon')
        make(bird, 'am-pinon')
        loop(bird, 'soar', 11 + 2 * i, 'linear', 'normal', 0.1 + i * 0.26)
      }
      for (let i = 0; i < 18; i++) {
        const spray = point(title, random(58, 64), random(85, 91), random(1, 4), '#fffced')
        loop(spray, 'spray', random(1.1, 2.4))
      }
      break
    }
    case 'valley-scar': {
      const canvas = make(title, 'am-storm', { inset: 0, width: '100%', height: '100%' }, 'canvas')
      loop(canvas, 'gleam', 5.6)
      break
    }
    case 'valley-rift':
      title.append(valleyCover(false))
      falls(title, 9, 'leaf', '#f08729', '#b12d13', [5, 12], 7)
      haze(title, 51, 85, 45, 17, '#fff7db9e', 'mist', 6)
      break
    case 'valley-reunion':
      title.append(valleyCover(true))
      haze(title, 50, 86, 54, 16, '#91bcff55', 'mist', 4)
      haze(title, 92, 86, 21, 49, '#a277ff77', 'breathe', 3)
      haze(title, 6, 89, 22, 53, '#81f3ff99', 'breathe', 4)
      break
    case 'zodiac-cosmos': {
      sky(title, 21, champagne)
      haze(title, 85, 55, 44, 122, '#e7ad432e')
      break
    }
    case 'sakura-breeze': {
      falls(title, 7, 'petal', '#ffb5d4', '#db678c', [5, 11], 7.5)
      break
    }
    case 'spiral-galaxy': {
      sky(title, 25, crystal, 7)
      shooting(title, 2, '#e1bdff')
      break
    }
    case 'pine-ink': {
      haze(title, 77, 29, 22, 80, '#ffdd804d')
      for (let i = 0; i < 4; i++) haze(title, 55 + i * 13, 56 + i * 6, 62, 16, '#fffadd54', 'mist', random(5, 10))
      break
    }
    case 'night-orbit': {
      satellite(79, 50, 'calc(1.24 * clamp(54px,14.2cqi,100px))', -19, 10, '#97ffff', 4.8)
      sky(title, 18, crystal)
      break
    }
    case 'airmail': {
      for (let i = 0; i < 6; i++)
        haze(title, random(10, 85), random(15, 85), random(18, 32), 17, '#ffffffce', 'mist', random(4, 8))
      break
    }
    case 'grand-theatre': {
      make(title, 'am-light')
      sky(title, 13, ['#ffe4a5', '#ffd699'], 3)
      break
    }
    case 'moonlit-sakura': {
      haze(title, 82, 35, 38, 132, '#ffd08c87', 'breathe', 6)
      haze(title, 50, 106, 50, 98, '#ffd48f43')
      flecks(title, 17, ['#ffdb77', '#fff2b8'])
      break
    }
    case 'planetary-atlas': {
      satellite(77.5, 48, 'calc(1.05 * min(20.5cqi,112px))', -25, 11, '#ffdd9c', 6)
      haze(title, 55.5, 39, 29, 130, '#ffc85c61')
      break
    }
    case 'begonia-letter': {
      haze(title, 23, 71, 38, 121, '#fcb3ad38')
      haze(title, 77, 71, 38, 121, '#fcb3ad38')
      break
    }
    case 'celestial-planet': {
      haze(title, 74, 50, 42, 94, '#ff6d2c46')
      satellite(79, 50, 'calc(1.21 * clamp(56px,14.5cqi,108px))', -16, 13, '#ffdfbb', 5)
      break
    }
    case 'konoha-dawn': {
      falls(title, 6, 'leaf', '#ffe67e', '#849735', [4, 9], 8)
      haze(title, 82, 34, 37, 90, '#ffe68d77')
      break
    }
    case 'akatsuki-night': {
      haze(title, 83, 46, 42, 87, '#e6423148')
      title.insertAdjacentHTML('beforeend', nightWatch)
      break
    }
    case 'violet-diary': {
      const moon = point(title, 84, 54, 34, '#ffd7bd', 'crescent')
      moon.style.translate = '-50% -55%'
      satellite(84, 54, '40px', 0, 14, '#ffd5ca', 3)
      for (let j = 0; j < 2; j++) {
        const w = point(title, 84, 54, 90, '#ffd4c661', 'spinner')
        loop(w, 'ripple', 7, 'ease-out', 'normal', j * 0.5)
      }
      sky(title, 14, ['#ffcccd', '#e3bbff'])
      break
    }
    case 'konoha-scroll': {
      falls(title, 5, 'leaf', '#fff096', '#b2ce49', [5, 9], 6, true)
      break
    }
    case 'itachi':
      flecks(title, full ? 18 : 7, ['#ff5341', '#e81631', '#ffd0a0'], 'ember', [1, 2.6])
      falls(title, full ? 5 : 2, 'feather', '#41232f', '#0e0a11', [7, 13], 10)
      break
    case 'akatsuki-moon': {
      haze(title, 81, 47, 53, 112, '#fa1a3245')
      break
    }
  }
  if (!full && !preview) return scene
  if (!full) air.classList.add('am-gentle')
  scene.prepend(air)
  switch (id) {
    case 'jujutsu':
      sky(air, 55, ['#82cbff', '#719aff', '#d4e2ff'])
      flecks(air, 26, ['#467fff', '#89d2ff'], 'dot', [1, 2.4])
      break
    case 'haku':
      falls(air, 34, 'petal', '#b9dee9', '#6cabbf', [2, 5], 16)
      break
    case 'fujihana':
      falls(air, 16, 'petal', '#f6c8dd', '#ae8adf', [5, 11], 14)
      break
    case 'tempest':
      butterflies(air)
      falls(air, 10, 'leaf', '#ff755b', '#edbf89', [7, 15], 18)
      flecks(air, 18, ['#eabd83', '#ec7f69'], 'glint', [1, 4])
      break
    case 'eren':
      flecks(air, 28, ['#ff8546', '#ffca71'], 'ember', [1, 2.5])
      break
    case 'madara':
      flecks(air, full ? 38 : 14, ['#ff3922', '#f88534', '#ef5039'], 'ember', [1, 2.8])
      break
    case 'dorothy':
      falls(air, 10, 'petal', '#ffaacb', '#b83e74', [5, 10], 20)
      flecks(air, 20, ['#ffdd98', '#99baff', '#f78bc5'], 'glint', [2, 5])
      break
    case 'mar-heaven':
      flecks(air, 18, ['#e7b03e', '#4daee5'], 'glint', [2, 4])
      break
    case 'code-geass':
      falls(air, 10, 'petal', '#e33459', '#940d34', [6, 13], 19)
      flecks(air, 20, ['#ffd28b', '#f6536c'], 'glint', [2, 7])
      break
    case 'parasyte':
      falls(air, 9, 'spore', '#ab422e', '#146368', [11, 22], 21)
      break
    case 'bleach':
      flecks(air, 18, ['#e44c3d', '#fff0c9'], 'ember', [1, 3])
      break
    case 'inuyasha':
      falls(air, 11, 'leaf', '#f98129', '#a0160b', [9, 16], 16)
      break
    case 'attack-on-titan':
      falls(air, 9, 'feather', '#f7e8be', '#b49863', [7, 14], 15)
      break
    case 'shisui':
      falls(air, full ? 11 : 5, 'leaf', '#94e7ab', '#168471', [7, 15], 17)
      flecks(air, full ? 18 : 7, ['#9de8d0', '#6fbbbc'], 'glint', [1.3, 3])
      break
    case 'shanks':
      haze(air, 98, 76, 26, 55, '#ce200e33', 'mist', 7)
      flecks(air, full ? 33 : 11, ['#ff4824', '#f9af53', '#ffddb0'], 'ember', [1.2, 3])
      break
    case 'bijuu':
      flecks(air, full ? 24 : 9, ['#ff7c37', '#ffd884'], 'ember', [1, 2.5])
      break
    case 'moon-lions':
      falls(air, full ? 10 : 5, 'leaf', '#eb8baf', '#864c9b', [5, 11], 19)
      flecks(air, full ? 18 : 8, ['#73e1ff', '#a692fa'], 'glint', [1.5, 4])
      break
    case 'hinata':
      falls(air, 12, 'leaf', '#f39e36', '#b44b22', [7, 15], 19)
      flecks(air, 12, ['#efb557', '#f3d194'], 'glint', [2, 5])
      break
    case 'gear-fourth':
      for (const side of [3, 97]) haze(air, side, 72, 14, 37, '#ffe9dd19', 'mist', 6)
      flecks(air, full ? 32 : 12, ['#ff3724', '#ffd392', '#dd2816'], 'ember', [1.3, 3.1])
      break
    case 'eight-gates':
      for (let i = 0; i < (full ? 5 : 2); i++) {
        const steam = haze(air, 96 + i % 3, 80 - i * 12, 26, 56, '#ec2a101e', 'mist', random(5, 9))
        steam.style.rotate = '23deg'
      }
      flecks(air, full ? 40 : 16, ['#ff4322', '#ffab40', '#fe6036'], 'ember', [1.2, 3.4])
      break
    case 'marineford-embers':
      flecks(air, 24, ['#da7628', '#fca94f', '#56889e'], 'dot', [1.5, 3])
      break
    case 'seven-gods':
      flecks(air, 23, ['#eeb45e', '#acdfae'], 'glint', [3, 7])
      falls(air, 8, 'leaf', '#bbdf8c', '#5f9270', [5, 11], 18)
      break
    case 'six-paths':
      rain(air, full ? 84 : 32)
      break
    case 'youji':
      flecks(air, full ? 26 : 9, ['#ff583f', '#ffb092', '#eedcff'], 'ember', [1, 2.7])
      falls(air, full ? 6 : 2, 'feather', '#ff6d59', '#df1941', [12, 22], 14)
      break
    case 'rain-bells':
      rain(air, 18)
      break
    case 'namek-awakening':
      flecks(air, 22, ['#e79910', '#eb6239'], 'glint', [3, 8])
      break
    case 'monv':
      falls(air, full ? 12 : 5, 'petal', '#ffafc5', '#c3446a', [5, 10], 18)
      flecks(air, full ? 31 : 14, ['#ffba5c', '#fff3cf'], 'dot', [1, 3])
      break
    case 'kikyo-starlight':
      sky(air, 45, ['#b7bded', '#b49bee', '#93e4d6'])
      falls(air, 7, 'petal', '#d5c7ff', '#a883df', [6, 11], 17)
      break
    case 'tianya-dance':
      falls(air, 13, 'petal', '#f5bfd7', '#d882aa', [6, 12], 16)
      break
    case 'berserk':
      flecks(air, full ? 30 : 12, ['#ae3323', '#ff8456', '#c5b298'], 'ember', [1, 2.8])
      break
    case 'huang-tiandi':
      flecks(air, full ? 32 : 12, ['#efc781', '#ffeac4', '#74ccff'], 'glint', [1.1, 3.2])
      break
    case 'willow-god':
      falls(air, full ? 16 : 7, 'leaf', '#9de2b3', '#357e68', [5, 12], 17)
      flecks(air, full ? 26 : 12, ['#ffda8e', '#a2ecbc'], 'glint', [1.2, 3.4])
      break
    case 'shi-yi':
      flecks(air, full ? 29 : 12, ['#75e5ce', '#ffcc76', '#ffe9ab'], 'glint', [1.6, 4.8])
      break
    case 'huo-linger':
      flecks(air, full ? 35 : 14, ['#ffba76', '#ff703e', '#ffd494'], 'ember', [1, 2.6])
      falls(air, full ? 12 : 5, 'petal', '#ff6c4b', '#ac1828', [6, 13], 14)
      break
    case 'double-pupils':
      flecks(air, full ? 32 : 12, ['#f2c47e', '#7ce3df', '#ffeabb'], 'ember', [1, 2.4])
      break
    case 'twin-shi':
      flecks(air, full ? 36 : 14, ['#ffba45', '#69f6ff', '#ffedba'], 'ember', [1, 2.7])
      break
    case 'sand-bone':
      flecks(air, full ? 32 : 15, ['#c37c29', '#ad4627', '#8b9977'], 'dot', [1.4, 3.6])
      break
    case 'kimimaro':
      falls(air, 7, 'leaf', '#4c8071', '#28574a', [6, 11], 16)
      falls(air, 6, 'petal', '#c9513e', '#972b23', [5, 10], 14)
      break
    case 'xianni-danxin':
      flecks(air, full ? 38 : 14, ['#ffb656', '#96f2df', '#f7daaa'], 'glint', [1.1, 3.4])
      haze(air, 98, 80, 27, 13, '#68c9bb29', 'mist', 13)
      break
    case 'xianni-teng':
      flecks(air, 26, ['#fb7444', '#fcbd78'], 'ember', [1, 2.5])
      break
    case 'xianni-heaven':
      flecks(air, 24, ['#d0a65c', '#ebb93e'], 'glint', [4, 9])
      break
    case 'xianni-moon':
      sky(air, 42, crystal)
      break
    case 'shonan-summer':
      falls(air, 12, 'leaf', '#c3df69', '#57883d', [6, 14], 16)
      break
    case 'august-story':
      butterflies(air)
      flecks(air, 24, ['#45cde3a8', '#3897e778'], 'pixel', [3, 8])
      break
    case 'merry-voyage':
      flecks(air, 13, ['#438e8680', '#bb843f77'], 'bubble', [6, 15])
      flecks(air, 10, ['#d59034'], 'glint', [4, 8])
      break
    case 'valley-scar':
      falls(air, 5, 'leaf', '#f98a3d', '#bc4222', [6, 12], 16)
      flecks(air, 18, ['#ff8144', '#96dbed'], 'ember', [1, 2.4])
      break
    case 'valley-rift':
      falls(air, 15, 'leaf', '#e6702e', '#a93716', [6, 14], 12)
      flecks(air, 24, ['#ae7024', '#e6b044'])
      break
    case 'valley-reunion':
      haze(air, 0, 42, 34, 90, '#b74e142c')
      haze(air, 100, 55, 28, 94, '#674eff37')
      flecks(air, 43, ['#f59430', '#b092ff', '#80c6ff'])
      break
    case 'zodiac-cosmos': {
      haze(air, 4, 82, 60, 90, '#643c224f')
      haze(air, 99, 0, 66, 87, '#215a5d5a')
      lines('#e7b969bb')
      lines('#70d9caac', true)
      arc(-6, 99, 51, '#eabb634e', -23, 1, true)
      arc(99, 0, 34, '#85e0c44d', 11, 1, true)
      sky(air, 70, champagne)
      break
    }
    case 'sakura-breeze': {
      haze(air, 1, 90, 54, 105, '#f9bed46b')
      haze(air, 99, 18, 47, 94, '#f7c7da6b')
      blooms(4, 85, 6, '#ffe4eb', '#ee8bad')
      blooms(95, 8, 4, '#ffe5f1', '#f696b6')
      falls(air, 18, 'petal', '#ffd0e1', '#e77aa4', [7, 16], 14)
      break
    }
    case 'spiral-galaxy': {
      haze(air, 8, 12, 59, 94, '#58268766')
      haze(air, 99, 88, 62, 119, '#233fa75c')
      haze(air, 101, 55, 39, 63, '#5a1c6975')
      sky(air, 121, crystal, 9)
      shooting(air, 4, '#98caff')
      break
    }
    case 'pine-ink': {
      landscape(['#91a48b32', '#668b7736', '#46685744'])
      haze(air, 0, 55, 55, 100, '#bfcab14a')
      flecks(air, 15, ['#ab793699', '#78926191'])
      break
    }
    case 'night-orbit': {
      arc(85, 91, 73, '#70e5ef56', -28, 0.44)
      arc(12, 18, 51, '#a69cf766', -28, 0.5)
      for (let i = 0; i < 5; i++) {
        const ray = haze(
          air,
          i % 2 ? 97 : 2,
          17 * i,
          15 + i * 4,
          139,
          i % 2 ? '#51f7ee2e' : '#586efd46',
          'halo',
          random(6, 12)
        )
        ray.style.transform = 'skewX(-20deg)'
      }
      sky(air, 86, crystal, 8)
      break
    }
    case 'airmail': {
      haze(air, 2, 12, 58, 95, '#cae6ff83')
      haze(air, 95, 97, 61, 95, '#c6e6ff8a')
      plane(false)
      plane(true)
      break
    }
    case 'grand-theatre': {
      for (const right of [true, false]) {
        const light = make(air, 'am-spot', {
          left: right ? '75%' : '-3%',
          top: '-7%',
          height: '124%',
          width: '28%',
          transformOrigin: '50% 0',
          background: 'conic-gradient(from 163deg at 50% 0,transparent 1deg,#e8ae5d29 17deg,transparent 33deg)',
          maskImage: 'linear-gradient(black,transparent)'
        })
        loop(light, 'beam', 7.5, 'ease-in-out', right ? 'alternate-reverse' : 'alternate', 0.24)
        for (let j = 0; j < 4; j++) {
          const ed = make(air, 'am-gold', {
            width: pct(2.5 + j * 1.7),
            height: pct(52 - j * 6),
            bottom: '-9%',
            border: '1px solid #d7a15c4a',
            rotate: right ? '28deg' : '-28deg',
            borderRadius: '52% 52% 0 0'
          })
          ed.style[right ? 'right' : 'left'] = '-1%'
        }
      }
      flecks(air, 50, ['#ffd78a', '#efd5a8', '#de9648'])
      break
    }
    case 'moonlit-sakura': {
      haze(air, 7, 82, 40, 105, '#e2be7452')
      haze(air, 98, 16, 41, 90, '#f3b0bd55')
      flecks(air, 24, ['#d8a647', '#f5b764', '#d48778'], 'dot', [2.4, 5.6])
      falls(air, 8, 'petal', '#fff0be', '#d59992', [6, 12], 21)
      break
    }
    case 'planetary-atlas': {
      arc(1, 6, 57, '#317d7645', -17, 1, true)
      arc(101, 93, 63, '#317d7645', -17, 1, true)
      for (const x of [3, 97]) {
        make(air, 'am-grid', {
          width: '10%',
          left: pct(x - 5),
          top: 0,
          height: '100%',
          background:
            'linear-gradient(#34746f1b 1px,transparent 1px) 0 0/22px 22px,linear-gradient(90deg,#34746f1b 1px,transparent 1px) 0 0/22px 22px',
          maskImage: 'radial-gradient(closest-side,black,transparent)'
        })
      }
      sky(air, 25, ['#c85b28ac', '#1c796caa'], 3)
      break
    }
    case 'begonia-letter': {
      for (const i of [0, 1]) {
        blooms(i ? 95 : 4, i ? 12 : 84, 8, '#ffd9c5', '#cf5964')
      }
      butterflies(air)
      flecks(air, 16, ['#e19452', '#db7480'])
      break
    }
    case 'celestial-planet': {
      haze(air, -4, 96, 77, 124, '#d64b2859')
      haze(air, 94, 1, 54, 70, '#95501d45')
      make(air, 'am-rim', {
        width: '84%',
        aspectRatio: '1',
        right: '-55%',
        top: '47%',
        color: '#fc79306b',
        rotate: '17deg'
      })
      flecks(air, 49, ['#ffc46b', '#eb5d39', '#e78b6e'])
      sky(air, 40, ['#ffcf9b', '#fab698', '#a3e4fa'])
      break
    }
    case 'konoha-dawn': {
      landscape(['#f6c26245', '#cf885733', '#a05f2544'])
      haze(air, 0, 0, 62, 100, '#ffcc5661')
      falls(air, 13, 'leaf', '#f7da61', '#79a14a', [7, 15], 13)
      break
    }
    case 'akatsuki-night': {
      landscape(['#83243539', '#410b224f', '#08071374'])
      haze(air, 1, 0, 65, 97, '#9d2a3e61')
      haze(air, 100, 78, 52, 94, '#842b475a')
      falls(air, 12, 'feather', '#bd748b', '#443349', [9, 17], 15)
      flecks(air, 15, ['#e05d5d', '#f98b6b'])
      break
    }
    case 'violet-diary': {
      haze(air, 0, 88, 51, 120, '#8e457969')
      haze(air, 96, 4, 46, 84, '#966db64f')
      for (let j = 0; j < 23; j++) {
        const orb = point(air, side(12), rng() * 100, random(7, 55), j % 2 ? '#ffc2d72b' : '#bc9fff2e')
        orb.style.filter = 'blur(' + random(1, 5) + 'px)'
        loop(orb, 'mote', random(9, 20))
      }
      break
    }
    case 'konoha-scroll': {
      haze(air, 2, 90, 58, 90, '#f3bd636b')
      haze(air, 100, 6, 38, 80, '#cbd27b49')
      for (let i = 0; i < 4; i++) arc(i < 2 ? 0 : 101, i < 2 ? 82 : 17, 27 + i * 3, '#cb803537', -31, 0.56 + i * 0.06)
      falls(air, 18, 'leaf', '#fdd277', '#ae561c', [6, 14], 12, true)
      break
    }
    case 'spiral-night': {
      haze(air, 5, 3, 55, 97, '#794abe54')
      haze(air, 94, 91, 39, 110, '#b962764d')
      for (const b of [true, false]) {
        const band = make(air, 'am-ribbon', {
          inset: '-20%',
          rotate: '-31deg',
          maskImage: 'radial-gradient(ellipse 65% 30%,#000,transparent)'
        })
        for (let i = 0; i < 86; i++) {
          const star = point(band, random(0, 100), random(20, 80), random(0.8, 2.3), crystal[i % 4])
          Object.assign(star.style, { position: 'absolute', opacity: random(0.15, 0.58) })
        }
        loop(band, 'slide', b ? 12 : 19, 'ease-in-out', b ? 'alternate' : 'alternate-reverse')
      }
      sky(air, 63, crystal)
      shooting(air, 2, '#e6d6ff')
      break
    }
    case 'itachi':
      flecks(air, 24, ['#ff4d39', '#e22436', '#ffb686'], 'ember', [1, 2.5])
      falls(air, 7, 'feather', '#8b3141', '#15101b', [8, 16], 16)
      break
    case 'akatsuki-moon': {
      haze(air, 97, 2, 59, 116, '#c423365e')
      haze(air, 0, 99, 59, 106, '#81263574')
      for (let j = 0; j < 6; j++) {
        const mist = haze(air, j % 2 ? 104 : -4, random(2, 98), 54, 12, '#ff59642e', 'mist', random(5, 10))
        mist.style.rotate = '-16deg'
      }
      sky(air, 37, ['#f37368', '#c75357', '#d6af9a'], 9)
      flecks(air, 18, ['#ff6666', '#de4848'])
      break
    }
  }
  return scene
}
