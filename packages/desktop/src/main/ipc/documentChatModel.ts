import { contentSha256 } from 'common/filesystem'
import type { DocumentChatRequest, DocumentChatTurn } from '@shared/documentChat'
import { editThemeCss } from '@shared/themeCss'
import { chatInputBudget, documentChatInstructions, estimateChatTokens } from '@shared/documentChatContext'
import { chatImageReferences } from '@shared/documentChatImages'
import { assistantSourceNames, availableContext, fitContextSources, parseContextReads, type AssistantSource, type AssistantSources } from './assistantContext'
import { completionBody } from './completionBody'
import { completionText, requestCompletion, type ChatMessage, type ChatSettings } from './openAi'

type Reply = Pick<DocumentChatTurn, 'reply' | 'proposal' | 'themeProposal' | 'error'> & {
  capturePreview?: boolean
  sawDocument?: boolean
}

function documentProposal(edits: unknown, document: DocumentChatRequest['document']): Pick<Reply, 'proposal' | 'error'> {
  if (Array.isArray(edits) && edits.length === 0) return {}
  if (!document || !Array.isArray(edits) || edits.length > 100) return { error: 'invalidEdits' }
  const { markdown, id, pathname, filename } = document
  const target = { id, pathname, filename }
  const references = [...chatImageReferences(markdown)]
  const knownReferences = new Set(references.map(reference => reference[0]))
  const changes: NonNullable<Reply['proposal']>['changes'] = []
  for (const edit of edits) {
    if (typeof edit?.find !== 'string' || typeof edit.replace !== 'string' || (!edit.find && markdown)) {
      return { error: 'invalidEdits' }
    }
    const start = markdown.indexOf(edit.find)
    if (start === -1 || markdown.indexOf(edit.find, start + 1) !== -1) return { error: 'invalidEdits' }
    const end = start + edit.find.length
    const splitsReference = references.some(({ index, 0: reference }) => {
      const limit = index + reference.length
      return (start > index && start < limit) || (end > index && end < limit)
    })
    if (splitsReference || [...chatImageReferences(edit.replace)].some(reference => !knownReferences.has(reference[0]))) {
      return { error: 'invalidEdits' }
    }
    changes.push({ start, end, text: edit.replace.replace(/\r\n?/g, '\n'), before: edit.find })
  }
  changes.sort((a, b) => a.start - b.start)
  if (changes.some((change, index) => index > 0 &&
    (change.start === changes[index - 1].start || change.start < changes[index - 1].end))) {
    return { error: 'invalidEdits' }
  }
  const effectiveChanges = changes.filter(change => change.before !== change.text)
  return effectiveChanges.length
    ? { proposal: { target, baseHash: contentSha256(markdown), changes: effectiveChanges } }
    : {}
}

function themeProposal(edits: unknown, theme: DocumentChatRequest['theme']): Pick<Reply, 'themeProposal' | 'error'> {
  if (Array.isArray(edits) && edits.length === 0) return {}
  if (!theme || !Array.isArray(edits) || edits.length > 100) return { error: 'invalidThemeEdits' }
  let css = theme.css
  try {
    for (const edit of edits) {
      if (typeof edit?.find !== 'string' || typeof edit.replace !== 'string') return { error: 'invalidThemeEdits' }
      css = editThemeCss(css, edit.find, edit.replace)
    }
  } catch {
    return { error: 'invalidThemeEdits' }
  }
  return css === theme.css ? {} : { themeProposal: { sourceId: theme.sourceId, beforeCss: theme.css, css } }
}

interface ReplyFields {
  reply?: unknown
  edits?: unknown
  replaceMarkdown?: unknown
  themeEdits?: unknown
  read?: unknown
  readDocument?: unknown
  capturePreview?: unknown
}

function replyFields(text: string): ReplyFields | undefined {
  const payload = text.match(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i)?.[1] ?? text
  if (!payload.startsWith('{')) return
  try { return JSON.parse(payload) }
  catch { return }
}

