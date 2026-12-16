import { describe, expect, it, vi } from 'vitest'
import {
  extractReleaseNotesFromUpdaterInfo,
  extractVersionSection,
  fetchUpdateReleaseNotes
} from '../../../src/main/updateReleaseNotes'
import { pickLocalizedReleaseNotes, renderReleaseNotes } from '@/util/updateReleaseNotes'

vi.mock('electron', () => ({ net: {} }))

const sampleEnChangelog = [
  '## AutumnMark 0.30.22',
  '',
  '- Add release notes tab to the update dialog.',
  '- Keep advertisements in the default primary view.',
  '',
  '## AutumnMark 0.30.21',
  '',
  '- Previous release note.'
].join('\n')

const sampleZhChangelog = [
  '## AutumnMark 0.30.22',
  '',
  '- 更新弹框新增更新内容选项卡。',
  '- 默认优先在 C 位展示推荐卡片。',
  '',
  '## AutumnMark 0.30.21',
  '',
  '- 旧版本说明。'
].join('\n')

describe('update release notes extraction and fetching', () => {
  it('extracts only the requested version section from a changelog', () => {
    expect(extractVersionSection(sampleEnChangelog, 'v0.30.22')).toBe(
      '- Add release notes tab to the update dialog.\n- Keep advertisements in the default primary view.'
    )
    expect(extractVersionSection(sampleZhChangelog, '0.30.21')).toBe('- 旧版本说明。')
    expect(extractVersionSection(sampleEnChangelog, '0.99.0')).toBe('')
  })

  it('extracts bilingual sections from updater HTML or Markdown release notes and strips boilerplate', () => {
    const htmlRelease = [
      '<h2>更新内容</h2>',
      '<ul><li>新增多语言更新日志展示。</li></ul>',
      '<h2>What’s new</h2>',
      '<ul><li>Show bilingual release notes (<a href="https://github.com/Autumn-one/autumnmark/issues/99">#99</a>).</li></ul>',
      '<h2>First installation of the independent version</h2>',
      '<p>Boilerplate instructions.</p>',
      '<h2>⚠️ Note for macOS users</h2>',
      '<p>xattr command.</p>',
      '<h2>Verifying downloads</h2>',
      '<p>sha256sum</p>'
    ].join('\n')

    const parsed = extractReleaseNotesFromUpdaterInfo(htmlRelease, '0.30.22')
    expect(parsed['zh-CN']).toBe('- 新增多语言更新日志展示。')
    expect(parsed.en).toBe('- Show bilingual release notes ([#99](https://github.com/Autumn-one/autumnmark/issues/99)).')
  })

  it('fetches missing locales across mirrors and falls back cleanly on mirror errors', async() => {
    const fetchSource = vi.fn(async(url: string) => {
      if (url.includes('gh-proxy.org') && url.includes('CHANGELOG.zh-CN.md')) {
        return new Response('<html>blocked</html>', { headers: { 'content-type': 'text/html' } })
      }
      if (url.includes('CHANGELOG.zh-CN.md')) {
        return new Response(sampleZhChangelog, { headers: { 'content-type': 'text/plain; charset=utf-8' } })
      }
      if (url.includes('CHANGELOG.md')) {
        return new Response(sampleEnChangelog, { headers: { 'content-type': 'text/plain; charset=utf-8' } })
      }
      return new Response('not found', { status: 404 })
    })

    const notes = await fetchUpdateReleaseNotes('0.30.22', { fetchSource })
    expect(notes).toEqual({
      version: '0.30.22',
      locales: {
        'zh-CN': '- 更新弹框新增更新内容选项卡。\n- 默认优先在 C 位展示推荐卡片。',
        en: '- Add release notes tab to the update dialog.\n- Keep advertisements in the default primary view.'
      },
      releaseUrl: 'https://github.com/Autumn-one/autumnmark/releases/tag/v0.30.22'
    })
  })

  it('skips network fetches when updater metadata already contains both locales', async() => {
    const fetchSource = vi.fn()
    const notes = await fetchUpdateReleaseNotes('0.30.22', {
      updaterReleaseNotes: [
        {
          version: '0.30.22',
          note: '## 更新内容\n- 中文条目\n\n## What’s new\n- English item'
        }
      ],
      fetchSource
    })
    expect(fetchSource).not.toHaveBeenCalled()
    expect(notes?.locales).toEqual({
      'zh-CN': '- 中文条目',
      en: '- English item'
    })
  })

  it('rejects invalid versions and returns null when no notes are available', async() => {
    const fetchSource = vi.fn(async() => new Response('missing', { status: 404 }))
    expect(await fetchUpdateReleaseNotes('../etc/passwd', { fetchSource })).toBeNull()
    expect(fetchSource).not.toHaveBeenCalled()
    expect(await fetchUpdateReleaseNotes('0.30.22', { fetchSource })).toBeNull()
  })
})

describe('localized release notes rendering', () => {
  const bilingual = {
    version: '0.30.22',
    locales: {
      'zh-CN': '- **中文说明**，详见 [发布页](https://github.com/Autumn-one/autumnmark/releases/tag/v0.30.22)',
      en: '- **English notes** with [link](https://example.org) and [bad](javascript:alert(1))'
    },
    releaseUrl: 'https://github.com/Autumn-one/autumnmark/releases/tag/v0.30.22'
  }

  it('selects Chinese for zh locales and English for non-zh locales with cross-language fallback', () => {
    expect(pickLocalizedReleaseNotes(bilingual, 'zh-CN')).toContain('中文说明')
    expect(pickLocalizedReleaseNotes(bilingual, 'zh-TW')).toContain('中文说明')
    expect(pickLocalizedReleaseNotes(bilingual, 'en')).toContain('English notes')
    expect(pickLocalizedReleaseNotes(bilingual, 'ja')).toContain('English notes')

    const enOnly = { ...bilingual, locales: { en: '- Only English' } }
    expect(pickLocalizedReleaseNotes(enOnly, 'zh-CN')).toBe('- Only English')

    const zhOnly = { ...bilingual, locales: { 'zh-CN': '- 仅中文' } }
    expect(pickLocalizedReleaseNotes(zhOnly, 'en')).toBe('- 仅中文')
  })

  it('sanitizes HTML, blocks remote images and strips non-web links', () => {
    const unsafe = {
      version: '0.30.22',
      locales: {
        en: [
          '- **Safe** [docs](https://example.org/) [bad](javascript:alert(1)) [local](file:///tmp)',
          '![pic](https://example.org/banner.png)',
          '<script>evil()</script><img src="https://example.org/x.png" onerror="boom()">'
        ].join('\n\n')
      },
      releaseUrl: 'https://github.com/Autumn-one/autumnmark/releases/tag/v0.30.22'
    }

    const view = renderReleaseNotes(unsafe, 'en')
    expect(view?.html).toContain('<strong>Safe</strong>')
    expect(view?.html).toContain('href="https://example.org/"')
    expect(view?.html).toContain('pic')
    expect(view?.html).not.toMatch(/<script|<img|javascript:|file:|onerror/)
    expect(view?.releaseUrl).toBe('https://github.com/Autumn-one/autumnmark/releases/tag/v0.30.22')
  })
})
