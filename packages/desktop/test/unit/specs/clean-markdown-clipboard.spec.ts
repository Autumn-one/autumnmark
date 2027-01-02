// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import {
  clearCleanMarkdownRegistry,
  prepareCleanMarkdownForAi,
  restoreCleanMarkdownFromAi
} from '@/services/cleanMarkdownClipboard'

const pngDataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='
const stagedImage = 'data:image/webp;am-size=4096;base64,~ami-' + 'd'.repeat(64) + '~'
const videoDataUrl = 'data:video/mp4;base64,AAAAIGZ0eXBpc29t'

describe('cleanMarkdownClipboard service', () => {
  beforeEach(() => {
    clearCleanMarkdownRegistry()
  })

  it('replaces embedded media with short placeholders and restores them when pasted back', () => {
    const source = [
      '# Draft',
      '',
      `![Diagram](${pngDataUrl})`,
      `![Staged](${stagedImage})`,
      `<video src="${videoDataUrl}"></video>`
    ].join('\n')

    const prepared = prepareCleanMarkdownForAi(source)
    expect(prepared.mediaCount).toBe(3)
    expect(prepared.markdown).not.toContain('iVBORw0KGgo')
    expect(prepared.markdown).not.toContain('~ami-')
    expect(prepared.markdown).not.toContain('AAAAIGZ0eXBpc29t')

    const revisedByExternalAi = prepared.markdown.replace('# Draft', '# Polished Draft')
    const restored = restoreCleanMarkdownFromAi(revisedByExternalAi)
    expect(restored.restoredCount).toBe(3)
    expect(restored.text).toBe(source.replace('# Draft', '# Polished Draft'))
  })

  it('falls back to the active document when restoring placeholders from external Skill output', () => {
    const activeDoc = `# Active\n\n![Shot](${pngDataUrl})\n`
    const prepared = prepareCleanMarkdownForAi(activeDoc)
    // Simulate a fresh session where the clipboard registry was cleared.
    clearCleanMarkdownRegistry()

    const pastedFromExternalAi = prepared.markdown.replace('# Active', '# Rewritten by External AI')
    const restored = restoreCleanMarkdownFromAi(pastedFromExternalAi, activeDoc)
    expect(restored.restoredCount).toBe(1)
    expect(restored.text).toBe(`# Rewritten by External AI\n\n![Shot](${pngDataUrl})\n`)
  })

  it('leaves unrelated text and unknown placeholder strings untouched without throwing', () => {
    const plain = 'Just ordinary markdown without embedded media.'
    expect(restoreCleanMarkdownFromAi(plain)).toEqual({ text: plain, restoredCount: 0 })

    const unknown = 'Keep ![fake](autumnmark-media:img-99-deadbeef) untouched.'
    expect(restoreCleanMarkdownFromAi(unknown)).toEqual({ text: unknown, restoredCount: 0 })
  })
})
