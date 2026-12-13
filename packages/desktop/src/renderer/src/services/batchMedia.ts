import { nextTick } from 'vue'
import { embeddedImageDestination, findLinkedDocumentMedia } from '@muyajs/core'
import { t } from '@/i18n'
import { getSessionActions, useEditorStore } from '@/store/editor'
import { usePreferencesStore } from '@/store/preferences'
import { embedVideo } from '@/util/video'
import { documentVideos } from '@/util/videoAttachments'
import { isDrawingReference } from '@/util/drawingPaths'
import { documentMediaSource, embedLinkedImage } from './pastedImages'
import type { SingleImageTarget } from '@/contextMenu/batchMedia'
import { withImageStorage } from '@shared/diskImage'
import type { EditMarkdown } from '@shared/markdownEdits'
import type { LinkedMedia } from '@shared/types/ipc'
import { imageInsertStorage } from '@shared/types/preferences'
import { externalImage, needsExternalImage, type ExternalTarget } from './imageDestinations'
import { findStoredDocumentMedia } from '@muyajs/core/clipboard/pastedImageSources'
import { convertStillImage, type ImageFormat } from '@/util/imageConversion'
import { embedImage } from '@/util/embedImage'

type ImageTarget = ImageFormat | ExternalTarget

function selectedMedia(markdown: string, pathname: string, target?: ImageTarget): LinkedMedia[] {
  if (!target) return findLinkedDocumentMedia(markdown).filter(item => !isDrawingReference(item.src))
  if (typeof target === 'object') {
    return findStoredDocumentMedia(markdown, 'referenced').filter(item =>
      item.kind === 'image' && !isDrawingReference(item.src) && needsExternalImage(item.src, pathname, target))
  }
  const prefix = `data:image/${target};`
  return findStoredDocumentMedia(markdown).filter(item =>
    item.kind === 'image' && !item.src.startsWith(prefix) && !isDrawingReference(item.src))
}
export type MediaSelection = Record<LinkedMedia['kind'], boolean>
export type MediaEditor = EditMarkdown
export type ImageStorage = 'base64' | 'compact'

export interface ImageStorageDocument {
  pathname: string
  paths: string[]
  tabId?: string
  storage: ImageStorage
  media: LinkedMedia[]
  embeddedCount: number
  hash: string
}

export interface MediaDocument {
  pathname: string
  aliases: string[]
  media: LinkedMedia[]
  target?: ImageTarget
  origin: { tabId: string; markdown: string } | { hash: string }
}

function openAlias(paths: string[], tabId?: string) {
  const { tabs } = useEditorStore()
  if (tabId) {
    const tab = tabs.find(file => file.id === tabId)
    if (!tab || !paths.includes(tab.pathname)) throw new Error(t('batchMedia.changed'))
    return tab
  }
  const open = tabs.filter(tab =>
    tab.pathname && paths.some(path => window.fileUtils.isSamePathSync(path, tab.pathname)))
  if (open.length > 1) throw new Error(t('batchMedia.changed'))
  return open[0]
}

// An open editor uses the same image URLs for both storage modes. Only the on-disk text
// identifies the actual encoding, so a draft must be saved before switching it.
function checkImageStorageTarget(paths: string[], tabId?: string) {
  const tab = openAlias(paths, tabId)
  if (tab?.readOnly) throw new Error(t('batchMedia.locked'))
  if (tab && (!tab.pathname || !tab.isSaved || tab.isPendingCreation || tab.largeFileEdits)) throw new Error(t('mediaConversion.unsaved'))
  if (tab && (tab.modeChanging || tab.largeFileSaving || tab.diskConflict || tab.diskMissing)) {
    throw new Error(t('batchMedia.changed'))
  }
  return tab?.pathname ?? paths[0]
}

export async function scanImageStorage(paths: string[], storage: ImageStorage, tabId?: string): Promise<ImageStorageDocument> {
  const pathname = checkImageStorageTarget(paths, tabId)
  const result = await window.electron.ipcRenderer.invoke('mt::media::inspect-images', pathname)
  const media = result.links.filter(item => !isDrawingReference(item.src))
  const embeddedCount = storage === 'base64' ? result.compact : result.base64
  return { pathname, paths, tabId, storage, media, embeddedCount, hash: result.hash }
}

