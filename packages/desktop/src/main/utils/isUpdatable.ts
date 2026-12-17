import path from 'path'
import { app } from 'electron'
import { isFile } from 'common/filesystem'

export const isMacDmgUpdatable = (): boolean =>
  process.platform === 'darwin' && process.arch === 'arm64' && app.isPackaged

export const isPortableUpdatable = (): boolean => {
  const resources = process.resourcesPath
  // Electron exposes the ASAR root as a directory, even when the archive is a file on disk.
  return process.platform === 'win32' && process.arch === 'x64' && app.isPackaged &&
    !!resources && isFile(path.join(resources, 'app.asar', 'package.json')) &&
    !isFile(path.join(resources, 'nsis-installed'))
}

export const isUpdatable = (): boolean => {
  if (isMacDmgUpdatable() || isPortableUpdatable()) return true
  const resources = process.resourcesPath
  if (!resources || !isFile(path.join(resources, 'app-update.yml'))) return false
  if (process.env.APPIMAGE) return true
  return process.platform === 'win32' && isFile(path.join(resources, 'nsis-installed'))
}
