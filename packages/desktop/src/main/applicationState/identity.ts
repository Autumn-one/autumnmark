import { randomUUID } from 'node:crypto'
import { contentSha256 } from 'common/filesystem'
import { realpathSync } from 'node:fs'
import { stat } from 'node:fs/promises'
import path from 'node:path'
import type { FileLocation, WindowSnapshot, WorkspaceDescriptor } from '@shared/types/applicationState'

export const createStateId = (): string => randomUUID()

const resolveCanonicalPath = (pathname: string): string => {
  const suffix: string[] = []
  let current = pathname
  while (true) {
    try {
      return path.join(process.platform === 'win32' ? realpathSync.native(current) : realpathSync(current), ...suffix)
    } catch {
      const parent = path.dirname(current)
      if (parent === current) return pathname
      suffix.unshift(path.basename(current))
      current = parent
    }
  }
}

export const createFileLocation = (pathname: string): FileLocation => {
  if (pathname.length === 0) throw new Error('Resource path must not be empty')
  const absolute = path.resolve(pathname)
  const canonicalPath = resolveCanonicalPath(absolute)
  return { path: absolute, canonicalPath, key: contentSha256(canonicalPath) }
}

const locationIdentity = ({ canonicalPath }: FileLocation) =>
  process.platform === 'win32' ? canonicalPath.toLowerCase() : canonicalPath

export const sameFileLocation = (a: FileLocation, b: FileLocation) => locationIdentity(a) === locationIdentity(b)

type WindowTabs = Pick<WindowSnapshot, 'documents'>

export const findFileTab = (snapshot: WindowTabs, location: FileLocation) =>
  snapshot.documents.find(document =>
    document.resource.kind === 'file' && sameFileLocation(document.resource.location, location)
  )

export async function isDocumentOpen(windows: readonly WindowTabs[], pathname: string): Promise<boolean> {
  const location = createFileLocation(pathname)
  if (windows.some(win => !!findFileTab(win, location))) return true
  // A pending tab can own a path before it exists. Only hard-link aliases need an inode.
  const info = await stat(pathname, { bigint: true }).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'ENOENT') throw error
  })
  if (!info || !info.ino || info.nlink < 2n) return false
  for (const win of windows) {
    for (const { resource } of win.documents) {
      if (resource.kind !== 'file') continue
      const other = await stat(resource.location.path, { bigint: true }).catch(() => null)
      if (other && info.dev === other.dev && info.ino === other.ino) return true
    }
  }
  return false
}

export const createWorkspaceDescriptor = (pathnames: string[]): WorkspaceDescriptor | null => {
  const seen = new Set<string>()
  const roots: WorkspaceDescriptor['roots'] = []
  for (const pathname of pathnames) {
    const location = createFileLocation(pathname)
    const name = locationIdentity(location)
    if (!seen.has(name)) {
      seen.add(name)
      roots.push({ id: location.key, location })
    }
  }
  if (roots.length === 0) return null
  const identity = roots.map((root) => root.id).sort()
  return { id: contentSha256(JSON.stringify(identity)), roots }
}
