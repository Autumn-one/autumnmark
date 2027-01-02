import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { ipcMain, type IpcMainEvent, type WebContents } from 'electron'
import log from 'electron-log'
import { isSamePathSync } from 'common/filesystem/paths'
import {
  chatDocumentTarget, maxDocumentChatPromptLength,
  type DocumentChat, type DocumentChatEffects, type DocumentChatHistoryEntry, type DocumentChatImage, type DocumentChatRequest,
  type DocumentChatTarget, type DocumentChatTurn
} from '@shared/documentChat'
import { maxDocumentChatMarkdownBytes } from '@shared/documentChatContext'
import { themeBases } from '@shared/localTheme'
import { themeCssIssue } from '@shared/themeCss'
import type Accessor from '../app/accessor'
import { AtomicJsonFile } from '../applicationState/atomicJsonFile'
import { UnsupportedStateVersion } from '../applicationState/codec'
import { WindowType } from '../windows/base'
import { requireModelWindow } from './aiModels'
import { captureDocumentChatPreview } from './documentChatCapture'
import { generateDocumentChatReply, describeDocumentChatFailure } from './documentChatModel'
import type { ChatSettings } from './openAi'

interface Archive {
  version: 1
  chats: DocumentChat[]
}

function isDocumentTarget(value: unknown): value is DocumentChatTarget {
  if (!value || typeof value !== 'object') return false
  const target = value as Partial<DocumentChatTarget>
  return typeof target.id === 'string' && typeof target.pathname === 'string' && typeof target.filename === 'string'
}

function sameDocumentTarget(a: DocumentChatTarget, b: DocumentChatTarget): boolean {
  return a.id === b.id || (!!a.pathname && !!b.pathname && isSamePathSync(a.pathname, b.pathname))
}

function parseArchive(value: unknown): Archive {
  const archive = value as Partial<Archive> | null
  if (archive?.version !== 1) throw new UnsupportedStateVersion('Unsupported chat history version')
  if (!Array.isArray(archive.chats) || archive.chats.some(chat => !chat ||
    typeof chat.id !== 'string' || typeof chat.title !== 'string' || !Number.isFinite(chat.updatedAt) ||
    (chat.target !== undefined && !isDocumentTarget(chat.target)) ||
    !Array.isArray(chat.turns) || chat.turns.some(turn => !turn || typeof turn.id !== 'string' || typeof turn.prompt !== 'string'))) {
    throw new Error('Invalid chat history')
  }
  return { version: 1, chats: archive.chats }
}

async function readDocumentChatImages(sender: WebContents, chatId: string, namespace: string, references: string[],
  signal: AbortSignal): Promise<DocumentChatImage[]> {
  if (sender.isDestroyed()) return []
  const ipc = sender.ipc
  const token = randomUUID()
  const wait = AbortSignal.any([signal, AbortSignal.timeout(15000)])
  const channel = 'mt::document-chat::images'
  let receive: ((event: IpcMainEvent, id: string, data: unknown) => void) | undefined
  let abort: (() => void) | undefined
  try {
    wait.throwIfAborted()
    const result = await new Promise<unknown>((resolve, reject) => {
      receive = (event, id, data) => {
        if (event.senderFrame === sender.mainFrame && id === token) resolve(data)
      }
      abort = () => reject(wait.reason)
      ipc.on(channel, receive)
      wait.addEventListener('abort', abort, { once: true })
      sender.send('mt::document-chat::read-images', token, chatId, namespace, references)
    })
    wait.throwIfAborted()
    if (!Array.isArray(result) || result.length > references.length) return []
    return references.flatMap(reference => {
      const match = result.find(item => item?.reference === reference)
      const url: unknown = match?.url
      return typeof url === 'string' && url.length <= 2 * 1024 ** 2 && url.startsWith('data:image/jpeg;base64,')
        ? [{ reference, url }] : []
    })
  } catch {
    signal.throwIfAborted()
    return []
  } finally {
    if (receive) ipc.removeListener(channel, receive)
    if (abort) wait.removeEventListener('abort', abort)
  }
}

