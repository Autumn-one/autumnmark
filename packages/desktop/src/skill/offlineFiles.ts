import { createHash, randomUUID } from 'node:crypto'
import { lstat, mkdir, mkdtemp, readdir, readFile, realpath, rename, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, extname, isAbsolute, join, resolve } from 'node:path'
import { maxSkillMarkdownLength } from '@shared/autumnmarkSkill'
import { embeddedImageExtension } from '@shared/embeddedImage'
import {
  applySkillTextEdits,
  projectSkillMedia,
  restoreSkillMedia,
  sliceMarkdownLines,
  type SkillMediaItem,
  type SkillMediaKind,
  type SkillTextEdit
} from '@shared/skillMedia'
import { compactImageMime, decodeCompactImage } from '../main/filesystem/compactImage/codec'

export const maxOfflineFileBytes = 256 * 1024 * 1024

export interface OpenDocumentHint {
  target: string
  editable: boolean
}

export type FindOpenDocument = (canonicalPath: string) => Promise<OpenDocumentHint | undefined>

type FileEncoding = 'utf8' | 'utf16le' | 'utf16be'

interface DecodedTextFile {
  text: string
  encoding: FileEncoding
  bom: boolean
  revision: string
  mode: number
  canonicalPath: string
}

const markdownExtensions = new Set([
  '.md', '.markdown', '.mdown', '.mkdn', '.mkd', '.mdwn', '.mdtxt', '.mdtext', '.mdx'
])

const ignoredDirectories = new Set([
  '.git', 'node_modules', 'dist', 'out', '.next', '.nuxt', '.turbo', '.cache', 'target', '__pycache__'
])

export function normalizeComparePath(filePath: string): string {
  const resolved = resolve(filePath)
  return process.platform === 'win32' || process.platform === 'darwin'
    ? resolved.toLowerCase()
    : resolved
}

function decodeBuffer(bytes: Buffer): { text: string; encoding: FileEncoding; bom: boolean } {
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf16le'
    : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf16be' : 'utf8'
  const bom = encoding !== 'utf8' || (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf)
  try {
    const label = encoding === 'utf8' ? 'utf-8' : encoding === 'utf16le' ? 'utf-16le' : 'utf-16be'
    const text = new TextDecoder(label, { fatal: true }).decode(bytes)
    if (encoding === 'utf8' && text.includes('\0')) throw new Error('binary-file')
    return { text, encoding, bom }
  } catch (error) {
    throw new Error('unsupported-encoding', { cause: error })
  }
}

function encodeBuffer(text: string, encoding: FileEncoding, bom: boolean): Buffer {
  if (encoding === 'utf16le') {
    const body = Buffer.from(text, 'utf16le')
    return bom ? Buffer.concat([Buffer.from([0xff, 0xfe]), body]) : body
  }
  if (encoding === 'utf16be') {
    const body = Buffer.from(text, 'utf16le')
    body.swap16()
    return bom ? Buffer.concat([Buffer.from([0xfe, 0xff]), body]) : body
  }
  const body = Buffer.from(text, 'utf8')
  return bom ? Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), body]) : body
}

async function readTextFile(inputPath: string): Promise<DecodedTextFile> {
  const resolved = resolve(inputPath)
  let info
  try {
    info = await stat(resolved)
  } catch (error) {
    const code = (error as NodeJS.ErrnoException)?.code
    if (code === 'ENOENT' || code === 'ENOTDIR') throw new Error('file-not-found', { cause: error })
    throw error
  }
  if (!info.isFile()) throw new Error('invalid-file')
  if (info.size > maxOfflineFileBytes) throw new Error('file-too-large')
  const canonicalPath = await realpath(resolved).catch(() => resolved)
  const bytes = await readFile(canonicalPath)
  const revision = createHash('sha256').update(bytes).digest('hex')
  const decoded = decodeBuffer(bytes)
  return { ...decoded, revision, mode: info.mode, canonicalPath }
}

async function writeFileAtomic(targetPath: string, data: Buffer, mode?: number, expectedRevision?: string): Promise<void> {
  const dir = dirname(targetPath)
  await mkdir(dir, { recursive: true })
  const tempPath = join(dir, `.autumnmark-tmp-${randomUUID()}`)
  try {
    await writeFile(tempPath, data, mode !== undefined ? { mode } : undefined)
    if (expectedRevision) {
      // The open-document query and staging write both allow other editors to save.
      const live = await readFile(targetPath)
      const revision = createHash('sha256').update(live).digest('hex')
      if (revision !== expectedRevision) throw new Error('file-changed')
    }
    await rename(tempPath, targetPath)
  } catch (error) {
    await rm(tempPath, { force: true }).catch(() => {})
    throw error
  }
}

