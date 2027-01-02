import fs from 'node:fs'
import { createRequire } from 'node:module'
import log from 'electron-log'

// The updater owns whole archives. Electron's virtual filesystem treats app.asar as a directory.
export const disk: typeof fs = process.versions.electron ? createRequire(process.execPath)('original-fs') : fs

export class PortableArchiveInvalidError extends Error {}

export async function checkAppArchive(file: string): Promise<void> {
  const stat = await disk.promises.lstat(file)
  const resolved = await disk.promises.realpath(file)
  if (!stat.isFile() || resolved !== file) throw new Error('Unexpected application archive')
  await disk.promises.access(file, disk.constants.R_OK)
}

export function discardPortableFiles(directory: string): void {
  try {
    disk.rmSync(directory, { recursive: true, force: true })
  } catch (error) {
    log.warn('Portable update cleanup failed:', error)
  }
}
