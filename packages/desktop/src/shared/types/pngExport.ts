export type PngAction = 'save' | 'saveAndCopy' | 'copy'

export type PngRequest =
  | { target: 'document' | 'window'; action: PngAction; pathname?: string; title?: string }
  | { target: 'code'; action: 'copy' }

export type PngResult = 'canceled' | 'saved' | 'copied' | 'savedAndCopied' | 'savedCopyFailed' | 'failed' | 'tooLarge' | 'copyFailed'

export type PngPreparation = { id: number } | PngResult
