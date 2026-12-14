import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TreeFileNode, TreeFolderNode } from '@/components/sideBar/types'
import type { ContextMenuItem } from '@/contextMenu/popupMenu'
import { batchMediaTarget } from '@/contextMenu/batchMedia'
import { showContextMenu, showRootContextMenu } from '@/contextMenu/sideBar'
import { convertImageStorage, scanImageStorage } from '@/services/batchMedia'

const { popup, invoke, store } = vi.hoisted(() => ({
  popup: vi.fn(),
  invoke: vi.fn(),
  store: {
    tabs: [] as { pathname: string; isSaved: boolean; readOnly?: boolean }[],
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
vi.mock('@muyajs/core', () => ({}))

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

describe('sidebar image storage actions', () => {
  it.each(['root', 'folder', 'file'])('opens the conversion dialog for a %s without writing during selection', async kind => {
    const target = kind === 'file' ? file : folder
    if (kind === 'root') showRootContextMenu(point, false, true, vi.fn(), vi.fn(), folder)
    else await showContextMenu(point, false, target)
    const items = popup.mock.lastCall?.[0] as ContextMenuItem[]
    for (const storage of ['base64', 'compact'] as const) {
      const item = items.find(item => item.id === (storage === 'base64' ? 'convertToBase64' : 'convertToCompact'))
      expect(item?.enabled).toBe(true)
      item?.click?.()
      expect(batchMediaTarget.value).toEqual({ pathname: target.pathname, isDirectory: target.isDirectory, storage })
      batchMediaTarget.value = null
    }
    expect(invoke).not.toHaveBeenCalled()
  })

  it('does not offer document conversion for other files', async() => {
    await showContextMenu(point, false, { ...file, isMarkdown: false, pathname: '/notes/other.txt' })
    const items = popup.mock.lastCall?.[0] as ContextMenuItem[]
    expect(items.some(item => item.id === 'convertToBase64' || item.id === 'convertToCompact')).toBe(false)
  })

  it.each([['base64', 2], ['compact', 3]] as const)('counts only images eligible for %s and checks the scanned disk hash', async(storage, expected) => {
    invoke.mockResolvedValueOnce({ compact: 2, base64: 3, hash: 'before' }).mockResolvedValueOnce('saved')
    const target = await scanImageStorage([file.pathname], storage)
    expect(target.count).toBe(expected)
    expect(invoke).toHaveBeenCalledWith('mt::media::inspect-images', file.pathname)
    expect(await convertImageStorage(target)).toBe(expected)
    expect(invoke).toHaveBeenLastCalledWith('mt::media::convert-images', file.pathname, storage, 'before')
  })

  it('skips drafts and rechecks aliases if a tab changes before confirmation', async() => {
    const alias = '/notes/alias.md'
    store.tabs = [{ pathname: alias, isSaved: false }]
    await expect(scanImageStorage([file.pathname, alias], 'base64')).rejects.toThrow('Save your changes')
    expect(invoke).not.toHaveBeenCalled()
    store.tabs[0].isSaved = true
    invoke.mockResolvedValueOnce({ compact: 1, base64: 0, hash: 'before' })
    const target = await scanImageStorage([file.pathname, alias], 'base64')
    expect(target.pathname).toBe(alias)
    store.tabs[0].readOnly = true
    await expect(convertImageStorage(target)).rejects.toThrow('read-only')
    expect(invoke).toHaveBeenCalledOnce()
  })

  it('reports a concurrent disk change and never counts an unchanged document as saved', async() => {
    invoke.mockResolvedValueOnce({ compact: 1, base64: 0, hash: 'before' })
      .mockResolvedValueOnce('changed').mockResolvedValueOnce('unchanged')
    const target = await scanImageStorage([file.pathname], 'base64')
    await expect(convertImageStorage(target)).rejects.toThrow('changed')
    expect(await convertImageStorage(target)).toBe(0)
  })
})
