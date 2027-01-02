import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, effectScope, nextTick, reactive, ref, watch } from 'vue'
import { useDocumentChatScope } from '@/components/sideBar/useDocumentChatScope'
import type { DocumentChatSnapshot, DocumentChatTarget } from '@shared/documentChat'
import type { IFileState } from '@shared/types/files'

function setup() {
  const file = reactive({ id: 'a', pathname: '/a.md', filename: 'a.md', markdown: 'abc', bufferedMemory: true } as IFileState)
  const target = ref<DocumentChatTarget>({ ...file })
  const currentId = ref('a')
  const visible = ref(true)
  const loading = ref(false)
  const maximumBudget = ref(10)
  const promptBytes = ref(0)
  const read = vi.fn(async(_target: DocumentChatTarget, limit: number): Promise<DocumentChatSnapshot | null | undefined> =>
    file.markdown.length > limit ? null : { markdown: file.markdown })
  const state = useDocumentChatScope({
    target: computed(() => visible.value ? target.value : undefined),
    tab: computed(() => file),
    budget: computed(() => Math.max(0, maximumBudget.value - promptBytes.value)),
    maximumBudget,
    currentId: () => currentId.value,
    loading: () => loading.value,
    editable: () => !file.readOnly,
    read
  })
  return { ...state, file, target, currentId, visible, loading, maximumBudget, promptBytes, read }
}

describe('document chat scope hint', () => {
  let scope: ReturnType<typeof effectScope>
  let chat: ReturnType<typeof setup>

  beforeEach(async() => {
    vi.useFakeTimers()
    scope = effectScope()
    scope.run(() => { chat = setup() })
    await vi.advanceTimersByTimeAsync(0)
  })

  afterEach(() => {
    scope.stop()
    vi.useRealTimers()
  })

  it('only suggests opening an oversized document when it is inactive', () => {
    chat.file.bufferedMemory = false
    chat.promptBytes.value = 8
    expect(chat.documentScope.value).toBe('oversized')
    chat.currentId.value = 'b'
    expect(chat.documentScope.value).toBe('open')
  })

  it('keeps the hint stable during buffered edits and gates sending across both size thresholds', async() => {
    const { documentScope, waitingForScope, file, read } = chat
    expect(documentScope.value).toBe('full')
    const changes: string[] = []
    scope.run(() => watch(documentScope, value => { changes.push(String(value)) }))
    file.markdown = 'abcdefghijk'
    await vi.advanceTimersByTimeAsync(60)
    expect(waitingForScope.value).toBe(true)
    file.bufferedContentRevision = 1
    await vi.advanceTimersByTimeAsync(60)
    file.largeFileEdits = 'patch'
    await vi.advanceTimersByTimeAsync(60)
    file.largeFileVersion = '2'
    await vi.advanceTimersByTimeAsync(99)
    expect(read).toHaveBeenCalledTimes(1)
    expect(changes).toEqual([])
    await vi.advanceTimersByTimeAsync(1)
    expect(waitingForScope.value).toBe(false)
    expect(documentScope.value).toBe('viewport')
    file.markdown = 'short'
    await nextTick()
    expect(waitingForScope.value).toBe(true)
    expect(documentScope.value).toBe('viewport')
    await vi.advanceTimersByTimeAsync(100)
    expect(waitingForScope.value).toBe(false)
    expect(changes).toEqual(['viewport', 'full'])
  })

  it('reuses exact sizes for selection changes but never skips pending content changes', async() => {
    const { file, maximumBudget, read, documentScope, waitingForScope } = chat
    maximumBudget.value = 2
    await nextTick()
    expect(documentScope.value).toBe('viewport')
    expect(waitingForScope.value).toBe(false)
    maximumBudget.value = 8
    await vi.advanceTimersByTimeAsync(100)
    expect(documentScope.value).toBe('full')
    expect(read).toHaveBeenCalledTimes(1)
    file.markdown = 'abcdefghijkl'
    await vi.advanceTimersByTimeAsync(40)
    maximumBudget.value = 6
    await nextTick()
    expect(waitingForScope.value).toBe(true)
    await vi.advanceTimersByTimeAsync(100)
    expect(documentScope.value).toBe('viewport')
    maximumBudget.value = 4
    await vi.advanceTimersByTimeAsync(100)
    maximumBudget.value = 6
    await vi.advanceTimersByTimeAsync(100)
    expect(read).toHaveBeenCalledTimes(2)
    maximumBudget.value = 12
    await nextTick()
    expect(documentScope.value).toBe('viewport')
    expect(waitingForScope.value).toBe(true)
    await vi.advanceTimersByTimeAsync(100)
    expect(documentScope.value).toBe('full')
  })

  it('ignores equivalent target objects and unrelated tab switches, and keeps the hint on rename', async() => {
    const { target, file, read, currentId, documentScope } = chat
    currentId.value = 'b'
    await vi.advanceTimersByTimeAsync(100)
    read.mockClear()
    target.value = { ...target.value }
    currentId.value = 'c'
    await vi.advanceTimersByTimeAsync(100)
    expect(read).not.toHaveBeenCalled()
    file.pathname = '/renamed.md'
    await nextTick()
    expect(documentScope.value).toBe('full')
    await vi.advanceTimersByTimeAsync(100)
    expect(read).toHaveBeenCalledTimes(1)
  })

  it('discards a late read after switching documents and reads the new tab without a timer', async() => {
    const { file, target, currentId, read, documentScope, waitingForScope } = chat
    let resolveOld!: (value: null) => void
    read.mockReturnValueOnce(new Promise<null>(resolve => { resolveOld = resolve }))
    file.markdown = 'edited'
    await vi.advanceTimersByTimeAsync(100)
    expect(waitingForScope.value).toBe(true)
    file.id = 'b'
    file.pathname = '/b.md'
    target.value = { ...file }
    currentId.value = 'b'
    await nextTick()
    expect(documentScope.value).toBe('loading')
    await vi.advanceTimersByTimeAsync(0)
    expect(documentScope.value).toBe('full')
    resolveOld(null)
    await vi.advanceTimersByTimeAsync(0)
    expect(documentScope.value).toBe('full')
    expect(waitingForScope.value).toBe(false)
  })

  it('recovers from read errors and allows messages with no document budget', async() => {
    const { read, refreshScope, documentScope, waitingForScope, maximumBudget, promptBytes } = chat
    read.mockRejectedValueOnce(new Error('read failed'))
    refreshScope()
    await vi.advanceTimersByTimeAsync(100)
    expect(documentScope.value).toBe('unavailable')
    maximumBudget.value = 9
    await nextTick()
    expect(documentScope.value).toBe('unavailable')
    expect(waitingForScope.value).toBe(true)
    promptBytes.value = 9
    expect(waitingForScope.value).toBe(false)
    await vi.advanceTimersByTimeAsync(100)
    promptBytes.value = 0
    expect(documentScope.value).toBe('full')
  })

  it('cancels a scheduled read while hidden and waits for the active editor to open', async() => {
    const { file, visible, loading, read, documentScope } = chat
    file.markdown = 'changed'
    await nextTick()
    visible.value = false
    await vi.advanceTimersByTimeAsync(100)
    expect(documentScope.value).toBeUndefined()
    loading.value = true
    visible.value = true
    await vi.advanceTimersByTimeAsync(100)
    expect(documentScope.value).toBe('loading')
    expect(read).toHaveBeenCalledTimes(1)
    loading.value = false
    await vi.advanceTimersByTimeAsync(0)
    expect(documentScope.value).toBe('full')
  })
})
