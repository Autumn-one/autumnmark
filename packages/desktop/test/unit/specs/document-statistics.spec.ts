import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  DOCUMENT_STATISTICS_METRIC_STORAGE_KEY,
  loadStatusFields,
  setStatusField,
  statusFields
} from '@/components/titleBar/documentStatisticsPersistence'
import { encodingGroups, encodingId, encodingLabel, encodingTarget } from '@shared/fileEncoding'
import {
  formatCount,
  formatCountPair,
  formatTimestamp
} from '@/components/titleBar/documentStatisticsFormat'

describe('document statistics persistence', () => {
  beforeEach(() => {
    localStorage.clear()
    statusFields.value = loadStatusFields()
  })

  it('defaults to words when no metric was saved', () => {
    expect(loadStatusFields()).toEqual(['word'])
  })

  it('retains a legacy choice and synchronizes changes from other windows', () => {
    localStorage.setItem(DOCUMENT_STATISTICS_METRIC_STORAGE_KEY, 'character')
    window.dispatchEvent(new StorageEvent('storage', { key: DOCUMENT_STATISTICS_METRIC_STORAGE_KEY }))
    expect(statusFields.value).toEqual(['character'])
    setStatusField('encoding', true)
    setStatusField('word', true)
    expect(loadStatusFields()).toEqual(['word', 'character', 'encoding'])
    localStorage.clear()
    window.dispatchEvent(new StorageEvent('storage'))
    expect(statusFields.value).toEqual(['word'])
  })

  it('remembers an explicit icon-only preference', () => {
    setStatusField('word', false)
    expect(loadStatusFields()).toEqual([])
  })

  it.each(['lines', '["lines"]', 'null', '{}'])('ignores invalid stored values such as %s', value => {
    localStorage.setItem(DOCUMENT_STATISTICS_METRIC_STORAGE_KEY, value)
    expect(loadStatusFields()).toEqual(['word'])
  })

  it('does not throw when storage access fails', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementationOnce(() => {
      throw new Error('storage unavailable')
    })

    expect(loadStatusFields()).toEqual(['word'])
    vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => { throw new Error('storage unavailable') })
    setStatusField('encoding', true)
    expect(statusFields.value).toEqual(['word', 'encoding'])
    vi.restoreAllMocks()
  })
})

describe('file encoding choices', () => {
  it('uses short names without losing byte order, BOM or the current legacy alias', () => {
    expect(encodingLabel({ encoding: 'utf16be', isBom: true })).toBe('UTF-16 BE BOM')
    expect(encodingLabel({ encoding: 'gbk', isBom: false })).toBe('GBK')
    expect(encodingId({ encoding: 'windows1250', isBom: false })).toBe('cp1250')
    expect(encodingLabel({ encoding: 'macintosh', isBom: false })).toBe('macintosh')
  })

  it('only offers validated targets supported by the corresponding writer', () => {
    const paged = encodingGroups(true).flat().map(option => option.id)
    expect(new Set(paged).size).toBe(17)
    expect(paged).toContain('gbk')
    expect(paged).toContain('cp1250')
    expect(paged).not.toContain('ascii')
    expect(encodingTarget('utf8-bom', true)).toEqual({ encoding: 'utf8', isBom: true })
    expect(encodingTarget('ascii', false)).toEqual({ encoding: 'ascii', isBom: false })
    expect(encodingTarget('gbk-bom', false)).toBeUndefined()
    expect(encodingTarget('utf32le', true)).toBeUndefined()
    expect(encodingTarget('__proto__', false)).toBeUndefined()
  })
})

describe('document statistics formatting', () => {
  it('puts the selection before the document count', () => {
    expect(formatCountPair(5, 3, 'en')).toBe('3 / 5')
  })

  it('omits the selection when there is no selection', () => {
    expect(formatCountPair(5, undefined, 'en')).toBe('5')
  })

  it('localizes number grouping', () => {
    expect(formatCount(1024, 'en')).toBe('1,024')
    expect(formatCount(1024, 'de')).toBe('1.024')
  })

  it('formats a valid timestamp and rejects unavailable values', () => {
    const formatted = formatTimestamp(Date.UTC(2026, 9, 19, 10, 23), 'en')
    expect(formatted).toContain('2026')
    expect(formatTimestamp(0, 'en')).toBeNull()
    expect(formatTimestamp(Number.NaN, 'en')).toBeNull()
  })
})
