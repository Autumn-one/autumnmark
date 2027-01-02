import { describe, expect, it } from 'vitest'
import { manualUpdateUrl } from '@/util/manualUpdateUrl'
import { GITHUB_REPO_URL } from '@shared/brand'

describe('manual update links', () => {
  const latest = GITHUB_REPO_URL + '/releases/latest'
  const release = GITHUB_REPO_URL + '/releases/tag/v1.2.3'

  it('links the portable ZIP release before installation and after a failure', () => {
    expect(manualUpdateUrl({ phase: 'ready', version: '1.2.3', installer: 'portable' }, false)).toBe(release)
    expect(manualUpdateUrl({ phase: 'error', stage: 'install', version: 'v1.2.3', installer: 'portable' }, false)).toBe(release)
    expect(manualUpdateUrl({ phase: 'error', stage: 'check', installer: 'portable' }, false)).toBe(latest)
    expect(manualUpdateUrl({ phase: 'error', stage: 'download', version: '../oops', installer: 'portable' }, false)).toBe(latest)
  })

  it('preserves the macOS error link and excludes installed Windows copies', () => {
    expect(manualUpdateUrl({ phase: 'error', stage: 'check' }, true)).toBe(latest)
    expect(manualUpdateUrl({ phase: 'ready', version: '1.2.3', installer: 'dmg' }, true)).toBeUndefined()
    expect(manualUpdateUrl({ phase: 'ready', version: '1.2.3' }, false)).toBeUndefined()
    expect(manualUpdateUrl({ phase: 'error', stage: 'install' }, false)).toBeUndefined()
  })
})
