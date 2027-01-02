import { describe, expect, it } from 'vitest'
import {
  RELEASE_NOTICES,
  buildReleaseNoticeDocument,
  collectPendingReleaseNotices,
  compareSemver,
  getLatestReleaseNotice,
  type ReleaseNoticeEntry
} from '@shared/releaseNotice'
import { consumeStartupReleaseNotice, type ReleaseNoticeStore } from 'main_renderer/releaseNotice'

const sampleNotices: readonly ReleaseNoticeEntry[] = [
  {
    version: '0.30.28',
    content: {
      'zh-CN': { title: '更新说明 v0.30.28', markdown: '# v0.30.28 中文' },
      en: { title: "What's New in v0.30.28", markdown: '# v0.30.28 EN' }
    }
  },
  {
    version: '0.30.30',
    content: {
      'zh-CN': { title: '更新说明 v0.30.30', markdown: '# v0.30.30 中文' },
      en: { title: "What's New in v0.30.30", markdown: '# v0.30.30 EN' }
    }
  }
]

const createMemoryStore = (options: {
  hadExistingStore: boolean
  writable?: boolean
  initialVersion?: string
}): ReleaseNoticeStore & { values: Record<string, unknown> } => {
  const values: Record<string, unknown> = {
    lastSeenReleaseNoticeVersion: options.initialVersion ?? ''
  }
  const writable = options.writable ?? true
  return {
    hadExistingStore: options.hadExistingStore,
    values,
    isWritable: () => writable,
    getItem: async(key) => values[key],
    setItem: async(key, value) => {
      if (writable) values[key] = value
    }
  }
}

