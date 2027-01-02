import path from 'node:path'
import type { SyncStatus, SyncSummary } from '@shared/types/folderSync'

export interface SyncAccess {
  saved(file: string): void
  summary(): SyncSummary
  defaultDirectory(): string | undefined
  acceptsDestination(target: SyncStatus, relativePath: string): boolean
}

export class SyncFailure extends Error {}
export function fail(code: string): never { throw new SyncFailure(code) }
export const errorCode = (error: unknown) => error instanceof SyncFailure ? error.message : 'io'
export const isChild = (parent: string, file: string) => {
  const rel = path.relative(parent, file)
  return !rel || (!path.isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + path.sep))
}
