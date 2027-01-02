import { ENCODING_NAME_MAP } from 'common/encoding'
import { viewportEditingLocked, type FileEncoding, type IFileState } from './types/files'

const unicode = ['utf8', 'utf16le', 'utf16be'] as const
const multibyte = ['gbk', 'gb18030', 'big5', 'shiftjis', 'euckr'] as const
const singleByte = ['cp1252', 'cp1251', 'cp1250', 'koi8r', 'iso88591', 'iso88592'] as const

export type UnicodeEncoding = typeof unicode[number]
export type MultibyteLegacyEncoding = typeof multibyte[number]
export type LegacyEncoding = typeof singleByte[number] | MultibyteLegacyEncoding
export type BufferedEncoding = UnicodeEncoding | LegacyEncoding

const multibyteLegacy: ReadonlySet<string> = new Set(multibyte)
const legacy: ReadonlySet<string> = new Set([...singleByte, ...multibyte])
const buffered: ReadonlySet<string> = new Set([...unicode, ...legacy])

export const isMultibyteLegacy = (encoding?: string): encoding is MultibyteLegacyEncoding =>
  encoding !== undefined && multibyteLegacy.has(encoding)
export const isLegacyEncoding = (encoding?: string): encoding is LegacyEncoding =>
  encoding !== undefined && legacy.has(encoding)
export const isBufferedMarkdownEncoding = (encoding: string): encoding is BufferedEncoding =>
  buffered.has(encoding)

export const encodingId = ({ encoding, isBom }: FileEncoding): string =>
  (encoding === 'windows1250' ? 'cp1250' : encoding) + (isBom ? '-bom' : '')

export function encodingLabel({ encoding, isBom }: FileEncoding): string {
  const name = ENCODING_NAME_MAP[encoding === 'cp1250' ? 'windows1250' : encoding] ?? encoding
  const shortName = name.match(/\(([^()]+)\)$/)?.[1] ?? name
  return shortName + (isBom ? ' BOM' : '')
}

const targets = new Map<string, FileEncoding>()
for (const name of Object.keys(ENCODING_NAME_MAP)) {
  const encoding = name === 'windows1250' ? 'cp1250' : name
  targets.set(encoding, { encoding, isBom: false })
}
for (const encoding of unicode) {
  targets.set(encoding + '-bom', { encoding, isBom: true })
}

export function encodingTarget(id: string, paged: boolean): FileEncoding | undefined {
  const target = targets.get(id)
  if (!target || (paged && !isBufferedMarkdownEncoding(target.encoding))) return
  return { ...target }
}

const common = [
  'utf8', 'utf8-bom', 'utf16le-bom', 'utf16be-bom', 'gb18030', 'gbk', 'big5',
  'shiftjis', 'euckr', 'cp1252', 'iso88591', 'ascii'
]

export function encodingGroups(paged: boolean) {
  const more = [...targets.keys()].filter(id => !common.includes(id))
  return [common, more].map(group => group.flatMap(id => {
    const target = encodingTarget(id, paged)
    return target ? [{ id, label: encodingLabel(target) }] : []
  }))
}

export function canChangeEncoding(file: IFileState): boolean {
  return !file.readOnly && !file.modeChanging && !file.diskConflict && !file.diskMissing &&
    !file.isReleaseNotice && !file.encodingChanging && !file.largeFilePreparing && !viewportEditingLocked(file)
}
