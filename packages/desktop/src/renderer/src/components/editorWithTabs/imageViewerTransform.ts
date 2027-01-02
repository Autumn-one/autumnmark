export type ImageRotation = 0 | 90 | 180 | 270

export interface ImageViewportState {
  scale: number
  angle: ImageRotation
  fit: boolean
  tx: number
  ty: number
}

export interface ImageDimensions {
  naturalWidth: number
  naturalHeight: number
  stageWidth: number
  stageHeight: number
  fullscreen: boolean
}

export const IMAGE_MAX_SCALE = 12
export const IMAGE_MIN_SCALE_FLOOR = 0.05
export const IMAGE_ZOOM_STEP = 1.25
export const IMAGE_WHEEL_SENSITIVITY = 0.0022
export const IMAGE_WHEEL_CLAMP = 140
const SCALE_EPSILON = 1e-4

export function clampNumber(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

export function createInitialImageViewport(): ImageViewportState {
  return { scale: 1, angle: 0, fit: true, tx: 0, ty: 0 }
}

export function measuredImageSize(
  naturalWidth: number,
  naturalHeight: number,
  angle: ImageRotation
): [number, number] {
  return angle % 180 !== 0 ? [naturalHeight, naturalWidth] : [naturalWidth, naturalHeight]
}

export function computeFitScale(dims: ImageDimensions, angle: ImageRotation): number {
  const [width, height] = measuredImageSize(dims.naturalWidth, dims.naturalHeight, angle)
  if (width <= 0 || height <= 0 || dims.stageWidth <= 0 || dims.stageHeight <= 0) return 1
  const padX = dims.fullscreen ? 0 : Math.min(40, Math.round(dims.stageWidth * 0.049))
  const padY = dims.fullscreen ? 0 : Math.min(32, Math.round(dims.stageHeight * 0.045))
  const availableWidth = Math.max(1, dims.stageWidth - 2 * padX)
  const availableHeight = Math.max(1, dims.stageHeight - 2 * padY)
  return Math.max(0.001, Math.min(availableWidth / width, availableHeight / height, 1))
}

export function minZoomScale(fitScale: number): number {
  return Math.min(IMAGE_MIN_SCALE_FLOOR, fitScale)
}

export function clampPanOffset(
  tx: number,
  ty: number,
  scale: number,
  angle: ImageRotation,
  dims: Pick<ImageDimensions, 'naturalWidth' | 'naturalHeight' | 'stageWidth' | 'stageHeight'>
): { tx: number; ty: number; canPan: boolean } {
  const [width, height] = measuredImageSize(dims.naturalWidth, dims.naturalHeight, angle)
  const maxX = Math.max((width * scale - dims.stageWidth) / 2, 0)
  const maxY = Math.max((height * scale - dims.stageHeight) / 2, 0)
  return {
    tx: clampNumber(tx, -maxX, maxX) || 0,
    ty: clampNumber(ty, -maxY, maxY) || 0,
    canPan: maxX + maxY > 0.5
  }
}

export function resolveImageViewport(
  state: ImageViewportState,
  dims: ImageDimensions
): { state: ImageViewportState; fitScale: number; minScale: number; canPan: boolean } {
  const fitScale = computeFitScale(dims, state.angle)
  const minScale = minZoomScale(fitScale)
  const scale = state.fit ? fitScale : clampNumber(state.scale, minScale, IMAGE_MAX_SCALE)
  const rawTx = state.fit ? 0 : state.tx
  const rawTy = state.fit ? 0 : state.ty
  const clamped = clampPanOffset(rawTx, rawTy, scale, state.angle, dims)
  return {
    state: {
      scale,
      angle: state.angle,
      fit: state.fit,
      tx: clamped.tx,
      ty: clamped.ty
    },
    fitScale,
    minScale,
    canPan: clamped.canPan
  }
}

export function zoomImageAtPoint(
  state: ImageViewportState,
  targetScale: number,
  anchorX: number,
  anchorY: number,
  dims: ImageDimensions
): ImageViewportState {
  const current = resolveImageViewport(state, dims)
  const nextScale = clampNumber(targetScale, current.minScale, IMAGE_MAX_SCALE)
  const ratio = current.state.scale > 0 ? nextScale / current.state.scale : 1
  const tx = anchorX - (anchorX - current.state.tx) * ratio
  const ty = anchorY - (anchorY - current.state.ty) * ratio
  const clamped = clampPanOffset(tx, ty, nextScale, current.state.angle, dims)
  return {
    scale: nextScale,
    angle: current.state.angle,
    fit: false,
    tx: clamped.tx,
    ty: clamped.ty
  }
}

export function wheelDeltaToZoomFactor(deltaY: number, deltaMode: number, ctrlKey: boolean): number {
  const unit = deltaMode ? 16 : 1
  const boost = ctrlKey ? 2.5 : 1
  const clamped = clampNumber(deltaY * unit * boost, -IMAGE_WHEEL_CLAMP, IMAGE_WHEEL_CLAMP)
  return Math.exp(-clamped * IMAGE_WHEEL_SENSITIVITY)
}

export function rotateClockwise(angle: ImageRotation): ImageRotation {
  return ((angle + 90) % 360) as ImageRotation
}

export function isActualSizeScale(scale: number): boolean {
  return Math.abs(scale - 1) < SCALE_EPSILON
}

export function doubleClickZoomTarget(state: ImageViewportState): 'fit' | number {
  if (!state.fit && isActualSizeScale(state.scale)) return 'fit'
  if (state.fit && isActualSizeScale(state.scale)) return 2
  if (state.scale > 1 + SCALE_EPSILON) return 'fit'
  return 1
}

export function formatZoomPercent(scale: number): string {
  if (!Number.isFinite(scale) || scale <= 0) return '—'
  return scale < 0.095 ? `${(scale * 100).toFixed(1)}%` : `${Math.round(scale * 100)}%`
}
