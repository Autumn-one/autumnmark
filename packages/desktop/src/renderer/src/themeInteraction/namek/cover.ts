import type { Frame, Pen } from '../arcs/ink'
import { smooth } from '../../themeMotion/namek/timing'
import { zap, shine, jet, halo, shards, ion } from './plasma'

export function surgeDuration(slot = 1) {
  if (slot === 1) return 1480
  if (slot === 5) return 1360
}

export function surgeOnCover(c: Pen, { origin, width, height, slot, t: progress }: Frame) {
  const rift = slot === 5
  const duration = surgeDuration(slot)
  if (!duration) return
  const t = progress * duration / 1000
  const n = Math.floor(t * 8)
  const targetX = width * (rift ? 0.702 : 0.72),
    targetY = height * (rift ? 0.65 : 0.53)
  const power = 1 - smooth((progress - 0.4) / 0.6)
  zap(c, origin.x, origin.y, targetX, targetY, 2.3, n, power, rift, rift ? -1 : 1)
  shine(c, origin.x, origin.y, 13, power, rift)
  const h = height
  if (!rift) {
    for (const d of [-1, 1]) {
      const anchor = targetX + d * h * 0.45
      jet(c, anchor, h * 1.09, h * 0.47, h * 1.34, d * 0.075, t, 0.86 * power, d + 3)
      zap(c, anchor, h * 1.04, anchor - d * h * 0.04, -2, 2.21, n + 8 * d, 0.96 * power, false, d)
    }
    halo(c, targetX, h * 0.79, h * (0.22 + 0.86 * progress), -0.1, t, power, true, 11, 0.24)
  } else {
    zap(c, width * 0.78, -6, targetX, targetY, 4.0, n, power, true, 0)
    zap(c, targetX, targetY, width * 0.59, height * 0.31, 2, n + 21, power, false, 1)
    jet(c, targetX, targetY + 16, h * 0.32, h * 0.43, 0.38, t, 0.9 * power)
    shards(c, targetX, targetY, t * 0.61, 46, h * 0.54, -1.55, 3.14)
    halo(c, targetX, targetY, progress * h * 0.92, -0.1, t, power, true, 9, 0.31)
    ion(c, targetX, targetY, power * 1.8, true)
  }
}
