import { stat } from 'fs/promises'
import path from 'path'
import { t } from '../i18n'

export const sanitizeFilename = (name?: string): string =>
  (name || '').replace(/[/\\:*?"<>|]/g, '-').trim() || 'Untitled'

export async function assertExportDestination(
  source: string | undefined,
  destination: string
): Promise<void> {
  if (!source) return
  if (path.resolve(source) === path.resolve(destination))
    throw new Error(t('readingMode.exportSource'))
  const [left, right] = await Promise.allSettled([stat(source), stat(destination)])
  if (
    left.status === 'fulfilled' &&
    right.status === 'fulfilled' &&
    left.value.dev === right.value.dev &&
    left.value.ino === right.value.ino
  ) {
    throw new Error(t('readingMode.exportSource'))
  }
}
