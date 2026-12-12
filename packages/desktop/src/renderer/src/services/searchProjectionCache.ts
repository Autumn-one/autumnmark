import type { SearchProjectionResult } from '@shared/searchProjection'

interface ProjectionRevision {
  documentId: string
  version: string
  snapshot?: string
  edits: string
}

/** Retains only the current document revision; unfinished loads belong to their individual callers. */
export class SearchProjectionCache {
  private _entry: { revision: ProjectionRevision; value: SearchProjectionResult } | undefined
  private _generation = 0

  clear(): void {
    this._generation++
    this._entry = undefined
  }

  async get(
    revision: ProjectionRevision, signal: AbortSignal, load: () => Promise<SearchProjectionResult>
  ): Promise<SearchProjectionResult> {
    signal.throwIfAborted()
    const previous = this._entry?.revision
    if (previous?.documentId === revision.documentId && previous.version === revision.version &&
      previous.snapshot === revision.snapshot && previous.edits === revision.edits) return this._entry!.value
    this.clear()
    const generation = this._generation
    const value = await load()
    signal.throwIfAborted()
    if (generation === this._generation) this._entry = { revision, value }
    return value
  }
}
