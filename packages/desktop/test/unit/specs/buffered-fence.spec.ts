import { describe, expect, it } from 'vitest'
import {
  FenceEndScanner, fenceBodyRange, findOpeningFenceAtPrefix, formatFenceReplacement,
  parseFenceOpener, resolveFenceBoundsInWindow, unformatFenceBody
} from '@shared/bufferedFence'
import { MarkdownContextIndex } from '@shared/markdownContextIndex'
import { readBufferedTextRange } from '@shared/bufferedEdit'

function requireValue<T>(value: T | null | undefined): T {
  if (value == null) throw new Error('Expected non-null value')
  return value
}

describe('bufferedFence shared helpers', () => {
  it('parses backtick, tilde, indented, longer and blockquoted fence openers', () => {
    expect(parseFenceOpener('```sql')).toMatchObject({
      marker: '`', length: 3, indent: 0, quoteDepth: 0, quotePrefix: '', linePrefix: ''
    })
    expect(parseFenceOpener('   ~~~~sql title="a"')).toMatchObject({
      marker: '~', length: 4, indent: 3, quoteDepth: 0, quotePrefix: '', linePrefix: '   '
    })
    expect(parseFenceOpener('> >   ````sql')).toMatchObject({
      marker: '`', length: 4, indent: 2, quoteDepth: 2, quotePrefix: '> > ', linePrefix: '> >   '
    })
    // CommonMark forbids backticks in backtick fence info strings, but allows them in tilde fences.
    expect(parseFenceOpener('```foo`bar')).toBeNull()
    expect(parseFenceOpener('~~~foo`bar')).not.toBeNull()
  })

  it('unformats and formats body lines while preserving quote prefixes, indentation and line endings', () => {
    const opener = requireValue(parseFenceOpener('>   ````sql'))
    const raw = '>   SELECT 1;\r\n>  SELECT 2;\r\n>     SELECT 3;'
    expect(unformatFenceBody(raw, opener)).toBe('SELECT 1;\nSELECT 2;\n  SELECT 3;')
    expect(formatFenceReplacement('SELECT 9;\nSELECT 10;', opener, 'crlf', true)).toBe('>   SELECT 9;\r\n>   SELECT 10;\r\n')
    expect(formatFenceReplacement('', opener, 'lf', true)).toBe('> \n')
    expect(formatFenceReplacement('', opener, 'lf', false)).toBe('')
    const plainOpener = requireValue(parseFenceOpener('~~~sql'))
    expect(formatFenceReplacement('', plainOpener, 'lf', true)).toBe('\n')
  })

  it('scans multi-page fences accurately including inner shorter fences, blank lines and page-boundary closers', async() => {
    const p0 = '# Before\n\n````sql\nSELECT 1;\n```\nnot closed\n'
    const p1 = 'SELECT 2;\n\n'
    const p2 = '````\n\n# After\n'
    const pages = [p0, p1, p2]
    const openerOffset = p0.indexOf('````sql')
    const opener = requireValue(parseFenceOpener('````sql'))
    const scanner = new FenceEndScanner(opener, { page: 0, offset: openerOffset })
    expect(scanner.feed(0, p0, openerOffset)).toBeUndefined()
    expect(scanner.feed(1, p1, 0)).toBeUndefined()
    const bounds = requireValue(scanner.feed(2, p2, 0))
    expect(bounds.closedByFence).toBe(true)
    expect(bounds.bodyStart).toEqual({ page: 0, offset: p0.indexOf('SELECT 1;') })
    expect(bounds.bodyEnd).toEqual({ page: 1, offset: p1.length - 1 })
    expect(bounds.replaceEnd).toEqual({ page: 2, offset: 0 })
    expect(bounds.blockEnd).toEqual({ page: 2, offset: 5 })

    const body = await readBufferedTextRange(fenceBodyRange(bounds), pages.length, i => pages[i], 1024 * 1024)
    expect(body).toBe('SELECT 1;\n```\nnot closed\nSELECT 2;\n')
  })

  it('handles blockquote termination, unclosed EOF fences and lines crossing page boundaries', async() => {
    const quoted = '> ```sql\n> SELECT 1;\nOutside quote\n'
    const qOpener = requireValue(parseFenceOpener('> ```sql'))
    const qBounds = requireValue(resolveFenceBoundsInWindow([{ index: 0, normalized: quoted }], qOpener, { page: 0, offset: 0 }, true))
    expect(qBounds.closedByFence).toBe(false)
    expect(qBounds.blockEnd).toEqual({ page: 0, offset: quoted.indexOf('Outside quote') })
    expect(unformatFenceBody(quoted.slice(qBounds.bodyStart.offset, qBounds.bodyEnd.offset), qOpener)).toBe('SELECT 1;')

    const unclosed = '```sql\nSELECT 1;\nSELECT 2;'
    const uOpener = requireValue(parseFenceOpener('```sql'))
    const uBounds = requireValue(resolveFenceBoundsInWindow([{ index: 0, normalized: unclosed }], uOpener, { page: 0, offset: 0 }, true))
    expect(uBounds.closedByFence).toBe(false)
    expect(uBounds.hadTrailingNewline).toBe(false)
    expect(unclosed.slice(uBounds.bodyStart.offset, uBounds.bodyEnd.offset)).toBe('SELECT 1;\nSELECT 2;')

    // Closing fence split across page 0 and page 1 without an intervening newline.
    const split0 = '~~~sql\nSELECT 1;\n~~'
    const split1 = '~\n# Tail\n'
    const sOpener = requireValue(parseFenceOpener('~~~sql'))
    const sBounds = requireValue(resolveFenceBoundsInWindow([
      { index: 0, normalized: split0 },
      { index: 1, normalized: split1 }
    ], sOpener, { page: 0, offset: 0 }, true))
    expect(sBounds.closedByFence).toBe(true)
    expect(sBounds.replaceEnd).toEqual({ page: 0, offset: split0.lastIndexOf('~~') })
    expect(sBounds.blockEnd).toEqual({ page: 1, offset: 2 })
  })

  it('tracks openingFenceStart and openingFenceBodyStart in MarkdownContextIndex across pages', () => {
    const index = new MarkdownContextIndex(undefined, true)
    const p0 = '# Intro\n\n~~~sql\nSELECT 1;\n'
    const p1 = 'SELECT 2;\n'
    const p2 = 'SELECT 3;\n~~~\n\n# After\n'
    index.addPage(p0, false)
    index.addPage(p1, false)
    index.addPage(p2, true)

    const ctx1 = index.context(1, 2, [], 3)
    expect(ctx1.openingFence).toBe('~~~sql')
    expect(ctx1.openingFenceStart).toEqual({ page: 0, offset: p0.indexOf('~~~sql') })
    expect(ctx1.openingFenceBodyStart).toEqual({ page: 0, offset: p0.indexOf('SELECT 1;') })

    const found = findOpeningFenceAtPrefix(
      [{ index: 1, normalized: p1 }, { index: 2, normalized: p2 }],
      p1.length,
      {
        opening: requireValue(ctx1.openingFence),
        start: requireValue(ctx1.openingFenceStart),
        bodyStart: requireValue(ctx1.openingFenceBodyStart)
      }
    )
    expect(found?.blockStart).toEqual(ctx1.openingFenceStart)
    expect(found?.bodyStart).toEqual(ctx1.openingFenceBodyStart)
  })

  it('defers to async resolution when a resumed cross-page window closes on line 0', () => {
    const opener = requireValue(parseFenceOpener('```sql'))
    const result = resolveFenceBoundsInWindow(
      [{ index: 1, normalized: '```\n# After\n' }],
      opener,
      { page: 0, offset: 0 },
      true,
      { page: 0, offset: 7 }
    )
    expect(result).toBeNull()
  })

  it('streams arbitrarily long closing fences, trailing whitespace, page splits and non-blank suffixes', () => {
    const longSpaceCloser = `~~~${' '.repeat(4110)}`
    const doc = `# Before\n\n~~~sql\nSELECT 1;\nSELECT 2;\n${longSpaceCloser}\n\n# After\n`
    const opener = requireValue(parseFenceOpener('~~~sql'))
    const openerOffset = doc.indexOf('~~~sql')
    const bounds = requireValue(resolveFenceBoundsInWindow(
      [{ index: 0, normalized: doc }],
      opener,
      { page: 0, offset: openerOffset },
      true
    ))
    expect(bounds.closedByFence).toBe(true)
    expect(doc.slice(bounds.bodyStart.offset, bounds.bodyEnd.offset)).toBe('SELECT 1;\nSELECT 2;')
    expect(doc.slice(bounds.blockEnd.offset)).toBe('\n# After\n')

    // Long closing marker + trailing spaces split across three pages.
    const p0 = `~~~~sql\nSELECT 1;\n${'~'.repeat(3000)}`
    const p1 = `${'~'.repeat(2500)}${' '.repeat(3000)}`
    const p2 = `${' '.repeat(2500)}\t\n# Tail\n`
    const longOpener = requireValue(parseFenceOpener('~~~~sql'))
    const splitBounds = requireValue(resolveFenceBoundsInWindow([
      { index: 0, normalized: p0 },
      { index: 1, normalized: p1 },
      { index: 2, normalized: p2 }
    ], longOpener, { page: 0, offset: 0 }, true))
    expect(splitBounds.closedByFence).toBe(true)
    expect(splitBounds.bodyEnd).toEqual({ page: 0, offset: p0.indexOf('SELECT 1;') + 'SELECT 1;'.length })
    expect(splitBounds.replaceEnd).toEqual({ page: 0, offset: p0.indexOf('~', 8) })
    expect(splitBounds.blockEnd).toEqual({ page: 2, offset: p2.indexOf('# Tail') })

    // A non-blank character after 5000 spaces disqualifies the line as a closing fence.
    const fakeCloser = `~~~${' '.repeat(5000)}x`
    const nonCloserDoc = `~~~sql\nSELECT 1;\n${fakeCloser}\nSELECT 2;\n~~~\n# End\n`
    const nonCloserBounds = requireValue(resolveFenceBoundsInWindow(
      [{ index: 0, normalized: nonCloserDoc }],
      opener,
      { page: 0, offset: 0 },
      true
    ))
    expect(nonCloserBounds.closedByFence).toBe(true)
    expect(nonCloserDoc.slice(nonCloserBounds.bodyStart.offset, nonCloserBounds.bodyEnd.offset))
      .toBe(`SELECT 1;\n${fakeCloser}\nSELECT 2;`)

    // Nested blockquoted closing fence with >4096 trailing spaces and quote-loss termination on long lines.
    const qOpener = requireValue(parseFenceOpener('> >   ~~~~sql'))
    const qDoc = `> >   ~~~~sql\n> >   SELECT 1;\n> >   ~~~~${' '.repeat(4500)}\n> > After\n`
    const qBounds = requireValue(resolveFenceBoundsInWindow(
      [{ index: 0, normalized: qDoc }],
      qOpener,
      { page: 0, offset: 0 },
      true
    ))
    expect(qBounds.closedByFence).toBe(true)
    expect(unformatFenceBody(qDoc.slice(qBounds.bodyStart.offset, qBounds.bodyEnd.offset), qOpener)).toBe('SELECT 1;')
    expect(qDoc.slice(qBounds.blockEnd.offset)).toBe('> > After\n')
  })
})
