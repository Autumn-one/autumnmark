const tau = Math.PI * 2
const gold = ['#ffb33a', '#ffe89c', '#fff8d9', '#ffcf6a']
const leaf = new Path2D('M0 9Q-3 1 -14 -2Q-20 -4 -15 -9Q-16 -14 -10 -13Q-6 -18 -2 -15L0 -6L2 -15Q7 -18 10 -13Q16 -14 15 -9Q20 -4 14 -2Q3 1 0 9')
const veins = new Path2D('M1 17Q-1 10 0 9Q-2 -3 -11 -10M0 9Q-2 -6 -5 -13M0 9Q2 -6 5 -13M0 9Q2 -3 11 -10')
const star = new Path2D('M0 -1Q.08 -.06 .8 0Q.08 .06 0 1Q-.08 .06 -.8 0Q-.08 -.06 0 -1')
const easeOut = (t: number) => 1 - (1 - t) ** 3

// The print stays intact underneath this layer, including while the reveal mask is moving.
export function playCelebration(stage: HTMLCanvasElement, print: HTMLCanvasElement, manual: boolean): () => void {
  const context = stage.getContext('2d')
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  if (!context || (reduced.matches && !manual)) return () => {}
  const ctx = context

  const sparks = Array.from({ length: 72 }, (_, i) => ({
    angle: tau * (i + Math.random()) / 72,
    speed: .45 + Math.random() * .55,
    color: gold[i % gold.length]
  }))
  const leaves = Array.from({ length: 54 }, () => ({
    wind: Math.random() * 2 - 1,
    phase: Math.random() * tau,
    depth: Math.random(),
    start: 1.18 + Math.random() * 1.8
  }))
  const foil = ctx.createLinearGradient(-12, -13, 10, 8)
  foil.addColorStop(0, '#fff5c2')
  foil.addColorStop(.42, '#ffcc57')
  foil.addColorStop(1, '#ba5e13')

  const reveal = print.animate([
    { '--donor-reveal': '0%', filter: 'brightness(1.95)' },
    { '--donor-reveal': '125%', filter: 'brightness(1)' }
  ], {
    delay: 560, duration: 1650, fill: 'backwards', easing: 'cubic-bezier(.36,.05,.35,1)'
  })

  let frame = 0
  let start: number | undefined
  let width = 0
  let height = 0
  let bookX = 0
  let bookY = 0
  let scale = 1
  const bounds = new ResizeObserver(resize)
  bounds.observe(stage)
  bounds.observe(print)

  function resize(): void {
    const screen = stage.getBoundingClientRect()
    const card = print.getBoundingClientRect()
    const ratio = Math.min(2, window.devicePixelRatio)
    width = screen.width
    height = screen.height
    stage.width = Math.round(width * ratio)
    stage.height = Math.round(height * ratio)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    bookX = card.left - screen.left + card.width * .7
    bookY = card.top - screen.top + card.height * .73
    scale = card.width / 720
  }

  function glow(x: number, y: number, radius: number, opacity: number): void {
    const halo = ctx.createRadialGradient(x, y, 0, x, y, radius)
    halo.addColorStop(0, '#fffee5')
    halo.addColorStop(.22, '#ffb5389e')
    halo.addColorStop(1, '#ffa53500')
    ctx.save()
    ctx.globalAlpha = opacity
    ctx.fillStyle = halo
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
    ctx.restore()
  }

  function comet(time: number, direction: number): void {
    if (time > 1.14) return
    const t = time / .72
    ctx.strokeStyle = '#ffdc78'
    ctx.fillStyle = '#fff1bf'
    ctx.lineCap = 'round'
    ctx.beginPath()
    for (let i = 0; i < 78; i++) {
      const u = t - i * .007
      if (u > 1 || u < 0) continue
      const x = bookX + direction * (direction > 0 ? width - bookX : bookX) * (1 - u)
      const y = bookY - height * (.46 * (1 - u) + .24 * Math.sin(tau * u) * direction)
      const strength = 1 - i / 78
      ctx.globalAlpha = strength
      ctx.lineWidth = 4 * strength
      ctx.lineTo(x, y)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.fillRect(x, y + i * .32 * Math.sin(i * 1.7), 2, 2)
      if (!i) glow(x, y, 46, 1)
    }
  }

  function burst(age: number, x: number, y: number, radius: number): void {
    if (age < 0 || age >= 1) return
    glow(x, y, radius * (.55 + age), (1 - age) ** 4)
    const distance = radius * easeOut(age)
    const trail = radius * easeOut(Math.max(0, age - .09))
    ctx.lineCap = 'round'
    for (const { angle, speed, color } of sparks) {
      const dx = Math.cos(angle) * speed
      const dy = Math.sin(angle) * speed
      const fall = radius * age * age * .38
      const px = x + dx * distance
      const py = y + dy * distance + fall
      ctx.globalAlpha = (1 - age) * (.75 + .25 * Math.cos(angle * 7 + age * 46))
      ctx.strokeStyle = color
      ctx.lineWidth = 1.7 * speed
      ctx.beginPath()
      ctx.moveTo(x + dx * trail, y + dy * trail + fall * .82)
      ctx.lineTo(px, py)
      ctx.stroke()
      if (speed > .82) {
        ctx.save()
        ctx.translate(px, py)
        glow(0, 0, 13 * speed, ctx.globalAlpha * .6)
        ctx.scale(5, 7)
        ctx.fillStyle = color
        ctx.fill(star)
        ctx.restore()
      }
    }
  }

  function flutter(time: number): void {
    for (const { start, wind, phase, depth } of leaves) {
      const t = (time - start) / (3 + depth * 1.7)
      if (t < 0 || t >= 1) continue
      const travel = easeOut(Math.min(1, t * 2))
      const x = bookX + (wind * .72 - .17) * width * travel + 40 * Math.sin(phase + 9 * t)
      const y = bookY - height * (.44 + depth * .41) * travel + height * t * t
      const size = (.25 + depth * .8) * scale
      ctx.save()
      ctx.globalAlpha = Math.min(1, 8 * t, 4 * (1 - t)) * .9
      ctx.translate(x, y)
      ctx.rotate(phase + t * 8 + wind)
      ctx.scale(size * Math.cos(t * 14 + phase), size)
      ctx.fillStyle = foil
      ctx.fill(leaf)
      ctx.strokeStyle = '#fff1ae'
      ctx.lineWidth = .8
      ctx.stroke(veins)
      ctx.restore()
    }
  }

  function stop(): void {
    cancelAnimationFrame(frame)
    reveal.cancel()
    reduced.removeEventListener('change', stop)
    bounds.disconnect()
    stage.width = stage.height = 0
  }

  function paint(now: number): void {
    start ??= now
    // Cue times are in seconds. Each burst takes its own fractional lifetime.
    const time = (now - start) / 1000
    ctx.clearRect(0, 0, width, height)
    ctx.globalCompositeOperation = 'lighter'
    comet(time, -1)
    comet(time, 1)
    burst((time - .68) / 1.5, bookX, bookY, 420 * scale)
    burst((time - 1.35) / 1.65, width * .14, height * .31, 180 * scale)
    burst((time - 1.85) / 1.55, width * .87, height * .24, 200 * scale)
    burst((time - 2.4) / 1.6, width * .07, height * .65, 142 * scale)
    burst((time - 2.85) / 1.6, width * .93, height * .62, 165 * scale)
    ctx.globalCompositeOperation = 'source-over'
    flutter(time)
    if (time < 7.7) frame = requestAnimationFrame(paint)
    else stop()
  }

  reduced.addEventListener('change', stop)
  frame = requestAnimationFrame(paint)
  return stop
}
