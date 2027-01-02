/** The hidden native track reports both mirrored document progress and independent navigation. */
export class ScrollbarMirror {
  private _appliedTop?: number

  reset(): void {
    this._appliedTop = undefined
  }

  position(bar: Pick<HTMLElement, 'scrollTop'>, progress: number, travel: number): void {
    const top = Math.max(0, Math.min(travel, progress * travel))
    if (this._appliedTop !== undefined && this._appliedTop <= travel && Math.abs(this._appliedTop - top) < 1) return
    bar.scrollTop = top
    this._appliedTop = top
  }

  requestedProgress(bar: Pick<HTMLElement, 'scrollTop' | 'scrollHeight' | 'clientHeight'>, pixelRatio: number): number | undefined {
    const max = bar.scrollHeight - bar.clientHeight
    if (max <= 0) return
    const top = bar.scrollTop
    // Allow for device-pixel rounding and a CSS pixel of endpoint clamping on the 8M-pixel track.
    const dpr = Number.isFinite(pixelRatio) && pixelRatio > 0 ? pixelRatio : 1
    const tolerance = Math.max(1.5, 1 / dpr + 1)
    if (this._appliedTop !== undefined && Math.abs(top - Math.min(max, this._appliedTop)) <= tolerance) return
    return top / max
  }
}
