// @vitest-environment node
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { chatDocumentTarget, type DocumentChat, type DocumentChatRequest, type DocumentChatTurn } from '@shared/documentChat'

type IpcHandler = (event: unknown, ...args: unknown[]) => unknown

const handlers = new Map<string, IpcHandler>()
const logWarn = vi.fn()

vi.mock('electron', () => ({
  BrowserWindow: {
    fromWebContents: () => ({ id: 1 })
  },
  ipcMain: {
    handle: (channel: string, handler: IpcHandler) => {
      handlers.set(channel, handler)
    }
  }
}))

vi.mock('electron-log', () => ({ default: { warn: (...args: unknown[]) => logWarn(...args), error: vi.fn(), info: vi.fn() } }))

import { contentSha256 } from 'common/filesystem'
import { generateDocumentChatReply, type DocumentChatFailureDiagnosis } from 'main_renderer/ipc/documentChatModel'
import { registerDocumentChat } from 'main_renderer/ipc/documentChat'
import { WindowType } from 'main_renderer/windows/base'

describe('document chat first-document lock', () => {
  let root = ''
  let server: Server | undefined
  let baseUrl = ''
  const receivedPrompts: string[] = []
  const contexts: Record<string, unknown>[] = []

  beforeEach(async() => {
    handlers.clear()
    receivedPrompts.length = 0
    contexts.length = 0
    root = mkdtempSync(path.join(tmpdir(), 'autumnmark-doc-chat-lock-'))
    server = createServer(async(req, res) => {
      let body = ''
      for await (const part of req) body += part
      const { messages } = JSON.parse(body) as { messages: { role: string; content: string }[] }
      const last = messages.at(-1)?.content ?? ''
      const raw: string = Array.isArray(last) ? last[0].text : last
      const context = raw.startsWith('{') ? JSON.parse(raw) as { request: string; markdown?: string } : { request: raw }
      receivedPrompts.push(context.request)
      contexts.push(context)
      let content = 'General answer'
      if (context.request === 'rewrite') {
        content = JSON.stringify({ reply: 'Done', edits: [{ find: 'same', replace: 'new' }] })
      } else if (context.request === 'picture' && contexts.length === 1) {
        content = JSON.stringify({ readImages: ['autumnmark-image:abcdef12-1-12345678'] })
      } else if (context.request === 'review') {
        content = context.markdown === undefined
          ? JSON.stringify({ read: ['markdown'] })
          : 'Reviewed your document.'
      } else if (context.request === 'edit') {
        content = context.markdown === undefined
          ? JSON.stringify({ read: ['markdown'] })
          : JSON.stringify({ reply: 'Updated heading.', edits: [{ find: '# Doc 1', replace: '# Doc 1 Edited' }] })
      } else if (context.request === 'edit-doc-2') {
        content = context.markdown === undefined
          ? JSON.stringify({ read: ['markdown'] })
          : JSON.stringify({ reply: 'Updated doc 2.', edits: [{ find: '# Doc 2', replace: '# Doc 2 Edited' }] })
      }
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify({ choices: [{ message: { content } }] }))
    })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`

    const fakeSender = { id: 1, send: vi.fn() }
    const fakeWin = {
      type: WindowType.EDITOR,
      browserWindow: { isDestroyed: () => false, webContents: fakeSender }
    }
    const fakeApp = {
      paths: { userDataPath: root },
      preferences: { getItem: () => '' },
      windowManager: {
        get: () => fakeWin,
        getWindowsByType: () => [{ id: 1, win: fakeWin }]
      }
    }
    registerDocumentChat(fakeApp as never, async(id: string) => {
      if (id === 'broken') throw new Error('keyring unavailable SECRET_KEY_PATH')
      return {
        baseUrl,
        key: '',
        model: 'test-model',
        requestType: 'chat-completions',
        reasoningEffort: '',
        contextSize: null,
        outputSize: null
      }
    })
  })

  afterEach(() => {
    server?.closeAllConnections()
    server?.close()
    server = undefined
    rmSync(root, { recursive: true, force: true })
  })

  const fakeEvent = {
    sender: { id: 1, mainFrame: 'main' },
    senderFrame: 'main'
  }
  const invoke = async<T>(channel: string, ...args: unknown[]): Promise<T> => {
    const handler = handlers.get(channel)
    if (!handler) throw new Error(`Missing handler ${channel}`)
    return await handler(fakeEvent, ...args) as T
  }

  const document = { id: 'd', pathname: '/note.md', filename: 'note.md', markdown: 'same\nsame' }
  const selection = { markdown: 'same', start: 5, end: 9, startLine: 2, endLine: 2 }

  it('anchors a first-round rewrite to the selected occurrence and persists its target and summary', async() => {
    const chatId = await invoke<string>('mt::document-chat::new')
    const request = { chatId, profileId: 'p', prompt: 'rewrite', document, selection }
    await invoke('mt::document-chat::send', request)
    expect(contexts).toEqual([expect.objectContaining({ selection: { markdown: 'same', startLine: 2, endLine: 2 } })])
    expect(contexts[0]).not.toHaveProperty('markdown')
    const stored = await invoke<DocumentChat>('mt::document-chat::read', chatId)
    expect(stored.target?.id).toBe('d')
    expect(stored.turns[0]).toMatchObject({
      selection: { preview: 'same', charCount: 4 },
      proposal: { baseHash: contentSha256(document.markdown), changes: [{ start: 5, end: 9, text: 'new' }] }
    })
    for (const invalid of [{ end: 10 }, { start: 3 }, { startLine: 0 }, { markdown: ' ' }]) {
      await expect(invoke('mt::document-chat::send', { ...request, selection: { ...selection, ...invalid } })).rejects.toThrow('invalidRequest')
    }
  })

  it('allows immediate answers and optional context reads', async() => {
    const chatId = await invoke<string>('mt::document-chat::new')
    const request = { chatId, profileId: 'p', prompt: 'explain', document, selection }
    await invoke('mt::document-chat::send', request)
    expect((await invoke<DocumentChat>('mt::document-chat::read', chatId)).target?.id).toBe('d')
    await invoke('mt::document-chat::send', { ...request, prompt: 'review' })
    expect(contexts.map(context => context.markdown)).toEqual([undefined, undefined, document.markdown])
  })

  it('loads a selected image without first requesting the entire document', async() => {
    const reference = 'autumnmark-image:abcdef12-1-12345678'
    const load = vi.fn(async() => [{ reference, url: 'data:image/jpeg;base64,QUJD' }])
    const answer = await generateDocumentChatReply({
      baseUrl, key: '', model: 'test', requestType: 'chat-completions', reasoningEffort: '', inputTypes: ['image'],
      contextSize: null, outputSize: null
    }, [], {
      chatId: 'c', profileId: 'p', prompt: 'picture', imageNamespace: 'abcdef12',
      document: { ...document, markdown: reference }, selection: { markdown: reference }
    }, new AbortController().signal, undefined, load)
    expect(answer.reply).toBe('General answer')
    expect(load).toHaveBeenCalledWith([reference], expect.anything())
    expect(contexts.map(context => context.markdown)).toEqual([undefined, undefined])
  })

  it('infers legacy bound targets from the earliest turn proposal or effect', () => {
    const target = { id: 'tab-1', pathname: '/tmp/1.md', filename: '1.md' }
    const legacy: DocumentChat = {
      id: 'chat-1',
      title: 'Old chat',
      updatedAt: 1,
      turns: [
        { id: 't1', prompt: 'hi', reply: 'hello' },
        { id: 't2', prompt: 'edit', proposal: { target, baseHash: 'abc', changes: [] } }
      ]
    }
    expect(chatDocumentTarget(legacy)).toEqual(target)
  })

  it('locks a conversation to the first document the model actually sees and rejects switching to another document', async() => {
    const doc1 = { id: 'tab-1', pathname: path.join(root, '1.md'), filename: '1.md', markdown: '# Doc 1\n' }
    const doc2 = { id: 'tab-2', pathname: path.join(root, '2.md'), filename: '2.md', markdown: '# Doc 2\n' }
    const chatId = await invoke<string>('mt::document-chat::new')

    // Turn 1 answers without reading the document, so the conversation stays unbound.
    await invoke('mt::document-chat::send', {
      chatId, profileId: 'p1', prompt: 'hello', document: doc1
    } satisfies DocumentChatRequest)
    let stored = await invoke<DocumentChat>('mt::document-chat::read', chatId)
    expect(stored.target).toBeUndefined()

    // Turn 2 reads doc1 without editing yet; this locks the conversation to doc1.
    await invoke('mt::document-chat::send', {
      chatId, profileId: 'p1', prompt: 'review', document: doc1
    } satisfies DocumentChatRequest)
    stored = await invoke<DocumentChat>('mt::document-chat::read', chatId)
    expect(stored.target).toEqual({ id: doc1.id, pathname: doc1.pathname, filename: doc1.filename })

    // Turn 3 trying to send doc2 into the same conversation is rejected.
    await expect(invoke('mt::document-chat::send', {
      chatId, profileId: 'p1', prompt: 'edit-doc-2', document: doc2
    } satisfies DocumentChatRequest)).rejects.toThrow('documentTargetMismatch')

    // Turn 3 targeting doc1 (even reopened under a new tab id with the same path) succeeds.
    const reopenedDoc1 = { ...doc1, id: 'tab-1-reopened' }
    const turn = await invoke<{ proposal?: { target: { pathname: string } } }>('mt::document-chat::send', {
      chatId, profileId: 'p1', prompt: 'edit', document: reopenedDoc1
    } satisfies DocumentChatRequest)
    expect(turn.proposal?.target.pathname).toBe(doc1.pathname)
    stored = await invoke<DocumentChat>('mt::document-chat::read', chatId)
    expect(stored.target?.id).toBe('tab-1-reopened')

    // Deleting every turn resets the bound target.
    for (const item of stored.turns) {
      await invoke('mt::document-chat::delete', chatId, item.id)
    }
    const cleared = await invoke<DocumentChat>('mt::document-chat::read', chatId)
    expect(cleared.target).toBeUndefined()
  })

  it('sends only the selection first and reads the viewport on demand for a small selection in a large document', async() => {
    const contexts: Record<string, unknown>[] = []
    const scoped = createServer(async(req, res) => {
      let body = ''
      for await (const part of req) body += part
      const { messages } = JSON.parse(body) as { messages: { role: string; content: string }[] }
      const raw = messages.at(-1)?.content ?? ''
      const context = raw.startsWith('{') ? JSON.parse(raw) as Record<string, unknown> : { request: raw }
      contexts.push(context)
      const response = context.markdown === undefined ? { read: ['markdown'] } : { reply: 'Explained.' }
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(response) } }] }))
    })
    scoped.listen(0, '127.0.0.1')
    await once(scoped, 'listening')
    const scopedBase = `http://127.0.0.1:${(scoped.address() as AddressInfo).port}/v1`
    try {
      const large = '段落一\n\n'.repeat(2_000)
      const document = { id: 'large', pathname: '/large.txt', filename: 'large.txt', markdown: large, scope: 'viewport' as const }
      const selection = { markdown: '近朱者赤', start: 1200, end: 1204 }
      const answer = await generateDocumentChatReply({
        baseUrl: scopedBase, key: '', model: 'test', requestType: 'chat-completions', reasoningEffort: '', inputTypes: [],
        contextSize: null, outputSize: null
      }, [], { chatId: 'c', profileId: 'p', prompt: '选中的内容是什么意思？', document, selection, imageNamespace: 'abcdef12' },
      new AbortController().signal)
      expect(answer.reply).toBe('Explained.')
      expect(contexts).toHaveLength(2)
      expect(contexts[0]).not.toHaveProperty('markdown')
      expect(contexts[0].selection).toEqual({ markdown: '近朱者赤', startLine: undefined, endLine: undefined, truncated: undefined })
      expect(contexts[0].documentScope).toBe('viewport')
      expect(contexts[1].markdown).toBe(large)
    } finally {
      scoped.closeAllConnections()
      scoped.close()
    }
  })

  it('drops failed turns without a reply from the replayed history', async() => {
    const requests: { role: string; content: string }[][] = []
    const replay = createServer(async(req, res) => {
      let body = ''
      for await (const part of req) body += part
      const { messages } = JSON.parse(body) as { messages: { role: string; content: string }[] }
      requests.push(messages)
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify({ choices: [{ message: { content: 'General answer' } }] }))
    })
    replay.listen(0, '127.0.0.1')
    await once(replay, 'listening')
    try {
      const history: DocumentChatTurn[] = [
        { id: 't1', prompt: '正常提问', reply: '正常回复' },
        { id: 't2', prompt: '已回答的失败', error: 'requestFailed', reply: '部分回复' },
        { id: 't3', prompt: '选中的内容是什么意思？', error: 'requestFailed', selection: { preview: '近朱者赤', charCount: 4 } }
      ]
      await generateDocumentChatReply({
        baseUrl: `http://127.0.0.1:${(replay.address() as AddressInfo).port}/v1`, key: '', model: 'test',
        requestType: 'chat-completions', reasoningEffort: '', inputTypes: [], contextSize: null, outputSize: null
      }, history, { chatId: 'c', profileId: 'p', prompt: '重试一下' }, new AbortController().signal)
      expect(requests).toHaveLength(1)
      expect(requests[0].slice(1).map(message => message.content)).toEqual([
        '正常提问', '正常回复', '已回答的失败', '部分回复', '重试一下'
      ])
      expect(requests[0].map(message => message.content)).not.toContain('选中的内容是什么意思？')
    } finally {
      replay.closeAllConnections()
      replay.close()
    }
  })

  it('classifies request failures without recording document or endpoint details', async() => {
    const diagnoses: DocumentChatFailureDiagnosis[] = []
    const diagnose = (diagnosis: DocumentChatFailureDiagnosis) => { diagnoses.push(diagnosis) }
    const settings = { key: '', model: 'test', requestType: 'chat-completions' as const, reasoningEffort: '',
      inputTypes: [], contextSize: null, outputSize: null }
    const request = { chatId: 'c', profileId: 'p', prompt: 'q', selection: { markdown: '近朱者赤', start: 0, end: 4 },
      document: { id: 'd', pathname: '/private/secret.txt', filename: 'secret.txt', markdown: 'x'.repeat(200_000) } }
    const scenarios = [
      { status: 500, reply: undefined, reason: 'http', detail: 500 },
      { status: 200, reply: undefined, reason: 'parseOrEmpty', detail: undefined },
      { status: 200, reply: JSON.stringify({ read: ['themeCss'] }), reason: 'invalidReads', detail: undefined }
    ] as const
    for (const scenario of scenarios) {
      diagnoses.length = 0
      const server = createServer(async(req, res) => {
        res.statusCode = scenario.status
        res.setHeader('content-type', 'application/json')
        res.end(scenario.reply === undefined ? '{}' : JSON.stringify({ choices: [{ message: { content: scenario.reply } }] }))
      })
      server.listen(0, '127.0.0.1')
      await once(server, 'listening')
      try {
        const answer = await generateDocumentChatReply({ ...settings, baseUrl: `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1` },
          [], request, new AbortController().signal, undefined, undefined, diagnose)
        expect(answer).toEqual({ error: 'requestFailed' })
        expect(diagnoses).toHaveLength(1)
        expect(diagnoses[0]).toMatchObject({ reason: scenario.reason, documentScope: 'full', promptLength: 1, selectionLength: 4, historyCount: 0 })
        expect(diagnoses[0]).toHaveProperty('phase')
        expect(diagnoses[0]).toHaveProperty('elapsedMs')
        if (scenario.detail !== undefined) expect(diagnoses[0]).toHaveProperty('httpStatus', scenario.detail)
        const serialized = JSON.stringify(diagnoses[0])
        for (const secret of ['secret.txt', 'private', '127.0.0.1', '近朱者赤', 'xxxx', 'HTTP ']) expect(serialized).not.toContain(secret)
      } finally {
        server.closeAllConnections()
        server.close()
      }
    }
  })

  it('classifies malformed JSON as a parse failure and a hanging server as a timeout', async() => {
    const diagnoses: DocumentChatFailureDiagnosis[] = []
    const diagnose = (diagnosis: DocumentChatFailureDiagnosis) => { diagnoses.push(diagnosis) }
    const settings = { baseUrl: '', key: '', model: 'test', requestType: 'chat-completions' as const, reasoningEffort: '',
      inputTypes: [], contextSize: null, outputSize: null }
    const request = { chatId: 'c', profileId: 'p', prompt: 'q' }

    const malformed = createServer(async(_req, res) => {
      res.setHeader('content-type', 'application/json')
      res.end('{"choices": [ Broken SECRET_PAYLOAD')
    })
    malformed.listen(0, '127.0.0.1')
    await once(malformed, 'listening')
    try {
      const answer = await generateDocumentChatReply({ ...settings, baseUrl: `http://127.0.0.1:${(malformed.address() as AddressInfo).port}/v1` },
        [], request, new AbortController().signal, undefined, undefined, diagnose)
      expect(answer).toEqual({ error: 'requestFailed' })
      expect(diagnoses).toHaveLength(1)
      expect(diagnoses[0]).toMatchObject({ reason: 'parseOrEmpty', phase: 'initial' })
      expect(diagnoses[0]).not.toHaveProperty('documentScope')
      expect(JSON.stringify(diagnoses[0])).not.toContain('SECRET_PAYLOAD')
    } finally {
      malformed.closeAllConnections()
      malformed.close()
    }

    diagnoses.length = 0
    const hanging = createServer(() => {})
    hanging.listen(0, '127.0.0.1')
    await once(hanging, 'listening')
    const realTimeout = AbortSignal.timeout
    AbortSignal.timeout = milliseconds => realTimeout(Math.min(milliseconds, 50))
    try {
      const controller = new AbortController()
      const answer = await generateDocumentChatReply({ ...settings, baseUrl: `http://127.0.0.1:${(hanging.address() as AddressInfo).port}/v1` },
        [], request, controller.signal, undefined, undefined, diagnose)
      expect(answer).toEqual({ error: 'requestFailed' })
      expect(controller.signal.aborted).toBe(false)
      expect(diagnoses).toHaveLength(1)
      expect(diagnoses[0]).toMatchObject({ reason: 'timeout' })
    } finally {
      AbortSignal.timeout = realTimeout
      hanging.closeAllConnections()
      hanging.close()
    }
  })

  it('logs an undiagnosed exception from settings loading without leaking its message or naming a document scope', async() => {
    logWarn.mockClear()
    const chatId = await invoke<string>('mt::document-chat::new')
    const turn = await invoke<{ error?: string }>('mt::document-chat::send', { chatId, profileId: 'broken', prompt: 'hello' })
    expect(turn.error).toBe('requestFailed')
    expect(logWarn).toHaveBeenCalledTimes(1)
    const [message, diagnosis] = logWarn.mock.calls[0] as [string, Record<string, unknown>]
    expect(message).toBe('Document chat request failed')
    expect(diagnosis).toMatchObject({ reason: 'unknown' })
    expect(diagnosis).not.toHaveProperty('documentScope')
    expect(JSON.stringify(diagnosis)).not.toContain('SECRET_KEY_PATH')
  })

  it('reports an image loader failure in the readImages phase without its message', async() => {
    const diagnoses: DocumentChatFailureDiagnosis[] = []
    const reference = 'autumnmark-image:abcdef12-1-12345678'
    const server = createServer(async(req, res) => {
      let body = ''
      for await (const part of req) body += part
      const { messages } = JSON.parse(body) as { messages: { content: string }[] }
      const context = JSON.parse(messages.at(-1)?.content ?? '{}') as { readImages?: string[] }
      const content = context.readImages ? 'done' : JSON.stringify({ readImages: [reference] })
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify({ choices: [{ message: { content } }] }))
    })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    try {
      const answer = await generateDocumentChatReply({
        baseUrl: `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`, key: '', model: 'test', requestType: 'chat-completions',
        reasoningEffort: '', inputTypes: ['image'], contextSize: null, outputSize: null
      }, [], { chatId: 'c', profileId: 'p', prompt: 'picture', imageNamespace: 'abcdef12',
        document: { id: 'd', pathname: '/l.md', filename: 'l.md', markdown: '![x](' + reference + ')' },
        selection: { markdown: '![x](' + reference + ')' } }, new AbortController().signal, undefined,
      async() => { throw new Error('renderer gone SECRET_IMAGE') }, diagnosis => { diagnoses.push(diagnosis) })
      expect(answer).toEqual({ error: 'requestFailed' })
      expect(diagnoses).toHaveLength(1)
      expect(diagnoses[0]).toMatchObject({ reason: 'network', phase: 'readImages' })
      expect(JSON.stringify(diagnoses[0])).not.toContain('SECRET_IMAGE')
    } finally {
      server.closeAllConnections()
      server.close()
    }
  })
})
