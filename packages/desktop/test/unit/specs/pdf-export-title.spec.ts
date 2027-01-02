import { describe, expect, it } from 'vitest'
import { resolvePdfTitle } from '../../../src/main/filesystem/pdfExport'
import { readPdfInfoTitle } from '../../helpers/pdfInfo'

describe('resolvePdfTitle', () => {
  it('prefers trimmed custom title over filename and fallback', () => {
    expect(resolvePdfTitle('/docs/annual-report.pdf', '  Custom Title (2026) <A & B>  ', 'fallback')).toBe(
      'Custom Title (2026) <A & B>'
    )
  })

  it('falls back to exported filename without a trailing .pdf when custom title is empty or whitespace', () => {
    expect(resolvePdfTitle('/docs/年报.pdf', '', 'draft')).toBe('年报')
    expect(resolvePdfTitle('/docs/Annual Report.PDF', '   \t\n  ', 'draft')).toBe('Annual Report')
  })

  it('strips only one trailing .pdf suffix and preserves dots or extensionless names', () => {
    expect(resolvePdfTitle('/docs/release.v1.2.pdf')).toBe('release.v1.2')
    expect(resolvePdfTitle('/docs/release.v1.2')).toBe('release.v1.2')
    expect(resolvePdfTitle('/docs/archive.pdf.pdf')).toBe('archive.pdf')
  })

  it('falls back to fallbackTitle or Untitled when filename stem is empty', () => {
    expect(resolvePdfTitle('/docs/.pdf', '', 'My Fallback')).toBe('My Fallback')
    expect(resolvePdfTitle('/docs/   .pdf', '  ', '   ')).toBe('Untitled')
    expect(resolvePdfTitle('', undefined, undefined)).toBe('Untitled')
  })
})

describe('readPdfInfoTitle', () => {
  it('reads /Title from the trailer /Info object and ignores outline /Title entries', () => {
    const sample = Buffer.from(
      '%PDF-1.4\n' +
      '1 0 obj\n<< /Title (Outline Heading) >>\nendobj\n' +
      '2 0 obj\n<< /Title (Report \\(2026\\) <A & B>) /Producer (Skia/PDF) >>\nendobj\n' +
      'trailer\n<< /Size 3 /Info 2 0 R >>\n%%EOF\n',
      'latin1'
    )
    expect(readPdfInfoTitle(sample)).toBe('Report (2026) <A & B>')
  })

  it('decodes UTF-16BE hex /Title strings with CJK and punctuation', () => {
    const title = '年报 (2026) <A & B>'
    const utf16be = Buffer.alloc(2 + title.length * 2)
    utf16be[0] = 0xfe
    utf16be[1] = 0xff
    for (let i = 0; i < title.length; i++) {
      utf16be.writeUInt16BE(title.charCodeAt(i), 2 + i * 2)
    }
    const sample = Buffer.from(
      '%PDF-1.4\n' +
      '1 0 obj\n<< /Title (Wrong Bookmark Title) >>\nendobj\n' +
      `2 0 obj\n<< /Title <${utf16be.toString('hex').toUpperCase()}> >>\nendobj\n` +
      'trailer\n<< /Size 3 /Info 2 0 R >>\n%%EOF\n',
      'latin1'
    )
    expect(readPdfInfoTitle(sample)).toBe(title)
  })

  it('returns null when /Info has no /Title entry', () => {
    const sample = Buffer.from(
      '%PDF-1.4\n' +
      '1 0 obj\n<< /Title (Bookmark Only) >>\nendobj\n' +
      '2 0 obj\n<< /Producer (Skia/PDF) >>\nendobj\n' +
      'trailer\n<< /Size 3 /Info 2 0 R >>\n%%EOF\n',
      'latin1'
    )
    expect(readPdfInfoTitle(sample)).toBeNull()
  })
})
