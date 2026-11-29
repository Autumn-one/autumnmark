/// <reference lib="es2024.string" />

import type { MarkdownEdit } from './markdownEdits'

export const LARGE_MARKDOWN_BYTES = 16 * 1024 ** 2
export const LARGE_FILE_PAGE_BYTES = 64 * 1024
export const LARGE_FILE_PAGE_EDIT_CHARS = 256 * 1024
export const LARGE_FILE_RECOVERY_CHARS = 4 * 1024 ** 2
export const LARGE_FILE_SEARCH_CHARS = 256

export interface LargeFilePage {
  index: number
  count: number
  sizeBytes: number
  startByte: number
  endByte: number
  text: string
  version: string
}

export interface LargeFileMatch {
  page: number
  start: number
  end: number
}

/** Edit offsets are UTF-16 positions in decoded pages of the original disk version. */
export interface LargeFileDraft {
  version: string
  pages: Array<[index: number, edit: MarkdownEdit]>
}
