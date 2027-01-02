import type { MarkdownEdit } from './markdownEdits'
import type { LocalTheme } from './localTheme'
import type { UserPreferences } from './types/preferences'
import type { BufferedTextRange } from './largeFile'

export const maxDocumentChatPromptLength = 16_000

export interface DocumentChatSummary {
  id: string
  title: string
  updatedAt: number
}

export interface DocumentChatTarget {
  id: string
  pathname: string
  filename: string
}

export interface DocumentChatDocument extends DocumentChatTarget {
  markdown: string
  scope?: 'viewport'
}

export interface DocumentChatSection {
  range: BufferedTextRange
  version: string
}

export interface DocumentChatExcerpt {
  markdown: string
  section: DocumentChatSection
  viewportStart?: number
  isCurrent(): boolean
}

export interface DocumentChatImage {
  reference: string
  url: string
}

export interface DocumentChatProjectionOptions {
  namespace: string
  includeOffsets?: boolean
  readImages?: readonly string[]
}

export interface DocumentChatSnapshot {
  markdown: string
  images?: DocumentChatImage[]
  imageOffsets?: MarkdownEdit[]
}

export interface DocumentChatEditor {
  read(id: string, maxBytes: number, options?: DocumentChatProjectionOptions): Promise<DocumentChatSnapshot | null | undefined>
  viewport(id: string, maxBytes: number, imageNamespace: string, anchorOffset?: number): DocumentChatExcerpt | undefined
  edit(id: string, before: string, after: string, section?: DocumentChatSection, isCurrent?: () => boolean): Promise<DocumentChatSection | undefined>
}

export interface DocumentChatProposal {
  target: DocumentChatTarget
  baseHash: string
  changes: (MarkdownEdit & { before: string })[]
  applied?: boolean
}

export interface DocumentChatHistoryEntry {
  chatId: string
  turnId: string
  target: DocumentChatTarget
  prompt: string
  changes: DocumentChatProposal['changes']
  reverted: boolean
  appliedAt?: number
}

export interface DocumentChatThemeContext {
  sourceId: string
  base: string
  css: string
  baseCss: string
}

export interface DocumentChatThemeProposal {
  sourceId: string
  beforeCss: string
  css: string
}

type ThemeSelection = Pick<UserPreferences, 'theme' | 'lightModeTheme' | 'darkModeTheme'>

export interface DocumentChatThemeEffect {
  before: LocalTheme | null
  beforeCss: string
  after: LocalTheme
  selectionBefore: ThemeSelection
  selectionAfter: ThemeSelection
}

export interface DocumentChatMarkdownEffect {
  target: DocumentChatTarget
  before: string
  after: string
  section?: DocumentChatSection
}

export interface DocumentChatEffects {
  markdown?: DocumentChatMarkdownEffect | null
  theme?: DocumentChatThemeEffect | null
}

export interface DocumentChatSelection {
  markdown: string
  start?: number
  end?: number
  startLine?: number
  endLine?: number
  truncated?: boolean
}

export interface DocumentChatTurnSelection {
  preview: string
  charCount: number
  startLine?: number
  endLine?: number
  truncated?: boolean
}

export interface DocumentChatTurn {
  selection?: DocumentChatTurnSelection
  id: string
  prompt: string
  markdownAppliedAt?: number
  profileId?: string
  reply?: string
  documentScope?: 'full' | 'viewport'
  proposal?: DocumentChatProposal
  themeProposal?: DocumentChatThemeProposal
  effects?: DocumentChatEffects
  capture?: { documentId: string } | 'failed'
  screenshot?: string
  // Persisted conversations may contain errors from earlier local size checks.
  error?: 'requestFailed' | 'contextTooSmall' | 'documentTooLarge' | 'configureFirst' | 'invalidEdits' | 'invalidThemeEdits' | 'cancelled'
}

export interface DocumentChat extends DocumentChatSummary {
  profileId?: string
  target?: DocumentChatTarget
  turns: DocumentChatTurn[]
}

export function chatDocumentTarget(
  chat: Pick<DocumentChat, 'target' | 'turns'> | null | undefined
): DocumentChatTarget | undefined {
  if (!chat) return
  if (chat.target) return chat.target
  for (const turn of chat.turns) {
    const target = turn.effects?.markdown?.target ?? turn.proposal?.target
    if (target) return target
  }
}

export interface DocumentChatRequest {
  chatId: string
  profileId: string
  prompt: string
  selection?: DocumentChatSelection
  document?: DocumentChatDocument
  previewDocumentId?: string
  imageNamespace?: string
  theme?: DocumentChatThemeContext
}