describe('releaseNotice selection and formatting', () => {
  it('compares semver strings including prereleases', () => {
    expect(compareSemver('0.30.28', '0.30.27')).toBeGreaterThan(0)
    expect(compareSemver('0.30.28', '0.30.28')).toBe(0)
    expect(compareSemver('0.30.28-rc.1', '0.30.28')).toBeLessThan(0)
    expect(compareSemver('0.30.28-rc.2', '0.30.28-rc.1')).toBeGreaterThan(0)
  })

  it('stays silent on a fresh install and records the installed version', async() => {
    const store = createMemoryStore({ hadExistingStore: false })
    const payload = await consumeStartupReleaseNotice({
      dataCenter: store,
      currentVersion: '0.30.28',
      language: 'zh-CN',
      hasExplicitTargets: false,
      safeMode: false,
      notices: sampleNotices,
      disabled: false
    })
    expect(payload).toBeNull()
    expect(store.values.lastSeenReleaseNoticeVersion).toBe('0.30.28')
  })

  it('opens the current notice once when upgrading from a pre-feature profile', async() => {
    const store = createMemoryStore({ hadExistingStore: true })
    const first = await consumeStartupReleaseNotice({
      dataCenter: store,
      currentVersion: '0.30.28',
      language: 'zh-CN',
      hasExplicitTargets: false,
      safeMode: false,
      notices: sampleNotices,
      disabled: false
    })
    expect(first).toEqual({
      version: '0.30.28',
      title: '更新说明 v0.30.28',
      markdown: '# v0.30.28 中文',
      selected: true
    })
    expect(store.values.lastSeenReleaseNoticeVersion).toBe('0.30.28')

    const second = await consumeStartupReleaseNotice({
      dataCenter: store,
      currentVersion: '0.30.28',
      language: 'zh-CN',
      hasExplicitTargets: false,
      safeMode: false,
      notices: sampleNotices,
      disabled: false
    })
    expect(second).toBeNull()
  })

  it('still shows skipped notices when a pre-feature profile upgrades past the notified release', async() => {
    const store = createMemoryStore({ hadExistingStore: true })
    const payload = await consumeStartupReleaseNotice({
      dataCenter: store,
      currentVersion: '0.30.29',
      language: 'zh-CN',
      hasExplicitTargets: false,
      safeMode: false,
      notices: sampleNotices,
      disabled: false
    })
    expect(payload).toEqual({
      version: '0.30.28',
      title: '更新说明 v0.30.28',
      markdown: '# v0.30.28 中文',
      selected: true
    })
    expect(store.values.lastSeenReleaseNoticeVersion).toBe('0.30.29')
  })

  it('combines multi-version notices newest-first with a range summary when skipping versions', async() => {
    const store = createMemoryStore({ hadExistingStore: true, initialVersion: '0.30.27' })
    const payload = await consumeStartupReleaseNotice({
      dataCenter: store,
      currentVersion: '0.30.31',
      language: 'en',
      hasExplicitTargets: false,
      safeMode: false,
      notices: sampleNotices,
      disabled: false
    })
    expect(payload?.version).toBe('0.30.30')
    expect(payload?.title).toBe("What's New in v0.30.28 – v0.30.30")
    expect(payload?.selected).toBe(true)
    expect(payload?.markdown).toContain('# AutumnMark Release Summary (v0.30.28 – v0.30.30)')
    expect(payload?.markdown).toContain('- **v0.30.30**\n- **v0.30.28**')
    expect(payload?.markdown.indexOf('# v0.30.30 EN')).toBeLessThan(
      payload?.markdown.indexOf('# v0.30.28 EN') ?? -1
    )
    expect(store.values.lastSeenReleaseNoticeVersion).toBe('0.30.31')

    const zhStore = createMemoryStore({ hadExistingStore: true })
    const zhPayload = await consumeStartupReleaseNotice({
      dataCenter: zhStore,
      currentVersion: '0.30.31',
      language: 'zh-CN',
      hasExplicitTargets: false,
      safeMode: false,
      notices: sampleNotices,
      disabled: false
    })
    expect(zhPayload?.title).toBe('更新说明 v0.30.28 – v0.30.30')
    expect(zhPayload?.markdown).toContain('# AutumnMark 更新汇总（v0.30.28 – v0.30.30）')
    expect(zhPayload?.markdown.indexOf('# v0.30.30 中文')).toBeLessThan(
      zhPayload?.markdown.indexOf('# v0.30.28 中文') ?? -1
    )
  })

  it('opens in background when launched with explicit file targets', async() => {
    const store = createMemoryStore({ hadExistingStore: true, initialVersion: '0.30.27' })
    const payload = await consumeStartupReleaseNotice({
      dataCenter: store,
      currentVersion: '0.30.28',
      language: 'en',
      hasExplicitTargets: true,
      safeMode: false,
      notices: sampleNotices,
      disabled: false
    })
    expect(payload?.selected).toBe(false)
  })

  it('stays silent when no notice exists for the upgraded version or store is read-only', async() => {
    const quietStore = createMemoryStore({ hadExistingStore: true, initialVersion: '0.30.28' })
    const quiet = await consumeStartupReleaseNotice({
      dataCenter: quietStore,
      currentVersion: '0.30.29',
      language: 'en',
      hasExplicitTargets: false,
      safeMode: false,
      notices: sampleNotices,
      disabled: false
    })
    expect(quiet).toBeNull()
    expect(quietStore.values.lastSeenReleaseNoticeVersion).toBe('0.30.29')

    const readOnlyStore = createMemoryStore({
      hadExistingStore: true,
      writable: false,
      initialVersion: '0.30.27'
    })
    const blocked = await consumeStartupReleaseNotice({
      dataCenter: readOnlyStore,
      currentVersion: '0.30.28',
      language: 'en',
      hasExplicitTargets: false,
      safeMode: false,
      notices: sampleNotices,
      disabled: false
    })
    expect(blocked).toBeNull()
  })

  it('ships bilingual v0.30.28 notice mentioning the Ctrl+/ shortcut change', () => {
    const pending = collectPendingReleaseNotices({
      currentVersion: '0.30.28',
      lastSeenVersion: '0.30.27',
      hasExistingProfile: true
    })
    expect(pending.map((entry) => entry.version)).toEqual(['0.30.28'])

    const zh = buildReleaseNoticeDocument(pending, 'zh-CN')
    const en = getLatestReleaseNotice('0.30.28', 'en', RELEASE_NOTICES)
    expect(zh?.markdown).toContain('Ctrl+/')
    expect(zh?.markdown).toContain('Ctrl+E')
    expect(en?.markdown).toContain('Ctrl+/')
    expect(en?.markdown).toContain('Ctrl+E')
  })
})
