export interface TranslationTarget {
  text: string
  rect: Pick<DOMRect, 'left' | 'top' | 'bottom'>
  valid: () => boolean
  write?: (text: string, below: boolean) => Promise<void> | void
}

export function translationPosition(rect: TranslationTarget['rect'], width: number, height: number, vw: number, vh: number) {
  const top = rect.bottom + 8 + height <= vh - 8 ? rect.bottom + 8 : rect.top - height - 8
  return {
    left: Math.max(8, Math.min(rect.left, vw - width - 8)) + 'px',
    top: Math.max(8, Math.min(top, vh - height - 8)) + 'px'
  }
}
