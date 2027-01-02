import { createRequire } from 'node:module'
import type * as ElectronUpdater from 'electron-updater'

export function loadUpdater() {
  // The CJS package exposes autoUpdater through a getter, unavailable as a named ESM import.
  const updater: typeof ElectronUpdater = createRequire(__filename)('electron-updater')
  return updater.autoUpdater
}
