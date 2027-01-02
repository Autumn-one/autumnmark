import { ipcMain } from 'electron'
import { defaultExperiments, type ExperimentResult } from '@shared/types/experiments'
import type Accessor from '../app/accessor'
import { isExperiments } from '../preferences/experiments'
import { WindowType } from '../windows/base'
import { requireModelWindow } from './aiModels'

export function registerExperiments(accessor: Accessor): void {
  const { experiments, windowManager } = accessor

  // A preloaded settings window needs the initial route before it joins the window manager.
  ipcMain.on('mt::experiments::snapshot', event => {
    event.returnValue = event.senderFrame === event.sender.mainFrame ? experiments.state : defaultExperiments()
  })

  ipcMain.handle('mt::experiments::update', (event, next: unknown): ExperimentResult => {
    requireModelWindow(accessor, event, WindowType.SETTINGS)
    if (!isExperiments(next)) return 'failed'
    if (next.showEntry === experiments.state.showEntry) return 'saved'
    try {
      experiments.save(next)
    } catch {
      return 'failed'
    }
    ipcMain.emit('broadcast-experiments-changed')
    for (const type of [WindowType.SETTINGS, WindowType.EDITOR]) {
      for (const { win } of windowManager.getWindowsByType(type)) {
        win.browserWindow?.webContents.send('mt::experiments::changed', next)
      }
    }
    return 'saved'
  })
}