function extensionForMime(mime: string): string {
  try {
    return embeddedImageExtension(mime)
  } catch {
    return 'bin'
  }
}

export async function readOfflineFile(
  filePath: string,
  options: { startLine?: number; endLine?: number; findOpenDocument?: FindOpenDocument } = {}
): Promise<{
  status: 'ok'
  path: string
  revision: string
  markdown: string
  totalLines: number
  startLine: number
  endLine: number
  truncated: boolean
  media: SkillMediaItem[]
  openInAutumnMark?: OpenDocumentHint
}> {
  if (!filePath) throw new Error('invalid-request')
  const file = await readTextFile(filePath)
  const projection = projectSkillMedia(file.text, { compactMime: compactImageMime })
  const sliced = sliceMarkdownLines(projection.markdown, options.startLine, options.endLine, maxSkillMarkdownLength)
  const openInAutumnMark = options.findOpenDocument
    ? await options.findOpenDocument(file.canonicalPath)
    : undefined

  return {
    status: 'ok',
    path: file.canonicalPath,
    revision: file.revision,
    markdown: sliced.markdown,
    totalLines: sliced.totalLines,
    startLine: sliced.startLine,
    endLine: sliced.endLine,
    truncated: sliced.truncated,
    media: projection.media,
    ...(openInAutumnMark ? { openInAutumnMark } : {})
  }
}

export interface OfflineEditInput {
  path: string
  revision: string
  markdown?: string
  edits?: SkillTextEdit[]
  force?: boolean
}

const pendingEdits = new Map<string, Promise<void>>()

export async function editOfflineFile(
  input: OfflineEditInput,
  findOpenDocument?: FindOpenDocument
): Promise<
  | { status: 'ok'; path: string; revision: string; changed: boolean }
  | { status: 'error'; error: 'document-open-in-autumnmark'; target: string; editable: boolean }
> {
  if (!input || typeof input.path !== 'string' || !input.path.trim() ||
      typeof input.revision !== 'string' || !/^[a-f0-9]{64}$/.test(input.revision)) {
    throw new Error('invalid-request')
  }
  const hasMarkdown = typeof input.markdown === 'string'
  const hasEdits = Array.isArray(input.edits)
  if (hasMarkdown === hasEdits) throw new Error('invalid-request')

  const target = await realpath(resolve(input.path)).catch(() => resolve(input.path))
  const key = process.platform === 'win32' ? target.toLowerCase() : target
  const previous = pendingEdits.get(key)
  let release!: () => void
  const current = new Promise<void>(resolve => { release = resolve })
  pendingEdits.set(key, current)
  try {
    await previous
    return await editCurrentFile(input, target, findOpenDocument)
  } finally {
    release()
    if (pendingEdits.get(key) === current) pendingEdits.delete(key)
  }
}

async function editCurrentFile(
  input: OfflineEditInput, target: string, findOpenDocument?: FindOpenDocument
): ReturnType<typeof editOfflineFile> {
  const file = await readTextFile(target)
  if (!input.force && findOpenDocument) {
    const open = await findOpenDocument(file.canonicalPath)
    if (open) {
      return { status: 'error', error: 'document-open-in-autumnmark', target: open.target, editable: open.editable }
    }
  }
  if (file.revision !== input.revision) throw new Error('file-changed')

  const projection = projectSkillMedia(file.text, { compactMime: compactImageMime })
  const editedProjected = typeof input.markdown === 'string'
    ? input.markdown
    : applySkillTextEdits(projection.markdown, input.edits as SkillTextEdit[])
  const restored = restoreSkillMedia(editedProjected, file.text, projection)
  if (restored === file.text) {
    return { status: 'ok', path: file.canonicalPath, revision: file.revision, changed: false }
  }

  const encoded = encodeBuffer(restored, file.encoding, file.bom)
  if (decodeBuffer(encoded).text !== restored) throw new Error('unsupported-encoding')
  await writeFileAtomic(file.canonicalPath, encoded, file.mode, file.revision)
  const nextRevision = createHash('sha256').update(encoded).digest('hex')
  return { status: 'ok', path: file.canonicalPath, revision: nextRevision, changed: true }
}

