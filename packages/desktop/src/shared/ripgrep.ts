export interface SearchPreview {
  before: string
  match: string
  after: string
}

export interface RipgrepCompletion {
  limited: boolean
  reasons: string[]
  invalidatedPaths?: string[]
}

export interface RipgrepTextMatch {
  preview: SearchPreview
  range: [[number, number], [number, number]]
}

export interface RipgrepTextResult {
  filePath: string
  matches: RipgrepTextMatch[]
}
