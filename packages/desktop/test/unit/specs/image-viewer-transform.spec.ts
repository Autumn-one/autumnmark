import { describe, expect, it } from 'vitest'
import {
  IMAGE_MAX_SCALE,
  clampPanOffset,
  computeFitScale,
  createInitialImageViewport,
  doubleClickZoomTarget,
  formatZoomPercent,
  minZoomScale,
  resolveImageViewport,
  rotateClockwise,
  wheelDeltaToZoomFactor,
  zoomImageAtPoint,
  type ImageDimensions
} from '@/components/editorWithTabs/imageViewerTransform'

describe('image viewer transform math', () => {
  const stage: ImageDimensions = {
    naturalWidth: 1600,
    naturalHeight: 1000,
    stageWidth: 1000,
    stageHeight: 700,
    fullscreen: false
  }

  it('fits large images with stage padding, never enlarges small images, and handles ultra-wide photos', () => {
    const fitted = computeFitScale(stage, 0)
    expect(fitted).toBeGreaterThan(0.55)
    expect(fitted).toBeLessThan(0.65)

    const small = computeFitScale({ ...stage, naturalWidth: 320, naturalHeight: 200 }, 0)
    expect(small).toBe(1)

    const huge = computeFitScale({ ...stage, naturalWidth: 20000, naturalHeight: 4000 }, 0)
    expect(huge).toBeLessThan(0.05)
    expect(minZoomScale(huge)).toBe(huge)

    const fullscreenFit = computeFitScale(stage, 0)
    const full = computeFitScale({ ...stage, fullscreen: true }, 0)
    expect(full).toBeGreaterThan(fullscreenFit)
  })

  it('swaps bounding dimensions on 90° and 270° rotations', () => {
    const portraitOnLandscape: ImageDimensions = {
      naturalWidth: 1600,
      naturalHeight: 800,
      stageWidth: 1000,
      stageHeight: 800,
      fullscreen: true
    }
    expect(computeFitScale(portraitOnLandscape, 0)).toBeCloseTo(1000 / 1600, 5)
    expect(computeFitScale(portraitOnLandscape, 90)).toBeCloseTo(800 / 1600, 5)
    expect(rotateClockwise(0)).toBe(90)
    expect(rotateClockwise(90)).toBe(180)
    expect(rotateClockwise(180)).toBe(270)
    expect(rotateClockwise(270)).toBe(0)
  })

  it('anchors zoom around the cursor and clamps scale and pan bounds', () => {
    const initial = resolveImageViewport(createInitialImageViewport(), stage).state
    const zoomed = zoomImageAtPoint(initial, 2, 120, -80, stage)
    expect(zoomed.fit).toBe(false)
    expect(zoomed.scale).toBe(2)
    expect(zoomed.tx).toBeLessThan(0)
    expect(zoomed.ty).toBeGreaterThan(0)

    const capped = zoomImageAtPoint(zoomed, 99, 0, 0, stage)
    expect(capped.scale).toBe(IMAGE_MAX_SCALE)

    const fitsStage = clampPanOffset(500, -500, initial.scale, 0, stage)
    expect(fitsStage.canPan).toBe(false)
    expect(fitsStage.tx).toBe(0)
    expect(fitsStage.ty).toBe(0)

    const oversized = clampPanOffset(5000, -5000, 2, 0, stage)
    expect(oversized.canPan).toBe(true)
    expect(oversized.tx).toBe((1600 * 2 - 1000) / 2)
    expect(oversized.ty).toBe(-((1000 * 2 - 700) / 2))
  })

  it('switches cleanly on double-click and formats zoom percentages', () => {
    expect(doubleClickZoomTarget({ scale: 0.68, angle: 0, fit: true, tx: 0, ty: 0 })).toBe(1)
    expect(doubleClickZoomTarget({ scale: 1, angle: 0, fit: false, tx: 0, ty: 0 })).toBe('fit')
    expect(doubleClickZoomTarget({ scale: 1, angle: 0, fit: true, tx: 0, ty: 0 })).toBe(2)
    expect(doubleClickZoomTarget({ scale: 2, angle: 0, fit: false, tx: 0, ty: 0 })).toBe('fit')

    expect(formatZoomPercent(0.68)).toBe('68%')
    expect(formatZoomPercent(0.042)).toBe('4.2%')
    expect(formatZoomPercent(0)).toBe('—')

    expect(wheelDeltaToZoomFactor(-100, 0, false)).toBeGreaterThan(1)
    expect(wheelDeltaToZoomFactor(100, 0, false)).toBeLessThan(1)
  })
})
