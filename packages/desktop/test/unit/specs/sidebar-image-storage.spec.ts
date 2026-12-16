import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TreeFileNode, TreeFolderNode } from '@/components/sideBar/types'
import type { ContextMenuItem } from '@/contextMenu/popupMenu'
import { batchMediaTarget, documentMediaMenuItem } from '@/contextMenu/batchMedia'
import { showContextMenu, showRootContextMenu } from '@/contextMenu/sideBar'
import { convertImageStorage, scanImageStorage, scanMediaDocument } from '@/services/batchMedia'

const { popup, invoke, store } = vi.hoisted(() => ({
  popup: vi.fn(),
  invoke: vi.fn(),
  store: {
    tabs: [] as { id?: string; pathname: string; isSaved: boolean; readOnly?: boolean; markdown?: string }[],
    flushActiveEditor: vi.fn()
  }
}))

vi.mock('@/contextMenu/popupMenu', () => ({ popupContextMenu: popup }))
vi.mock('@/store/editor', () => ({ useEditorStore: () => store }))
vi.mock('@/store/preferences', () => ({}))
vi.mock('@/util/drawingPaths', () => ({}))
vi.mock('@/util/imageConversion', () => ({ imageFormats: ['png', 'jpeg', 'webp'] }))
vi.mock('@/util/embedImage', () => ({}))
vi.mock('@/util/video', () => ({}))
vi.mock('@/util/videoAttachments', () => ({}))
vi.mock('@/services/notification', () => ({ default: {} }))
vi.mock('@muyajs/core', () => ({ findLinkedDocumentMedia: () => [] }))

const point = { clientX: 5, clientY: 10 }
const folder: TreeFolderNode = {
  name: 'notes', pathname: '/notes', isFile: false, isDirectory: true, isMarkdown: false, files: [], folders: []
}
const file: TreeFileNode = {
  name: 'test.md', pathname: '/notes/test.md', isFile: true, isDirectory: false, isMarkdown: true
}

beforeEach(() => {
  vi.stubGlobal('electron', { ipcRenderer: { invoke } })
  vi.stubGlobal('fileUtils', { isSamePathSync: (a: string, b: string) => a === b })
})

