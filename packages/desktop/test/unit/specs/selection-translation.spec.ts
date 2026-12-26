import { EventEmitter } from 'node:events'
import { expect, it, vi } from 'vitest'
import { readTranslation, registerSelectionTranslation } from 'main_renderer/ipc/selectionTranslation'
import { translationPosition } from '@/components/editorWithTabs/translationTarget'
import { detectSource, resolveTarget, translationPlan, type TranslationRequest } from '@shared/selectionTranslation'

const handle = vi.hoisted(() => vi.fn())
vi.mock('electron', () => ({ ipcMain: { handle } }))
vi.mock('main_renderer/ipc/aiModels', () => ({ requireModelWindow: vi.fn() }))

it.each(['system', 'memory'] as const)('keeps indented long fences out of %s', service => {
  for (const marker of ['~~~~', '````']) {
    const text = ['Hello', '  ' + marker + 'js', '  ' + marker.slice(1), '  let x = 1', '  ' + marker, 'End'].join('\r\n')
    const { segments } = translationPlan(text, service)
    expect(segments.map(s => s.text).join('')).toBe(text)
    expect(segments.filter(s => s.translate).map(s => s.text)).toEqual(['Hello', 'End'])
  }
})

function stream(...records: string[]) {
  const bytes = new TextEncoder().encode(records.map(record => 'data: ' + record + '\r\n\r\n').join(''))
  return new Response(new ReadableStream({
    start(controller) {
      for (const byte of bytes) controller.enqueue(Uint8Array.of(byte))
      controller.close()
    }
  }), { headers: { 'content-type': 'text/event-stream' } })
}

it('decodes split UTF-8, excludes reasoning and rejects truncated output', async() => {
  const output: string[] = []
  const append = (text: string) => output.push(text)
  const chat = '{"choices":[{"delta":{"reasoning_content":"hidden","content":"好"}}]}'
  await readTranslation(stream(chat, '[DONE]'), 'chat-completions', append)
  await readTranslation(stream('{"type":"response.reasoning_text.delta","delta":"hidden"}',
    '{"type":"response.output_text.delta","delta":"呀"}', '{"type":"response.completed"}'), 'responses', append)
  await readTranslation(Response.json({ choices: [{ message: { content: '!' } }] }), 'chat-completions', append)
  expect(output).toEqual(['好', '呀', '!'])
  await expect(readTranslation(stream(chat), 'chat-completions', append)).rejects.toThrow('invalidReply')
  await expect(readTranslation(stream('{"type":"response.failed"}'), 'responses', append)).rejects.toThrow()
})

it('isolates requests by window and ignores stale cancellation and completion', async() => {
  const send = vi.fn()
  const sender = Object.assign(new EventEmitter(), { id: 1, send, isDestroyed: () => false })
  const settings = vi.fn(async() => ({ baseUrl: 'https://example.invalid', model: 'test', key: '',
    requestType: 'chat-completions' as const, reasoningEffort: '', contextSize: null, outputSize: null }))
  registerSelectionTranslation({ preferences: { getItem: (key: string) => key === 'translationEnabled' ? true : '' } } as unknown as Parameters<typeof registerSelectionTranslation>[0], settings)
  const handlers = Object.fromEntries(handle.mock.calls)
  const start = (id: string, text = 'hello') => handlers['mt::translation::start']({ sender },
    { id, text, language: 'zh-CN', source: 'en', profile: 'test', service: 'ai', confirmed: true,
      endpoint: 'https://example.invalid', model: 'test' } satisfies TranslationRequest)
  const cancel = handlers['mt::translation::cancel']
  const fetcher = vi.fn(async() => Response.json({ choices: [{ message: { content: 'Hi' } }] }))
  vi.stubGlobal('fetch', fetcher)
  try {
    await expect(start('empty', ' ')).rejects.toThrow('invalidRequest')
    await start('long', 'x'.repeat(24001))
    expect(send).toHaveBeenCalledWith('mt::translation::event', { id: 'long', type: 'error', code: 'tooLong' })
    expect(settings).not.toHaveBeenCalled()
    send.mockClear()
    const first = start('first')
    const second = start('second')
    cancel({ sender }, 'first')
    cancel({ sender: { id: 2 } }, 'second')
    await Promise.all([first, second])
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(send.mock.calls.map(call => call[1])).toEqual([
      { id: 'second', type: 'delta', text: 'Hi' }, { id: 'second', type: 'done' }
    ])
    const last = start('last')
    cancel({ sender }, 'last')
    await last
    expect(send).toHaveBeenCalledTimes(2)
    expect(sender.listenerCount('destroyed')).toBe(0)
    await handlers['mt::translation::start']({ sender }, {
      id: 'word', text: 'Hello ', source: 'en', language: 'zh-CN', profile: 'test', service: 'ai', lookup: true,
      confirmed: true, endpoint: 'https://example.invalid', model: 'test'
    })
    expect(fetcher).toHaveBeenLastCalledWith(expect.any(String), expect.objectContaining({
      body: expect.stringContaining('"role":"user","content":"Hello"')
    }))
  } finally {
    vi.unstubAllGlobals()
  }
})