export async function scanEmbeddedMedia(paths: string[], storage: ImageStorage, tabId?: string) {
  const tab = openAlias(paths, tabId)
  // A draft can accept new links in its normal insertion format without saving any pending text.
  if (tab && (!tab.isSaved || tab.isPendingCreation || !tab.pathname) &&
      imageInsertStorage[usePreferencesStore().imageInsertAction] === storage &&
      !findStoredDocumentMedia(tab.markdown).some(item => item.kind === 'image' && /^data:image\//i.test(item.src))) {
    return scanMediaDocument(paths, undefined, tabId)
  }
  return scanImageStorage(paths, storage, tabId)
}

export async function convertImageStorage(
  doc: ImageStorageDocument, selection: MediaSelection, edit: MediaEditor, report: (detail: string) => void
): Promise<number> {
  const store = useEditorStore()
  const activePath = store.currentFile?.pathname
  if (activePath && doc.paths.some(path => window.fileUtils.isSamePathSync(path, activePath))) {
    store.flushActiveEditor()
  }
  checkImageStorageTarget(doc.paths, doc.tabId)
  if (!selection.image || (!doc.embeddedCount && !doc.media.some(item => item.kind === 'image'))) {
    const videos = await scanMediaDocument(doc.paths, undefined, doc.tabId)
    if ('hash' in videos.origin && videos.origin.hash !== doc.hash) throw new Error(t('batchMedia.changed'))
    return convertMediaDocument(videos, { image: false, video: true }, edit, report)
  }
  const aliases = doc.paths.filter(path => path !== doc.pathname)
  const linked = doc.media.filter(item => selection[item.kind])
  const data = await prepareMedia(linked, { pathname: doc.pathname, aliases }, report)
  const edits = mediaEdits(linked, data)
  const count = doc.embeddedCount + edits.length
  if (!count) return 0
  checkImageStorageTarget(doc.paths, doc.tabId)
  const result = await window.electron.ipcRenderer.invoke('mt::media::convert-images', doc.pathname, doc.storage, doc.hash, edits)
  if (result === 'changed') throw new Error(t('batchMedia.changed'))
  return result === 'saved' ? count : 0
}

export async function scanMediaDocument(paths: string[], target?: ImageTarget, tabId?: string): Promise<MediaDocument> {
  const tab = openAlias(paths, tabId)
  const pathname = tab?.pathname ?? paths[0]
  if (typeof target === 'object' && target.mode === 'relative' && (!pathname || tab?.isPendingCreation))
    throw new Error(t('mediaConversion.unsaved'))
  const aliases = paths.filter(path => path !== pathname)
  if (tab) {
    const media = selectedMedia(tab.markdown, pathname, target)
    if (media.length && (tab.readOnly || tab.modeChanging)) throw new Error(t('batchMedia.locked'))
    return { pathname, aliases, media, target, origin: { tabId: tab.id, markdown: tab.markdown } }
  }
  const { markdown, hash } = await window.electron.ipcRenderer.invoke(
    'mt::media::read-document', pathname, usePreferencesStore().autoGuessEncoding
  )
  return { pathname, aliases, media: selectedMedia(markdown, pathname, target), target, origin: { hash } }
}

type MediaSource = Pick<MediaDocument, 'pathname' | 'aliases' | 'target'>

async function readMedia(media: Pick<LinkedMedia, 'src' | 'kind'>, doc: MediaSource) {
  const src = documentMediaSource(media.src)
  const absolute = /^(?:https?|file|data):/i.test(src) || window.path.isAbsolute(src)
  if (!absolute && !doc.pathname) throw new Error(t('mediaConversion.unsaved'))
  const paths = absolute ? [doc.pathname] : [doc.pathname, ...doc.aliases]
  for (const [index, path] of paths.entries()) {
    try {
      if (typeof doc.target === 'string') {
        const file = await convertStillImage(src, path, doc.target)
        return await embedImage(file, path)
      }
      if (media.kind === 'image') return await embedLinkedImage(media.src, path)
      return await embedVideo(absolute ? src : window.path.resolve(window.path.dirname(path), src))
    } catch (error) {
      if (index === paths.length - 1) throw error
    }
  }
  throw new Error('Missing document path')
}

export async function convertSingleImage(image: SingleImageTarget, target: ImageTarget | ImageStorage) {
  const store = useEditorStore()
  function checkTarget(path: string) {
    const tab = store.currentFile
    if (!tab || tab.id !== image.tabId || tab.pathname !== path || tab.readOnly || tab.modeChanging ||
        tab.largeFileSaving || tab.diskConflict || tab.diskMissing || !image.current()) throw new Error(t('batchMedia.changed'))
    return tab
  }

  let tab = checkTarget(image.pathname)
  if (typeof target === 'object' && target.mode === 'relative' && (!tab.pathname || tab.isPendingCreation)) {
    const result = await store.FILE_SAVE({ waitForResult: true })
    if (result?.status !== 'saved') throw new Error(t('mediaConversion.unsaved'))
    tab = checkTarget(tab.pathname)
  }
  const { pathname } = tab
  const storage = target === 'compact' || target === 'base64'
  const doc = { pathname, aliases: [], target: storage ? undefined : target }
  const original = await readMedia({ src: image.src, kind: 'image' }, doc)
  checkTarget(pathname)
  let value = original
  if (storage) {
    const staged = await embedImage(original, pathname, 0)
    value = withImageStorage(staged, target)
  } else if (typeof target === 'object') {
    value = await externalImage(original, pathname, [], target)
  }
  checkTarget(pathname)
  if (value !== image.src) image.apply(value.replace(/&/g, '&amp;'))
}

async function prepareMedia(sources: LinkedMedia[], doc: MediaSource, report: (detail: string) => void) {
  const data = { image: new Map<string, string>(), video: new Map<string, string>() }
  const attempted = { image: new Set<string>(), video: new Set<string>() }
  for (const media of sources) {
    if (attempted[media.kind].has(media.src)) continue
    attempted[media.kind].add(media.src)
    try {
      const original = await readMedia(media, doc)
      const value = typeof doc.target === 'object'
        ? await externalImage(original, doc.pathname, doc.aliases, doc.target)
        : original
      data[media.kind].set(media.src, value)
    } catch (error) {
      report((media.src.startsWith('data:') ? media.src.slice(0, media.src.indexOf(',') + 1) + '…' : media.src) +
        ' — ' + (error instanceof Error ? error.message : String(error)))
    }
  }
  return data
}

function mediaEdits(media: LinkedMedia[], data: Awaited<ReturnType<typeof prepareMedia>>) {
  return media.flatMap(item => {
    const value = data[item.kind].get(item.src)
    if (!value) return []
    const text = embeddedImageDestination(item, value.replace(/&/g, '&amp;'))
    return [{ start: item.start, end: item.end, text }]
  })
}

export async function convertMediaDocument(
  doc: MediaDocument,
  selection: MediaSelection,
  edit: MediaEditor,
  report: (detail: string) => void
): Promise<number> {
  const { pathname, origin } = doc
  const changed = () => new Error(t('batchMedia.changed'))
  // Uploads and local copies outlive the Markdown edit. Recheck the preview before starting them.
  if (typeof doc.target === 'object') {
    const paths = [pathname, ...doc.aliases]
    const tab = openAlias(paths, 'tabId' in origin ? origin.tabId : undefined)
    if ('hash' in origin) {
      if (tab) throw changed()
      const current = await window.electron.ipcRenderer.invoke(
        'mt::media::read-document', pathname, usePreferencesStore().autoGuessEncoding
      )
      if (current.hash !== origin.hash) throw changed()
    } else if (tab.markdown !== origin.markdown || tab.readOnly || tab.modeChanging || tab.diskConflict || tab.diskMissing) {
      throw changed()
    }
  }
  const sources = doc.media.filter(media => selection[media.kind])
  const data = await prepareMedia(sources, doc, report)
  const edits = mediaEdits(sources, data)
  const count = edits.length
  if (!count) return 0
  if ('hash' in origin) {
    const tab = openAlias([pathname, ...doc.aliases])
    if (tab) throw changed()
    const status = await window.electron.ipcRenderer.invoke(
      'mt::media::update-document', pathname, usePreferencesStore().autoGuessEncoding, origin.hash, edits
    )
    if (status !== 'saved') throw changed()
    return count
  }

  const store = useEditorStore()
  store.flushActiveEditor()
  const tab = openAlias([pathname], origin.tabId)
  if (tab.markdown !== origin.markdown || tab.readOnly || tab.modeChanging) throw changed()
  const wasSaved = !!pathname && tab.isSaved && !tab.isPendingCreation
  const previous = store.currentFile
  try {
    // Inactive tabs also need their editor's undo history and video attachment table.
    if (previous?.id !== tab.id) {
      store.UPDATE_CURRENT_FILE(tab)
      await nextTick()
    }
    if (store.currentFile?.id !== tab.id || tab.readOnly || tab.modeChanging || tab.pathname !== pathname) throw changed()
    const videos = documentVideos(tab.id)
    for (const [src, value] of data.video) data.video.set(src, videos.compactSource(value))
    edit(tab.id, markdown => {
      const live = selectedMedia(markdown, pathname, doc.target)
      const replacements = mediaEdits(live, data)
      if (replacements.length !== count) throw changed()
      return replacements
    })
    store.flushActiveEditor()
  } finally {
    if (previous && previous.id !== tab.id && store.currentFile?.id === tab.id && store.tabs.includes(previous)) {
      store.UPDATE_CURRENT_FILE(previous)
    }
  }
  if (wasSaved) {
    const result = await getSessionActions()?.save(tab.id)
    if (result?.status !== 'saved') throw new Error(t('batchMedia.saveFailed'))
  }
  return count
}