afterEach(() => {
  store.tabs = []
  batchMediaTarget.value = null
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('media conversion actions', () => {
  it.each(['root', 'folder', 'file'])('offers one batch dialog for a %s without choosing a format or writing', async kind => {
    const target = kind === 'file' ? file : folder
    if (kind === 'root') showRootContextMenu(point, false, true, vi.fn(), vi.fn(), folder)
    else await showContextMenu(point, false, target)
    const items = popup.mock.lastCall?.[0] as ContextMenuItem[]
    const conversions = items.filter(item => /convert|embed/i.test(item.label ?? ''))
    expect(conversions.map(item => item.label)).toEqual(['Batch convert images and videos'])
    expect(conversions[0].enabled).toBe(true)
    conversions[0].click?.()
    expect(batchMediaTarget.value).toEqual({ scope: 'batch', pathname: target.pathname, isDirectory: target.isDirectory })
    expect(invoke).not.toHaveBeenCalled()
  })

  it('does not offer document conversion for other files', async() => {
    await showContextMenu(point, false, { ...file, isMarkdown: false, pathname: '/notes/other.txt' })
    const items = popup.mock.lastCall?.[0] as ContextMenuItem[]
    expect(items.some(item => item.id === 'convertBatchMedia')).toBe(false)
  })

  it('binds the dialog to one editable document and keeps an open dialog on its original target', () => {
    const tab = { id: 'one', filename: 'Untitled', pathname: '', readOnly: false }
    for (const blocked of [{ readOnly: true }, { modeChanging: true }]) {
      const item = documentMediaMenuItem({ ...tab, ...blocked })
      expect(item.enabled).toBe(false)
      item.click()
      expect(batchMediaTarget.value).toBeNull()
    }
    const item = documentMediaMenuItem(tab)
    expect(item.label).toBe('Convert images and videos')
    item.click()
    documentMediaMenuItem({ ...tab, id: 'two' }).click()
    expect(batchMediaTarget.value).toEqual({ scope: 'document', pathname: '', filename: 'Untitled', tabId: 'one' })
  })

  it('identifies untitled drafts by ID and requires a saved file only for storage conversion', async() => {
    store.tabs = [
      { id: 'other', pathname: '', markdown: 'unrelated', isSaved: false },
      { id: 'draft', pathname: '', markdown: 'current', isSaved: false }
    ]
    const doc = await scanMediaDocument([''], undefined, 'draft')
    expect(doc.origin).toEqual({ tabId: 'draft', markdown: 'current' })
    await expect(scanImageStorage([''], 'compact', 'draft')).rejects.toThrow('Save your changes')
    expect(invoke).not.toHaveBeenCalled()
  })

  it('never falls back to the disk file or a replacement tab after the targeted tab closes', async() => {
    store.tabs = [{ id: 'open', pathname: file.pathname, isSaved: true }]
    invoke.mockResolvedValueOnce({ compact: 0, base64: 1, hash: 'before', links: [] })
    const target = await scanImageStorage([file.pathname], 'compact', 'open')
    store.tabs[0].id = 'reopened'
    await expect(convertImageStorage(target, { image: true, video: false }, vi.fn(), vi.fn())).rejects.toThrow('changed')
    await expect(scanMediaDocument([file.pathname], undefined, 'open')).rejects.toThrow('changed')
    expect(invoke).toHaveBeenCalledOnce()
  })

  it.each([['base64', 2], ['compact', 3]] as const)('counts only images eligible for %s and checks the scanned disk hash', async(storage, expected) => {
    invoke.mockResolvedValueOnce({ compact: 2, base64: 3, hash: 'before', links: [] }).mockResolvedValueOnce('saved')
    const target = await scanImageStorage([file.pathname], storage)
    expect(target.embeddedCount).toBe(expected)
    expect(invoke).toHaveBeenCalledWith('mt::media::inspect-images', file.pathname)
    expect(await convertImageStorage(target, { image: true, video: false }, vi.fn(), vi.fn())).toBe(expected)
    expect(invoke).toHaveBeenLastCalledWith('mt::media::convert-images', file.pathname, storage, 'before', [])
  })

  it('skips drafts and rechecks aliases if a tab changes before confirmation', async() => {
    const alias = '/notes/alias.md'
    store.tabs = [{ pathname: alias, isSaved: false }]
    await expect(scanImageStorage([file.pathname, alias], 'base64')).rejects.toThrow('Save your changes')
    expect(invoke).not.toHaveBeenCalled()
    store.tabs[0].isSaved = true
    invoke.mockResolvedValueOnce({ compact: 1, base64: 0, hash: 'before', links: [] })
    const target = await scanImageStorage([file.pathname, alias], 'base64')
    expect(target.pathname).toBe(alias)
    store.tabs[0].readOnly = true
    await expect(convertImageStorage(target, { image: true, video: false }, vi.fn(), vi.fn())).rejects.toThrow('read-only')
    expect(invoke).toHaveBeenCalledOnce()
  })

  it('reports a concurrent disk change and never counts an unchanged document as saved', async() => {
    invoke.mockResolvedValueOnce({ compact: 1, base64: 0, hash: 'before', links: [] })
      .mockResolvedValueOnce('changed').mockResolvedValueOnce('unchanged')
    const target = await scanImageStorage([file.pathname], 'base64')
    await expect(convertImageStorage(target, { image: true, video: false }, vi.fn(), vi.fn())).rejects.toThrow('changed')
    expect(await convertImageStorage(target, { image: true, video: false }, vi.fn(), vi.fn())).toBe(0)
  })
})
