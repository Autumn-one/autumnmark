import type { AnimeTheme } from '@shared/themeExperience'
import type { Point } from '../canvas'
import { actionPainter, type Gesture } from './actions'

const durations = {
  bleach: { click: 680, double: 1520, hover: 2430 },
  inuyasha: { click: 1230, double: 1650, hover: 1640 },
  'attack-on-titan': { click: 970, double: 1640, hover: 2400 }
}

export function animeResponse(theme: AnimeTheme, kind: Gesture, point: Point & { angle?: number },
  bounds: DOMRect, full: boolean, cover?: DOMRect) {
  const duration = kind === 'reward' ? 980 : kind === 'context' || kind === 'save' ? 1820 : durations[theme][kind]
  const size = Math.min(full ? 1 : 0.68, bounds.width / 660)
  const width = kind === 'double' ? 660 : 406
  const height = kind === 'double' ? 420 : 380
  let x = point.x
  let y = point.y
  if (kind === 'context') {
    // Leave room for the native context menu next to the pointer.
    const margin = 164 * size
    x += x - bounds.left > 2 * margin ? -margin : margin
    y = Math.min(bounds.bottom - margin, Math.max(bounds.top + margin, y))
  } else if (theme === 'bleach' && kind === 'save') {
    // Without a visible cover the default anchor is only 64 px below the toolbar.
    const margin = Math.min(102 * size, bounds.height / 2)
    y = Math.min(bounds.bottom - margin, Math.max(bounds.top + margin, y))
  }
  const rect = cover ?? new DOMRect(x - width * size / 2, y - height * size / 2, width * size, height * size)
  let render: ReturnType<typeof actionPainter> | undefined
  return {
    rect, duration,
    paint(pen: CanvasRenderingContext2D, progress: number) {
      render ??= actionPainter(pen, theme)
      pen.translate(rect.width / 2, rect.height / 2)
      if (!cover) pen.scale(size, size)
      pen.lineCap = 'round'
      pen.lineJoin = 'round'
      render(kind, progress, rect.width, rect.height, point.angle ?? -0.46)
    }
  }
}
