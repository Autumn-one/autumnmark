import { locateSelectionInMarkdown } from '@shared/editorSelection'
import { contentSha256 } from 'common/filesystem'
import type { DocumentChatImage, DocumentChatRequest, DocumentChatTurn } from '@shared/documentChat'
import { editThemeCss } from '@shared/themeCss'
import { chatInputBudget, documentChatInstructions, estimateChatTokens, selectionPayload } from '@shared/documentChatContext'
import { chatImageReferences, maxDocumentChatImages } from '@shared/documentChatImages'
import { assistantSourceNames, availableContext, fitContextSources, parseContextReads, type AssistantSource, type AssistantSources } from './assistantContext'
import { completionBody } from './completionBody'
import { completionText, requestCompletion, type ChatMessage, type ChatSettings } from './openAi'

const estimatedImageTokens = 768

type Reply = Pick<DocumentChatTurn, 'reply' | 'proposal' | 'themeProposal' | 'error'> & {
  capturePreview?: boolean
  sawDocument?: boolean
}

function documentProposal(edits: unknown, document: DocumentChatRequest['document'], selection: DocumentChatRequest['selection'], includedDocument: boolean): Pick<Reply, 'proposal' | 'error'> {
  if (Array.isArray(edits) && edits.length === 0) return {}
  if (!document || !Array.isArray(edits) || edits.length > 100) return { error: 'invalidEdits' }
  const { markdown, id, pathname, filename } = document
  const target = { id, pathname, filename }
  const anchor = selection?.start !== undefined
    ? (markdown.slice(selection.start, selection.end) === selection.markdown ? selection.start : undefined)
    : selection && locateSelectionInMarkdown(markdown, selection.markdown)?.start
  const references = [...chatImageReferences(markdown)]
  const knownReferences = new Set(references.map(reference => reference[0]))
  const changes: NonNullable<Reply['proposal']>['changes'] = []
  for (const edit of edits) {
    if (typeof edit?.find !== 'string' || typeof edit.replace !== 'string' || (!edit.find && markdown)) {
      return { error: 'invalidEdits' }
    }
    const local = selection && anchor !== undefined ? selection.markdown.indexOf(edit.find) : -1
    let start: number
    if (!edit.find) {
      if (!includedDocument || document.scope === 'viewport' || edits.length !== 1) return { error: 'invalidEdits' }
      start = 0
    } else if (selection && anchor !== undefined && local >= 0) {
      if (selection.markdown.indexOf(edit.find, local + 1) !== -1) return { error: 'invalidEdits' }
      start = anchor + local
    } else {
      start = markdown.indexOf(edit.find)
      if (!includedDocument || start === -1 || markdown.indexOf(edit.find, start + 1) !== -1) return { error: 'invalidEdits' }
    }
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
  readImages?: unknown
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
  const markdown = edits === undefined ? {} : documentProposal(edits, request.document, request.selection, includedDocument)
  const theme = Object.hasOwn(value, 'themeEdits') ? themeProposal(value.themeEdits, request.theme) : {}
  const reply = typeof value.reply === 'string' ? value.reply.trim() || undefined : undefined
  const error = markdown.error ?? theme.error
  const capturePreview = !!request.previewDocumentId && value.capturePreview === true
  if (!reply && !markdown.proposal && !theme.themeProposal && !error && !capturePreview) return { reply: text, sawDocument }
  return { ...markdown, ...theme, reply, error, capturePreview, sawDocument }
}

export type DocumentChatFailurePhase = 'initial' | 'readDocument' | 'readImages'
export interface DocumentChatFailureDiagnosis {
  reason: 'http' | 'timeout' | 'network' | 'parseOrEmpty' | 'invalidReads' | 'unknown'
  phase: DocumentChatFailurePhase
  httpStatus?: number
  documentScope?: 'full' | 'viewport'
  promptLength: number
  selectionLength: number
  historyCount: number
  elapsedMs: number
}

export function describeDocumentChatFailure(
  request: Pick<DocumentChatRequest, 'prompt' | 'selection' | 'document'>, historyCount: number, elapsedMs: number,
  reason: DocumentChatFailureDiagnosis['reason'], phase: DocumentChatFailurePhase = 'initial', httpStatus?: number
): DocumentChatFailureDiagnosis {
  const { document, prompt, selection } = request
  return {
    reason, phase, ...(httpStatus === undefined ? {} : { httpStatus }),
    ...(document ? { documentScope: document.scope ?? 'full' } : {}),
    promptLength: prompt.length, selectionLength: selection?.markdown.length ?? 0, historyCount, elapsedMs
  }
}

export async function generateDocumentChatReply(
  settings: ChatSettings, history: DocumentChatTurn[], request: DocumentChatRequest,
  signal: AbortSignal, themeSystemPrompt?: string,
  loadImages?: (references: string[], signal: AbortSignal) => Promise<DocumentChatImage[]>,
  diagnose?: (diagnosis: DocumentChatFailureDiagnosis) => void
): Promise<Reply> {
  const { document, theme, prompt, selection } = request
  const sources: AssistantSources = { markdown: document?.markdown, themeCss: theme?.css, baseCss: theme?.baseCss }
  const availableSources = availableContext(sources)
  const imagePrefix = 'autumnmark-image:' + request.imageNamespace + '-'
  const selectedReferences = new Set([...chatImageReferences(selection?.markdown ?? '')].map(match => match[0]))
  const references = new Set([...chatImageReferences(document?.markdown ?? '')]
    .map(match => match[0]).filter(reference => reference.startsWith(imagePrefix)))
  for (const ref of selectedReferences) {
    if (ref.startsWith(imagePrefix)) references.add(ref)
  }
  const imageInputAvailable = !!loadImages && !!settings.inputTypes?.includes('image') && references.size > 0
  let imageRead: { references: string[]; images: DocumentChatImage[] } | undefined
  const instructions: ChatMessage = { role: 'system', content: documentChatInstructions(!!document, !!theme, !!request.previewDocumentId, themeSystemPrompt, !!selection) }
  const historyBudget = chatInputBudget(settings, instructions.content)
  const timeout = AbortSignal.any([signal, AbortSignal.timeout(120_000)])
  const startedAt = Date.now()
  let phase: DocumentChatFailurePhase = 'initial'
  const report = (reason: DocumentChatFailureDiagnosis['reason'], httpStatus?: number) =>
    diagnose?.(describeDocumentChatFailure(request, history.length, Date.now() - startedAt, reason, phase, httpStatus))
  // The provider's message may echo a URL or a document excerpt, so only its status code is kept.
  const httpStatusOf = (error: unknown): number | undefined => {
    const match = error instanceof Error && /^HTTP (\d{3})$/.exec(error.message)
    return match ? Number(match[1]) : undefined
  }
  const failureOf = (error: unknown): { error: Reply['error'] } => {
    const httpStatus = httpStatusOf(error)
    if (httpStatus !== undefined) report('http', httpStatus)
    else if (timeout.aborted || (error instanceof Error && error.name === 'TimeoutError')) report('timeout')
    else report('network')
    return { error: 'requestFailed' }
  }

  async function complete(requested: readonly AssistantSource[]): Promise<{ text: string; includedDocument: boolean } | { error: Reply['error'] }> {
    const data = {
      request: prompt, selection: selectionPayload(selection), availableContext: availableSources, base: theme?.base,
      previewAvailable: request.previewDocumentId ? true : undefined, documentScope: document?.scope,
      imageInputAvailable: document || selection ? imageInputAvailable : undefined
    }
    const supplied = fitContextSources(sources, requested, context => estimateChatTokens(JSON.stringify({ ...data, ...context })) <= historyBudget)
    if (document && requested.includes('markdown') && supplied.markdown === undefined) return { error: 'contextTooSmall' }
    const metadata = { ...data, ...supplied }
    const responses = settings.requestType === 'responses'
    const imageBudget = historyBudget - estimateChatTokens(JSON.stringify({ ...metadata, unavailableImages: imageRead?.references }))
    const images = imageRead?.images.slice(0, Math.max(0, Math.floor(imageBudget / estimatedImageTokens))) ?? []
    const unavailableImages = imageRead?.references.filter(reference => !images.some(image => image.reference === reference))
    const text = selection || availableSources.length || request.previewDocumentId || requested.length || imageRead
      ? JSON.stringify({ ...metadata, unavailableImages: unavailableImages?.length ? unavailableImages : undefined }) : prompt
    let remaining = historyBudget - estimateChatTokens(text) - images.length * estimatedImageTokens
    if (remaining < 0) return { error: 'contextTooSmall' }
    const textPart = responses ? 'input_text' : 'text'
    const user = { role: 'user', content: images.length ? [
      { type: textPart, text },
      ...images.flatMap(({ reference, url }) => [
        { type: textPart, text: 'Image for ' + reference },
        responses ? { type: 'input_image', image_url: url, detail: 'auto' }
          : { type: 'image_url', image_url: { url, detail: 'auto' } }
      ])
    ] : text }
    const messages: ChatMessage[] = []
    for (const turn of history.slice(-30).reverse()) {
      // A failed turn carries no answer, so replaying its prompt would ask the model an orphaned question.
      if (turn.error && !turn.reply) continue
      // Earlier replies may quote Markdown outside the excerpt selected for this turn.
      const reply = document?.scope === 'viewport' ? undefined : turn.reply
      const size = estimateChatTokens(turn.prompt) + (reply ? estimateChatTokens(reply) : 0)
      if (size > remaining) break
      remaining -= size
      if (reply) messages.push({ role: 'assistant', content: reply })
      messages.push({ role: 'user', content: turn.prompt })
    }
    try {
      const response = await requestCompletion(settings, [instructions, ...messages.reverse(), user], false, timeout)
      const trace = { wireBytes: 0, replyBytes: 0, assistantText: '' }
      for await (const payload of completionBody(response, false, trace)) {
        let parsed: unknown
        try { parsed = JSON.parse(payload) }
        catch { report('parseOrEmpty'); return { error: 'requestFailed' } }
        const text = completionText(settings.requestType, parsed as Parameters<typeof completionText>[1])
        if (typeof text === 'string' && text.trim()) {
          return { text: text.trim(), includedDocument: supplied.markdown !== undefined }
        }
      }
    } catch (error) {
      if (signal.aborted) throw error
      return failureOf(error)
    }
    report('parseOrEmpty')
    return { error: 'requestFailed' }
  }

  const requested = new Set<AssistantSource>()
  for (;;) {
    const completion = await complete(assistantSourceNames.filter(source => requested.has(source)))
    if ('error' in completion) return completion
    const fields = replyFields(completion.text)
    if (fields?.readImages !== undefined) {
      const input = fields.readImages
      if (imageRead || !Array.isArray(input) || !input.length || input.length > maxDocumentChatImages ||
        !input.every(item => typeof item === 'string' && /^autumnmark-image:[a-f0-9]{8}-\d{1,8}-[a-f0-9]{8}$/.test(item))) {
        report('invalidReads')
        return { error: 'requestFailed' }
      }
      if (document && !completion.includedDocument && !input.every(ref => selectedReferences.has(ref))) {
        requested.add('markdown')
        phase = 'readDocument'
        continue
      }
      const reads = [...new Set<string>(input)]
      const known = reads.filter(reference => references.has(reference))
      phase = 'readImages'
      let images: DocumentChatImage[]
      try { images = imageInputAvailable && known.length ? await loadImages(known, timeout) : [] }
      catch (error) {
        if (signal.aborted) throw error
        return failureOf(error)
      }
      imageRead = { references: reads, images }
      continue
    }
    let reads = parseContextReads(fields?.read)
    if (!reads && fields?.read !== undefined) {
      report('invalidReads')
      return { error: 'requestFailed' }
    }
    const proposesDocumentEdit = fields?.replaceMarkdown !== undefined || (Array.isArray(fields?.edits) && fields.edits.length > 0)
    if (!reads && document && selection && proposesDocumentEdit && fields?.readDocument !== true &&
        fields?.replaceMarkdown === undefined && !completion.includedDocument) {
      const answer = proposedReply(completion.text, fields, request, false)
      if (answer.error !== 'invalidEdits') return answer
    }
    if (!reads && document && (fields?.readDocument === true ||
      (!requested.has('markdown') && proposesDocumentEdit))) reads = ['markdown']
    if (!reads) return proposedReply(completion.text, fields, request, completion.includedDocument)
    const missing = reads.filter(source => !requested.has(source))
    if (!missing.length) {
      report('invalidReads')
      return { error: 'requestFailed' }
    }
    for (const source of missing) {
      requested.add(source)
      if (source === 'markdown') phase = 'readDocument'
    }
  }
}
