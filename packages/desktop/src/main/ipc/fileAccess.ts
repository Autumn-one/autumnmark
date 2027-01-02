import type { IpcMainInvokeEvent, WebContents } from 'electron'
import { lstat, realpath } from 'node:fs/promises'
import path from 'node:path'
import { isChildOfDirectory, isNetworkOrDevicePath } from 'common/filesystem/paths'
import { isDrawingPath } from '@shared/drawing'
import { mimeFromImagePath, videoMime } from '@shared/embeddedImage'

export interface FileScope {
  projects: string[]
  documents: string[]
  userData: string
  imageFolder: string
  imageRelativeDirectoryName: string
  imageRelativeDirectoryBase: string
  cliScript?: string
  settings: boolean
  editor: boolean
}

type Access = 'project' | 'read' | 'save' | 'asset' | 'directory' | 'stat' | 'themes' | 'executable'
const grants = new WeakMap<WebContents, Map<string, 'read' | 'save'>>()
const denied = 'File access denied'
const grantKey = (name: string) => process.platform === 'win32' ? name.toLowerCase() : name
const same = (a: string, b: string) => path.relative(a, b) === ''
const media = (file: string) => !!(mimeFromImagePath(file) || videoMime(path.extname(file)))

// Resolve the existing prefix even for a new nested asset directory. A dangling link
// is an existing entry, so a failed realpath must never treat it as a new filename.
async function canonical(file: string): Promise<string> {
  if (typeof file !== 'string' || !path.isAbsolute(file) || isNetworkOrDevicePath(file)) throw new Error(denied)
  let current = path.resolve(file)
  const missing: string[] = []
  for (;;) {
    const entry = await lstat(current).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== 'ENOENT') throw error
    })
    if (entry) {
      const resolved = await realpath(current)
      if (isNetworkOrDevicePath(resolved)) throw new Error(denied)
      return path.join(resolved, ...missing)
    }
    const parent = path.dirname(current)
    if (current === parent) throw new Error(denied)
    missing.unshift(path.basename(current))
    current = parent
  }
}

export async function grantSelectedFile(sender: WebContents, file: string, mode: 'read' | 'save'): Promise<void> {
  const target = grantKey(await canonical(file))
  if (sender.isDestroyed()) return
  let files = grants.get(sender)
  if (!files) {
    files = new Map()
    grants.set(sender, files)
    sender.once('destroyed', () => { grants.delete(sender) })
  }
  files.delete(target)
  files.set(target, mode)
  if (files.size > 128) {
    const oldest = files.keys().next().value
    if (oldest) files.delete(oldest)
  }
}

export async function isDialogSave(sender: WebContents, file: string) {
  const target = await canonical(file)
  return grants.get(sender)?.get(grantKey(target)) === 'save'
}

function assetDirectories(scope: FileScope) {
  const expand = (template: string, name: string) => template.replace(/\$\{filename\}/g, () => name)
  const roots = [expand(scope.imageFolder, '')]
  for (const document of scope.documents) {
    const { dir, name } = path.parse(document)
    roots.push(dir, expand(scope.imageFolder, name))
    const project = scope.imageRelativeDirectoryBase === 'folder'
      ? scope.projects.find(root => isChildOfDirectory(root, document)) : undefined
    const base = project ?? dir
    const relative = expand(scope.imageRelativeDirectoryName, name)
    const folder = path.join(base, relative)
    // A subdirectory already inherits the base's checks, including its symlink boundary.
    if (relative && !path.isAbsolute(relative) && !isChildOfDirectory(base, folder)) roots.push(folder)
  }
  return roots.filter(root => path.isAbsolute(root))
}

async function within(file: string, target: string, roots: string[], allowRoot = false) {
  let matched = false
  for (const root of roots) {
    if (!path.isAbsolute(root) || (!isChildOfDirectory(root, file) && !(allowRoot && same(root, file)))) continue
    matched = true
    const base = await canonical(root)
    if (isChildOfDirectory(base, target) || (allowRoot && same(base, target))) return true
  }
  if (matched) throw new Error(denied)
  return false
}

export async function authorizeFile(event: IpcMainInvokeEvent, file: string, access: Access, scope: FileScope): Promise<void> {
  const { sender } = event
  if (!event.senderFrame || event.senderFrame !== sender.mainFrame) throw new Error(denied)
  const target = await canonical(file)
  const grant = grants.get(sender)?.get(grantKey(target))
  if (access === 'save' && grant === 'save') return
  if ((access === 'read' || access === 'stat') && grant) return
  if (access === 'executable' && (scope.settings || (scope.editor && scope.cliScript && same(file, scope.cliScript)))) return
  if (!scope.editor) throw new Error(denied)

  const themes = path.join(scope.userData, 'themes', 'export')
  if ((access === 'themes' || access === 'stat') && same(themes, file)) {
    const directory = await canonical(themes)
    if (same(directory, target)) return
  }
  if (access === 'read' && same(path.dirname(file), themes) && path.extname(target).toLowerCase() === '.css') {
    const directory = await canonical(themes)
    if (same(path.dirname(target), directory)) return
  }

  const project = await within(file, target, scope.projects)
  if (project && (access === 'project' || access === 'directory' || access === 'stat')) return
  if (access === 'stat' && scope.documents.some(name => same(name, file))) return

  const destinations = assetDirectories(scope)
  if (access === 'directory' || access === 'asset') {
    const permitted = project || await within(file, target, destinations, true)
    if (permitted) return
  }
  if (access === 'save' && media(target) && /^[a-f0-9]{40}\.[a-z0-9]+$/i.test(path.basename(target))) {
    const permitted = project || await within(file, target, destinations)
    const parent = await canonical(path.dirname(file))
    if (permitted && same(path.join(parent, path.basename(file)), target)) return
  }
  // Dropped files and relative links may legitimately point outside every open root.
  if ((access === 'read' || access === 'stat') && (media(file) || isDrawingPath(file)) &&
      (media(target) || isDrawingPath(target))) {
    const contained = project || await within(file, target, destinations)
    if (contained) return
    const parent = await canonical(path.dirname(file))
    if (same(path.join(parent, path.basename(file)), target)) return
  }
  throw new Error(denied)
}
