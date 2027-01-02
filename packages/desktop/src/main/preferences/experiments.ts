import { mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { sync as writeAtomic } from 'write-file-atomic'
import { defaultExperiments, type Experiments } from '@shared/types/experiments'

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

export function isExperiments(value: unknown): value is Experiments {
  if (!isPlainRecord(value)) return false
  const { version, showEntry, features } = value
  return version === 1 && typeof showEntry === 'boolean' && Object.keys(value).length === 3 &&
    isPlainRecord(features) && Object.keys(features).length === 0
}

/**
 * Accepts current v1 files and legacy files that still contain `features.folderSync`,
 * stripping the retired `folderSync` flag so legacy state never grants sync access.
 */
function parseStoredExperiments(value: unknown): Experiments | null {
  if (isExperiments(value)) return value
  if (!isPlainRecord(value)) return null
  const { version, showEntry, features } = value
  if (version !== 1 || typeof showEntry !== 'boolean' || Object.keys(value).length !== 3) return null
  if (!isPlainRecord(features)) return null
  const keys = Object.keys(features)
  if (keys.length === 1 && keys[0] === 'folderSync' && typeof features.folderSync === 'boolean') {
    return { version: 1, showEntry, features: {} }
  }
  return null
}

export class ExperimentFile {
  private readonly file: string
  private current = defaultExperiments()

  constructor(directory: string) {
    this.file = path.join(directory, 'experiments.json')
    try {
      const data: unknown = JSON.parse(readFileSync(this.file, 'utf8'))
      const parsed = parseStoredExperiments(data)
      if (parsed) this.current = parsed
    } catch {
      // Leave missing or unreadable files untouched until the user changes a switch.
    }
  }

  get state(): Experiments {
    return this.current
  }

  save(next: Experiments): void {
    mkdirSync(path.dirname(this.file), { recursive: true, mode: 0o700 })
    writeAtomic(this.file, JSON.stringify(next), { mode: 0o600 })
    this.current = next
  }
}
