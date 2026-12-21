import { EventEmitter } from 'node:events'
import { expect, it, vi } from 'vitest'
import { readTranslation, registerSelectionTranslation } from 'main_renderer/ipc/selectionTranslation'
import { translationPosition } from '@/components/editorWithTabs/translationTarget'
import type { TranslationRequest } from '@shared/selectionTranslation'

const handle = vi.hoisted(() => vi.fn())
vi.mock('electron', () => ({ ipcMain: { handle } }))
vi.mock('main_renderer/ipc/aiModels', () => ({ requireModelWindow: vi.fn() }))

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
  registerSelectionTranslation({} as Parameters<typeof registerSelectionTranslation>[0], settings)
  const handlers = Object.fromEntries(handle.mock.calls)
  const start = (id: string, text = 'hello') => handlers['mt::translation::start']({ sender },
    { id, text, language: 'en', profile: 'test' } satisfies TranslationRequest)
  const cancel = handlers['mt::translation::cancel']
  const fetcher = vi.fn(async() => Response.json({ choices: [{ message: { content: 'Hi' } }] }))
  vi.stubGlobal('fetch', fetcher)
  try {
    await expect(start('empty', ' ')).rejects.toThrow('invalidRequest')
    await start('long', 'x'.repeat(6001))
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
