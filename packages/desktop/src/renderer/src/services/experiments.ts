import { shallowRef } from 'vue'
import { defaultExperiments } from '@shared/types/experiments'

export const experiments = shallowRef(defaultExperiments())

export function observeExperiments(): () => void {
  const ipc = window.electron.ipcRenderer
  const stop = ipc.on('mt::experiments::changed', (_, state) => { experiments.value = state })
  experiments.value = ipc.sendSync('mt::experiments::snapshot')
  return stop
}
