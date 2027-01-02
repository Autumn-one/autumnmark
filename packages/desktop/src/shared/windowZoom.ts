import schema from './preferences/schema.json'

export const windowZoom = schema.zoom

export function stepWindowZoom(current: number, direction: -1 | 1): number {
  const next = current + direction * 0.125
  return Math.max(windowZoom.minimum, Math.min(windowZoom.maximum, next))
}
