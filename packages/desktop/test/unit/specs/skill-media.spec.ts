// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  applySkillTextEdits,
  projectSkillMedia,
  restoreSkillMedia,
  sliceMarkdownLines
} from '@shared/skillMedia'
import { compactImageMime, encodeCompactImage } from 'main_renderer/filesystem/compactImage/codec'

// Minimal valid 1x1 transparent PNG.
const pngBytes = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64'
)
it('requires a unique edit target even for overlapping occurrences', () => {
  const edit = { oldText: 'ana', newText: 'X' }
  expect(() => applySkillTextEdits('banana', [edit])).toThrow('edit-target-ambiguous')
  expect(applySkillTextEdits('banana', [{ ...edit, replaceAll: true }])).toBe('bXna')
})

const pngDataUrl = 'data:image/png;base64,' + pngBytes.toString('base64')
const videoDataUrl = 'data:video/mp4;base64,AAAAIGZ0eXBpc29t'
const stagedImage = 'data:image/webp;am-size=12345;base64,~ami-' + 'a'.repeat(64) + '~'
const stagedCompact = 'data:image/png;am-compact=1;base64,~ami-' + 'b'.repeat(64) + '~'
const stagedVideo = 'data:video/mp4;am-size=99999;base64,~amv-' + 'c'.repeat(64) + '~'
const privateVideo = 'data:video/mp4;base64,\uE200' + '\uE301'.repeat(16) + '\uE201'

describe('skillMedia projection and restoration', () => {
  it('projects inline base64, compact am3:, staged, and private-use media and restores losslessly', () => {
    const compactUrl = encodeCompactImage(pngBytes, 'image/png')
    const source = [
      '# Title',
      '',
      `![One](${pngDataUrl})`,
      `<img src="${compactUrl}" width="320">`,
      `![Staged](${stagedImage})`,
      `![CompactStaged](${stagedCompact})`,
      `<video src="${videoDataUrl}"></video>`,
      `<video src="${stagedVideo}"></video>`,
      `<video src="${privateVideo}"></video>`,
      '',
      'Prose with am3:测试 and AM3:测试 should stay untouched.'
    ].join('\n')

    const projection = projectSkillMedia(source, { compactMime: compactImageMime })
    expect(projection.media).toHaveLength(7)
    expect(projection.media.map(item => [item.kind, item.mime, item.encoding, item.line])).toEqual([
      ['image', 'image/png', 'base64', 3],
      ['image', 'image/png', 'compact', 4],
      ['image', 'image/webp', 'staged', 5],
      ['image', 'image/png', 'compact', 6],
      ['video', 'video/mp4', 'base64', 7],
      ['video', 'video/mp4', 'staged', 8],
      ['video', 'video/mp4', 'attachment', 9]
    ])
    expect(projection.media[0].bytes).toBe(pngBytes.byteLength)
    expect(projection.media[2].bytes).toBe(12345)
    expect(projection.markdown).not.toContain('iVBORw0KGgo')
    expect(projection.markdown).not.toContain(compactUrl)
    expect(projection.markdown).not.toContain('~ami-')
    expect(projection.markdown).not.toContain('\uE200')
    expect(projection.markdown).toContain('Prose with am3:测试 and AM3:测试 should stay untouched.')

    const edited = projection.markdown.replace('# Title', '# Updated Title')
    const restored = restoreSkillMedia(edited, source, projection)
    expect(restored).toBe(source.replace('# Title', '# Updated Title'))
  })

  it('avoids prefix collisions when prose literally mentions autumnmark-media:', () => {
    const source = `Explain autumnmark-media:img-1-deadbeef here.\n\n![Pic](${pngDataUrl})\n`
    const projection = projectSkillMedia(source)
    expect(projection.prefix).not.toBe('autumnmark-media:')
    expect(projection.media).toHaveLength(1)
    expect(projection.markdown).toContain('Explain autumnmark-media:img-1-deadbeef here.')
    expect(projection.markdown).toContain(projection.media[0].ref)

    const restored = restoreSkillMedia(projection.markdown.replace('Explain', 'Describe'), source, projection)
    expect(restored).toBe(source.replace('Explain', 'Describe'))
  })

  it('supports moving and deleting placeholders while rejecting unknown references', () => {
    const secondUrl = 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
    const source = `A\n![1](${pngDataUrl})\nB\n![2](${secondUrl})\nC`
    const projection = projectSkillMedia(source)
    const [first, second] = projection.media

    const reordered = `C\n![2](${second.ref})\nA`
    expect(restoreSkillMedia(reordered, source, projection)).toBe(`C\n![2](${secondUrl})\nA`)

    const corrupted = projection.markdown.replace(first.ref, first.ref + 'x')
    expect(() => restoreSkillMedia(corrupted, source, projection)).toThrow('unknown-media-reference')
  })

  it('slices markdown by line range and enforces maxLength cleanly', () => {
    const doc = 'line 1\nline 2\nline 3\nline 4\nline 5'
    expect(sliceMarkdownLines(doc, 2, 4)).toEqual({
      markdown: 'line 2\nline 3\nline 4',
      totalLines: 5,
      startLine: 2,
      endLine: 4,
      truncated: true
    })
    expect(sliceMarkdownLines(doc, 1, undefined, 14)).toEqual({
      markdown: 'line 1\nline 2',
      totalLines: 5,
      startLine: 1,
      endLine: 2,
      truncated: true
    })
  })

  it('applies targeted text and line-range edits strictly', () => {
    const doc = 'alpha\nbeta\ngamma\nbeta'
    expect(() => applySkillTextEdits(doc, [{ oldText: 'beta', newText: 'BETA' }])).toThrow('edit-target-ambiguous')
    expect(() => applySkillTextEdits(doc, [{ oldText: 'missing', newText: 'x' }])).toThrow('edit-target-not-found')
    expect(applySkillTextEdits(doc, [{ oldText: 'beta', newText: 'BETA', replaceAll: true }])).toBe('alpha\nBETA\ngamma\nBETA')
    expect(applySkillTextEdits(doc, [{ startLine: 2, endLine: 3, text: 'two\nthree' }])).toBe('alpha\ntwo\nthree\nbeta')
    expect(() => applySkillTextEdits(doc, [{ startLine: 2, endLine: 9, text: 'x' }])).toThrow('edit-line-out-of-range')
  })
})
