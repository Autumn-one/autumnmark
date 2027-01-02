import type { SessionState, WindowSnapshot } from '@shared/types/applicationState'
import { createStateId } from './identity'

export class WindowCloseCanceled extends Error {}

/** Native close operations; persistence must succeed before any window is destroyed. */
export interface ClosePorts {
  getSession(): SessionState
  waitForSaves(windowIds: string[]): Promise<void>
  checkpoint(windowId: string, transactionId: string): Promise<WindowSnapshot>
  commit(snapshots: WindowSnapshot[], windowId?: string): Promise<boolean>
  destroy(windowId: string): Promise<void>
}

export class CloseCoordinator {
  private readonly _closing = new Map<string, Promise<void>>()
  private _quitting?: Promise<void>

  constructor(private readonly _ports: ClosePorts) {}

  private async _capture(windowId: string, transactionId: string): Promise<WindowSnapshot> {
    const snapshot = await this._ports.checkpoint(windowId, transactionId)
    if (snapshot.id !== windowId) throw new Error('Close checkpoint belongs to another window')
    return snapshot
  }

  async closeWindow(windowId: string): Promise<void> {
    if (!windowId) throw new Error('Window identity is required')
    const pending = this._quitting ?? this._closing.get(windowId)
    if (pending) return this._settle(pending)
    const operation = this._requestClose(windowId)
    this._closing.set(windowId, operation)
    try {
      await this._settle(operation)
    } finally {
      this._closing.delete(windowId)
    }
  }

  async quit(): Promise<void> {
    if (this._quitting) return this._settle(this._quitting)
    this._quitting = this._requestClose()
    try {
      await this._settle(this._quitting)
    } finally {
      this._quitting = undefined
    }
  }

  private async _settle(operation: Promise<void>): Promise<void> {
    try {
      await operation
    } catch (error) {
      if (!(error instanceof WindowCloseCanceled)) throw error
    }
  }

  private async _prepareQuit(): Promise<string[]> {
    const windowIds = () => this._ports.getSession().windows.map(window => window.id)
    if (this._closing.size) {
      // Observe current save failures even while a single-window commit is finishing.
      await Promise.all([this._ports.waitForSaves(windowIds()), ...this._closing.values()])
    }
    for (;;) {
      const ids = windowIds()
      await this._ports.waitForSaves(ids)
      const current = windowIds()
      if (current.length === ids.length && current.every(id => ids.includes(id))) return ids
    }
  }

  private async _requestClose(windowId?: string): Promise<void> {
    const ids = windowId ? [windowId] : await this._prepareQuit()
    if (windowId) {
      if (!this._ports.getSession().windows.some(window => window.id === windowId)) return
      await this._ports.waitForSaves(ids)
      if (this._quitting) return
    }
    const transactionId = createStateId()
    const prepared: WindowSnapshot[] = []
    for (const id of ids) prepared.push(await this._capture(id, transactionId))
    if (prepared.length > 1) {
      // A background window can change while another renderer prepares its draft.
      for (const [index, snapshot] of prepared.entries())
        prepared[index] = await this._capture(snapshot.id, transactionId)
    }
    if (windowId && this._quitting) return
    const committed = await this._ports.commit(prepared, windowId)
    if (!committed) return
    for (const snapshot of prepared) await this._ports.destroy(snapshot.id)
  }
}