export async function extractOfflineFileMedia(
  filePath: string,
  ref: string,
  outputPath?: string
): Promise<{
  status: 'ok'
  ref: string
  kind: SkillMediaKind
  mime: string
  bytes: number
  path: string
}> {
  if (!filePath || !ref) throw new Error('invalid-request')
  const file = await readTextFile(filePath)
  const projection = projectSkillMedia(file.text, { compactMime: compactImageMime })
  const span = projection.spans.find(item => item.ref === ref)
  if (!span) throw new Error('media-not-found')

  const rawToken = file.text.slice(span.start, span.end)
  let bytes: Buffer
  let mime = span.mime
  if (span.encoding === 'compact') {
    try {
      const decoded = decodeCompactImage(rawToken)
      bytes = decoded.bytes
      mime = decoded.mime
    } catch {
      throw new Error('media-decode-failed')
    }
  } else {
    const comma = rawToken.indexOf(',')
    if (comma < 0) throw new Error('media-decode-failed')
    bytes = Buffer.from(rawToken.slice(comma + 1), 'base64')
  }

  let destination: string
  if (outputPath) {
    destination = isAbsolute(outputPath) ? outputPath : resolve(outputPath)
  } else {
    const dir = await mkdtemp(join(tmpdir(), 'autumnmark-skill-media-'))
    const digest = createHash('sha256').update(bytes).digest('hex').slice(0, 16)
    destination = join(dir, `${digest}.${extensionForMime(mime)}`)
  }
  await writeFileAtomic(destination, bytes, 0o600)
  return {
    status: 'ok',
    ref: span.ref,
    kind: span.kind,
    mime,
    bytes: bytes.byteLength,
    path: destination
  }
}

export interface SearchFilesOptions {
  regex?: boolean
  ignoreCase?: boolean
  maxMatches?: number
}

export interface SearchMatch {
  path: string
  line: number
  text: string
}

async function collectMarkdownFiles(targetPath: string, out: string[]): Promise<void> {
  const info = await lstat(targetPath)
  if (info.isSymbolicLink()) return
  if (info.isFile()) {
    out.push(targetPath)
    return
  }
  if (!info.isDirectory()) return
  const entries = await readdir(targetPath, { withFileTypes: true })
  entries.sort((a, b) => a.name.localeCompare(b.name))
  for (const entry of entries) {
    if (entry.isSymbolicLink()) continue
    const full = join(targetPath, entry.name)
    if (entry.isDirectory()) {
      if (ignoredDirectories.has(entry.name)) continue
      await collectMarkdownFiles(full, out)
    } else if (entry.isFile() && markdownExtensions.has(extname(entry.name).toLowerCase())) {
      out.push(full)
    }
  }
}

export async function searchOfflineFiles(
  targetPath: string,
  query: string,
  options: SearchFilesOptions = {}
): Promise<{
  status: 'ok'
  matches: SearchMatch[]
  truncated: boolean
  filesSearched: number
}> {
  if (!targetPath || !query) throw new Error('invalid-request')
  const resolved = resolve(targetPath)
  try {
    await lstat(resolved)
  } catch (error) {
    const code = (error as NodeJS.ErrnoException)?.code
    if (code === 'ENOENT' || code === 'ENOTDIR') throw new Error('file-not-found', { cause: error })
    throw error
  }

  let matcher: RegExp | undefined
  if (options.regex) {
    try {
      matcher = new RegExp(query, options.ignoreCase ? 'i' : '')
    } catch {
      throw new Error('invalid-pattern')
    }
  }
  const needle = options.ignoreCase ? query.toLowerCase() : query
  const maxMatches = Math.max(1, Math.min(options.maxMatches ?? 200, 1000))

  const files: string[] = []
  await collectMarkdownFiles(resolved, files)

  const matches: SearchMatch[] = []
  let truncated = false
  let filesSearched = 0

  for (const filePath of files) {
    if (matches.length >= maxMatches) {
      truncated = true
      break
    }
    let file: DecodedTextFile
    try {
      file = await readTextFile(filePath)
    } catch {
      continue
    }
    filesSearched++
    const projection = projectSkillMedia(file.text)
    const lines = projection.markdown.split(/\r?\n/)
    for (let i = 0; i < lines.length; i++) {
      const lineText = lines[i]
      const hit = matcher
        ? matcher.test(lineText)
        : (options.ignoreCase ? lineText.toLowerCase().includes(needle) : lineText.includes(needle))
      if (hit) {
        matches.push({
          path: file.canonicalPath,
          line: i + 1,
          text: lineText.length > 400 ? lineText.slice(0, 400) + '…' : lineText
        })
        if (matches.length >= maxMatches) {
          truncated = true
          break
        }
      }
    }
  }

  return { status: 'ok', matches, truncated, filesSearched }
}