export function registerDocumentChat(app: Accessor, savedSettings: (id: string) => Promise<ChatSettings>): void {
  const file = new AtomicJsonFile<Archive>(path.join(app.paths.userDataPath, 'document-chats.json'), parseArchive,
    () => ({ version: 1, chats: [] }))
  const inFlight = new Map<string, { senderId: number; controller: AbortController }>()
  const capturing = new Set<string>()
  let archive: Archive | undefined
  let writes = Promise.resolve()

  async function read(): Promise<Archive> {
    if (archive) return archive
    const result = await file.load()
    if (result.status === 'read-only-defaulted') throw new Error('Chat history is unavailable')
    archive ??= result.value
    return archive
  }

  function update<T extends DocumentChat | null>(id: string, change: (chat?: DocumentChat) => T): Promise<T> {
    const task = writes.then(async() => {
      const { chats } = await read()
      const chat = change(chats.find(item => item.id === id))
      const remaining = chats.filter(item => item.id !== id)
      const next: Archive = { version: 1, chats: chat ? [chat, ...remaining] : remaining }
      await file.write(next)
      archive = next
      return chat
    })
    writes = task.then(() => {}, () => {})
    return task
  }

  function notify(): void {
    for (const { win } of app.windowManager.getWindowsByType(WindowType.EDITOR)) {
      const window = win.browserWindow
      if (window && !window.isDestroyed()) window.webContents.send('mt::document-chat::changed')
    }
  }

  ipcMain.handle('mt::document-chat::list', async event => {
    requireModelWindow(app, event, WindowType.EDITOR)
    const { chats } = await read()
    return chats.map(({ id, title, updatedAt }) => ({ id, title, updatedAt })).sort((a, b) => b.updatedAt - a.updatedAt)
  })
  ipcMain.handle('mt::document-chat::read', async(event, id: string) => {
    requireModelWindow(app, event, WindowType.EDITOR)
    const { chats } = await read()
    const chat = chats.find(item => item.id === id)
    return chat ? { ...chat, inFlight: inFlight.has(id) } : null
  })
  ipcMain.handle('mt::document-chat::history', async(event, target?: Pick<DocumentChatTarget, 'id' | 'pathname'>) => {
    requireModelWindow(app, event, WindowType.EDITOR)
    if (target !== undefined && (typeof target?.id !== 'string' || typeof target.pathname !== 'string')) {
      throw new Error('invalidRequest')
    }
    const { chats } = await read()
    const entries: (DocumentChatHistoryEntry & { sortTime: number })[] = []
    for (const chat of chats) {
      for (const turn of [...chat.turns].reverse()) {
        const proposal = turn.proposal
        const effect = turn.effects?.markdown
        const reverted = effect === null
        if (!proposal || (!effect && !reverted && !proposal.applied)) continue
        const document = effect?.target ?? proposal.target
        if (target && document.id !== target.id && !isSamePathSync(document.pathname, target.pathname)) continue
        entries.push({ chatId: chat.id, turnId: turn.id, target: document, prompt: turn.prompt,
          changes: proposal.changes, reverted, appliedAt: turn.markdownAppliedAt, sortTime: turn.markdownAppliedAt ?? chat.updatedAt })
      }
    }
    return entries.sort((a, b) => b.sortTime - a.sortTime).map(({ sortTime: _sortTime, ...entry }) => entry)
  })
  ipcMain.handle('mt::document-chat::new', async event => {
    requireModelWindow(app, event, WindowType.EDITOR)
    const id = randomUUID()
    await update(id, () => ({ id, title: '', updatedAt: Date.now(), turns: [] }))
    notify()
    return id
  })
  ipcMain.handle('mt::document-chat::send', async(event, request: DocumentChatRequest) => {
    requireModelWindow(app, event, WindowType.EDITOR)
    if (!request || typeof request.chatId !== 'string' || typeof request.profileId !== 'string' ||
      typeof request.prompt !== 'string' || !request.prompt.trim() || request.prompt.length > maxDocumentChatPromptLength) {
      throw new Error('invalidRequest')
    }
    const { chatId, document, profileId, theme, previewDocumentId, imageNamespace } = request
    if (imageNamespace !== undefined && (typeof imageNamespace !== 'string' || !/^[a-f0-9]{8}$/.test(imageNamespace))) {
      throw new Error('invalidRequest')
    }
    if (previewDocumentId !== undefined && (typeof previewDocumentId !== 'string' || previewDocumentId.length > 120)) {
      throw new Error('invalidRequest')
    }
    if (document !== undefined && (!document || typeof document.markdown !== 'string' ||
      (document.scope !== undefined && document.scope !== 'viewport') ||
      typeof document.pathname !== 'string' || typeof document.id !== 'string' || typeof document.filename !== 'string')) {
      throw new Error('invalidRequest')
    }
    const { selection } = request
    if (selection !== undefined) {
      if (!selection || typeof selection.markdown !== 'string' || !selection.markdown.trim() ||
          selection.markdown.length > maxDocumentChatMarkdownBytes ||
          (selection.truncated !== undefined && typeof selection.truncated !== 'boolean')) throw new Error('invalidRequest')
      const { start, end, startLine, endLine } = selection
      if ((start !== undefined || end !== undefined) &&
        (start === undefined || end === undefined || !Number.isSafeInteger(start) || !Number.isSafeInteger(end) ||
          start < 0 || start >= end || !document || end > document.markdown.length ||
          document.markdown.slice(start, end) !== selection.markdown)) throw new Error('invalidRequest')
      if ((startLine !== undefined || endLine !== undefined) &&
        (startLine === undefined || endLine === undefined || !Number.isSafeInteger(startLine) ||
          !Number.isSafeInteger(endLine) || startLine < 1 || startLine > endLine)) throw new Error('invalidRequest')
    }
    if (theme !== undefined && (!theme || typeof theme.sourceId !== 'string' || theme.sourceId.length > 120 ||
      !themeBases.includes(theme.base) || typeof theme.css !== 'string' || !!themeCssIssue(theme.css) ||
      typeof theme.baseCss !== 'string' || theme.baseCss.length > 100_000)) {
      throw new Error('invalidRequest')
    }
    if (theme) {
      app.preferences.requireThemeAccess(theme.sourceId)
      app.preferences.requireThemeAccess(theme.base)
    }
    if (inFlight.has(chatId)) throw new Error('chatBusy')
    const prompt = request.prompt.trim()
    const turn: DocumentChatTurn = { id: randomUUID(), prompt, profileId }
    if (selection) {
      const { markdown, startLine, endLine, truncated } = selection
      turn.selection = { preview: markdown.replace(/\s+/g, ' ').trim().slice(0, 120), charCount: markdown.length, startLine, endLine, truncated }
    }
    const controller = new AbortController()
    inFlight.set(chatId, { senderId: event.sender.id, controller })
    try {
      const chat = await update(chatId, current => {
        if (!current) throw new Error('invalidRequest')
        const bound = chatDocumentTarget(current)
        if (bound && document && !sameDocumentTarget(bound, document)) {
          throw new Error('documentTargetMismatch')
        }
        return { ...current, profileId, title: current.title || prompt.split(/\r?\n/, 1)[0].slice(0, 80),
          updatedAt: Date.now(), turns: [...current.turns, turn] }
      })
      notify()
      let reply: Awaited<ReturnType<typeof generateDocumentChatReply>>
      const startedAt = Date.now()
      let diagnosed = false
      try {
        const settings = await savedSettings(profileId)
        const themeSystemPrompt = theme ? app.preferences.getItem<string>('themeSystemPrompt') : undefined
        reply = await generateDocumentChatReply(settings, chat.turns.slice(0, -1), { ...request, prompt },
          controller.signal, themeSystemPrompt, imageNamespace
            ? (references, signal) => readDocumentChatImages(event.sender, chatId, imageNamespace, references, signal) : undefined,
          diagnosis => { diagnosed = true; log.warn('Document chat request failed', diagnosis) })
        controller.signal.throwIfAborted()
      } catch (error) {
        if (controller.signal.aborted) reply = { error: 'cancelled' }
        else {
          if (error instanceof Error && error.message === 'configureFirst') reply = { error: 'configureFirst' }
          else {
            reply = { error: 'requestFailed' }
            if (!diagnosed) log.warn('Document chat request failed',
              describeDocumentChatFailure({ ...request, prompt }, chat.turns.length - 1, Date.now() - startedAt, 'unknown'))
          }
        }
      }
      const { capturePreview, sawDocument, ...answer } = reply
      const completed: DocumentChatTurn = {
        ...turn, ...answer, documentScope: sawDocument ? document?.scope ?? 'full' : undefined,
        ...(capturePreview && previewDocumentId ? { capture: { documentId: previewDocumentId } } : {})
      }
      const documentTarget: DocumentChatTarget | undefined = document
        ? { id: document.id, pathname: document.pathname, filename: document.filename }
        : undefined
      await update(chatId, current => {
        const base = current ?? chat
        const bound = chatDocumentTarget(base)
        let target = base.target
        if (documentTarget) {
          if (bound && sameDocumentTarget(bound, documentTarget)) target = documentTarget
          else if (!bound && (sawDocument || answer.proposal || (selection && answer.reply))) target = documentTarget
        }
        return { ...base, target, turns: base.turns.map(item => item.id === turn.id ? completed : item) }
      })
      return completed
    } finally {
      inFlight.delete(chatId)
      notify()
    }
  })
  ipcMain.handle('mt::document-chat::stop', (event, id: string) => {
    requireModelWindow(app, event, WindowType.EDITOR)
    const request = inFlight.get(id)
    if (request?.senderId === event.sender.id) request.controller.abort()
  })
  ipcMain.handle('mt::document-chat::capture', async(event, id: string, turnId: string) => {
    requireModelWindow(app, event, WindowType.EDITOR)
    const { chats } = await read()
    const capture = chats.find(chat => chat.id === id)?.turns.find(turn => turn.id === turnId)?.capture
    if (!capture || capture === 'failed' || capturing.has(turnId)) return
    capturing.add(turnId)
    try {
      const screenshot = await captureDocumentChatPreview(event.sender, capture.documentId).catch(() => undefined)
      await update(id, chat => {
        if (!chat) throw new Error('invalidRequest')
        const turns = chat.turns.map<DocumentChatTurn>(turn => turn.id === turnId
          ? { ...turn, capture: screenshot ? undefined : 'failed', screenshot }
          : turn)
        return { ...chat, turns }
      })
      notify()
    } finally {
      capturing.delete(turnId)
    }
  })
  ipcMain.handle('mt::document-chat::effects', async(event, id: string, turnId: string, patch: DocumentChatEffects) => {
    requireModelWindow(app, event, WindowType.EDITOR)
    await update(id, chat => {
      if (!chat?.turns.some(turn => turn.id === turnId)) throw new Error('invalidRequest')
      const turns = chat.turns.map(turn => {
        if (turn.id !== turnId) return turn
        const proposal = turn.proposal && patch.markdown !== undefined
          ? { ...turn.proposal, applied: patch.markdown !== null }
          : turn.proposal
        const markdownAppliedAt = patch.markdown ? turn.markdownAppliedAt ?? Date.now() : turn.markdownAppliedAt
        return { ...turn, proposal, markdownAppliedAt, effects: { ...turn.effects, ...patch } }
      })
      return { ...chat, turns }
    })
    notify()
  })
  ipcMain.handle('mt::document-chat::delete', async(event, id: string, turnId?: string) => {
    requireModelWindow(app, event, WindowType.EDITOR)
    await update(id, chat => {
      if (!chat) return null
      if (inFlight.has(id)) throw new Error('chatBusy')
      if (!turnId) return null
      const turns = chat.turns.filter(turn => turn.id !== turnId)
      return {
        ...chat,
        target: turns.length ? chat.target : undefined,
        title: turns[0]?.prompt.split(/\r?\n/, 1)[0].slice(0, 80) ?? '',
        turns
      }
    })
    notify()
  })
}