it('flips above a low selection and stays within the viewport', () => {
  expect(translationPosition({ left: 700, top: 500, bottom: 520 }, 370, 200, 800, 600))
    .toEqual({ left: '422px', top: '292px' })
  expect(translationPosition({ left: -1, top: 10, bottom: 30 }, 370, 200, 800, 600))
    .toEqual({ left: '8px', top: '38px' })
})

it('resolves direction from prose while honoring explicit languages', () => {
  expect(resolveTarget(detectSource('Hello'), 'auto', 'en')).toBe('zh-CN')
  expect(resolveTarget(detectSource('An English sentence'), 'auto', 'zh-TW')).toBe('zh-TW')
  expect(resolveTarget(detectSource('这是 Markdown 文本'), 'auto', 'zh-CN')).toBe('en')
  expect(resolveTarget(detectSource('繁體中文'), 'auto', 'en')).toBe('en')
  expect(resolveTarget(detectSource('这是中文'), 'ja', 'en')).toBe('ja')
  expect(resolveTarget(detectSource('Bonjour le monde'), 'auto', 'de')).toBe('de')
  expect(detectSource('こんにちは世界')).toBe('ja')
  expect(detectSource('안녕하세요')).toBe('ko')
})

it('preserves machine translation boundaries and byte limits without breaking Unicode', () => {
  const value = '你好😀'.repeat(100) + ' [name](https://example.org) $x+y$ ' + '\x60code\x60'
  const plan = translationPlan(value, 'memory')
  expect(plan.segments.map(item => item.text).join('')).toBe(value)
  expect(plan.count).toBeGreaterThan(2)
  for (const part of plan.segments.filter(item => item.translate)) {
    expect(Buffer.byteLength(part.text)).toBeLessThanOrEqual(450)
    expect(part.text).not.toMatch(/example|code|x\+y|\p{Surrogate}/u)
  }
  expect(translationPlan('a'.repeat(2001), 'memory').tooLong).toBe(true)
  expect(translationPlan('a'.repeat(6001), 'ai').count).toBe(2)
})

it('requires confirmation and routes anonymous requests only to MyMemory with safe errors', async() => {
  const settings = vi.fn()
  const sender = Object.assign(new EventEmitter(), { id: 2, send: vi.fn(), isDestroyed: () => false })
  registerSelectionTranslation({ preferences: { getItem: () => true } } as unknown as Parameters<typeof registerSelectionTranslation>[0], settings)
  const start = Object.fromEntries(handle.mock.calls)['mt::translation::start']
  const request = { id: 'memory', profile: '', service: 'memory', source: 'en', language: 'zh-CN', text: 'Hello' }
  const fetcher = vi.fn(async(_url: URL) => Response.json({ responseStatus: 200, responseData: { translatedText: '好' } }))
  vi.stubGlobal('fetch', fetcher)
  try {
    await expect(start({ sender }, request)).rejects.toThrow('invalidRequest')
    expect(fetcher).not.toHaveBeenCalled()
    await start({ sender }, { ...request, confirmed: true })
    expect(fetcher.mock.calls[0][0].origin).toBe('https://api.mymemory.translated.net')
    expect(sender.send.mock.calls[0][1].text).toBe('好')
    expect(settings).not.toHaveBeenCalled()
    for (const [status, code] of [[401, 'auth'], [429, 'rateLimit'], [504, 'timeout']] as const) {
      fetcher.mockResolvedValueOnce(new Response('private', { status }))
      await start({ sender }, { ...request, confirmed: true })
      expect(sender.send.mock.calls.at(-1)?.[1]).toEqual({ id: 'memory', type: 'error', code })
    }
  } finally {
    vi.unstubAllGlobals()
  }
})

it('keeps protected text local and destroys an on-device translator after cancellation', async() => {
  const destroy = vi.fn()
  const controller = new AbortController()
  const translate = vi.fn(async(text: string) => {
    controller.abort()
    return text
  })
  vi.stubGlobal('Translator', {
    availability: async() => 'available',
    create: async() => ({ translate, destroy })
  })
  try {
    const { systemAvailability, systemTranslation } = await import('@/components/editorWithTabs/systemTranslation')
    expect(await systemAvailability('en', 'zh-CN')).toBe('available')
    const plan = translationPlan('Hello \x60private\x60 world', 'system')
    await expect(systemTranslation('en', 'zh-CN', plan, controller.signal, vi.fn())).rejects.toThrow()
    expect(translate.mock.calls).toHaveLength(1)
    expect(translate.mock.calls[0][0]).toBe('Hello')
    expect(destroy).toHaveBeenCalledOnce()
  } finally {
    vi.unstubAllGlobals()
  }
})
