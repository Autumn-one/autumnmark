import { GITHUB_REPO_URL } from '@shared/brand'
import type { UpdateState } from '@shared/types/ipc'

export function manualUpdateUrl(state: UpdateState, mac: boolean): string | undefined {
  const latest = GITHUB_REPO_URL + '/releases/latest'
  if (mac && state.phase === 'error') return latest
  if ((state.phase !== 'ready' && state.phase !== 'error') || state.installer !== 'portable') return
  const version = state.version?.replace(/^v/, '')
  if (version && /^\d+\.\d+\.\d+$/.test(version)) return GITHUB_REPO_URL + '/releases/tag/v' + version
  return latest
}