function proposedReply(text: string, value: ReplyFields | undefined, request: DocumentChatRequest, includedDocument: boolean): Reply {
  const sawDocument = includedDocument || undefined
  if (!value) return { reply: text, sawDocument }
  const document = includedDocument ? request.document : undefined
  let edits = value.edits
  if (value.replaceMarkdown !== undefined) {
    edits = document && document.scope !== 'viewport' && edits === undefined
      ? [{ find: document.markdown, replace: value.replaceMarkdown }]
      : null
  }
  const markdown = edits === undefined ? {} : documentProposal(edits, document)
  const theme = Object.hasOwn(value, 'themeEdits') ? themeProposal(value.themeEdits, request.theme) : {}
  const reply = typeof value.reply === 'string' ? value.reply.trim() || undefined : undefined
  const error = markdown.error ?? theme.error
  const capturePreview = !!request.previewDocumentId && value.capturePreview === true
  if (!reply && !markdown.proposal && !theme.themeProposal && !error && !capturePreview) return { reply: text, sawDocument }
  return { ...markdown, ...theme, reply, error, capturePreview, sawDocument }
}

export async function generateDocumentChatReply(
  settings: ChatSettings, history: DocumentChatTurn[], request: DocumentChatRequest,
  signal: AbortSignal, themeSystemPrompt?: string
): Promise<Reply> {
  const { document, theme, prompt } = request
  const sources: AssistantSources = { markdown: document?.markdown, themeCss: theme?.css, baseCss: theme?.baseCss }
  const availableSources = availableContext(sources)
  const instructions: ChatMessage = { role: 'system', content: documentChatInstructions(!!document, !!theme, !!request.previewDocumentId, themeSystemPrompt) }
  const historyBudget = chatInputBudget(settings, instructions.content)
  const timeout = AbortSignal.any([signal, AbortSignal.timeout(120_000)])

  async function complete(requested: readonly AssistantSource[]): Promise<{ text: string; includedDocument: boolean } | { error: Reply['error'] }> {
    const data = {
      request: prompt, availableContext: availableSources, base: theme?.base,
      previewAvailable: request.previewDocumentId ? true : undefined, documentScope: document?.scope
    }
    const supplied = fitContextSources(sources, requested, context => estimateChatTokens(JSON.stringify({ ...data, ...context })) <= historyBudget)
    if (document && requested.includes('markdown') && supplied.markdown === undefined) return { error: 'contextTooSmall' }
    const user: ChatMessage = {
      role: 'user', content: availableSources.length || request.previewDocumentId || requested.length
        ? JSON.stringify({ ...data, ...supplied }) : prompt
    }
    let remaining = historyBudget - estimateChatTokens(user.content)
    if (remaining < 0) return { error: 'contextTooSmall' }
    const messages: ChatMessage[] = []
    for (const turn of history.slice(-30).reverse()) {
      // Earlier replies may quote Markdown outside the excerpt selected for this turn.
      const reply = document?.scope === 'viewport' ? undefined : turn.reply
      const size = estimateChatTokens(turn.prompt) + (reply ? estimateChatTokens(reply) : 0)
      if (size > remaining) break
      remaining -= size
      if (reply) messages.push({ role: 'assistant', content: reply })
      messages.push({ role: 'user', content: turn.prompt })
    }
    const response = await requestCompletion(settings, [instructions, ...messages.reverse(), user], false, timeout)
    const trace = { wireBytes: 0, replyBytes: 0, assistantText: '' }
    for await (const payload of completionBody(response, false, trace)) {
      const text = completionText(settings.requestType, JSON.parse(payload))
      if (typeof text === 'string' && text.trim()) {
        return { text: text.trim(), includedDocument: supplied.markdown !== undefined }
      }
    }
    return { error: 'requestFailed' }
  }

  const requested = new Set<AssistantSource>()
  for (;;) {
    const completion = await complete(assistantSourceNames.filter(source => requested.has(source)))
    if ('error' in completion) return completion
    const fields = replyFields(completion.text)
    let reads = parseContextReads(fields?.read)
    if (!reads && fields?.read !== undefined) return { error: 'requestFailed' }
    const proposesDocumentEdit = fields?.replaceMarkdown !== undefined || (Array.isArray(fields?.edits) && fields.edits.length > 0)
    if (!reads && document && (fields?.readDocument === true ||
      (!requested.has('markdown') && proposesDocumentEdit))) reads = ['markdown']
    if (!reads) return proposedReply(completion.text, fields, request, completion.includedDocument)
    const missing = reads.filter(source => !requested.has(source))
    if (!missing.length) return { error: 'requestFailed' }
    for (const source of missing) requested.add(source)
  }
}
