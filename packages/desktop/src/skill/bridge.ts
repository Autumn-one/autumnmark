import { copyFile, lstat, mkdir, readdir, readFile, realpath } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import {
  editOfflineFile,
  extractOfflineFileMedia,
  normalizeComparePath,
  readOfflineFile,
  searchOfflineFiles,
  type FindOpenDocument,
  type OfflineEditInput
} from './offlineFiles'

interface InstanceInfo {
  instance: string
  port: number
  token: string
}

interface RawDocument {
  id: string
  windowId: number
  name: string
  path: string
  editable: boolean
  active: boolean
}

interface RawTheme {
  id: string
  name: string
  base: string
  scope: 'draft' | 'active'
}

interface TargetsPayload {
  incomplete?: boolean
  documents: RawDocument[]
  theme?: RawTheme
  activeTheme?: RawTheme
  activeEditorId?: number | null
  editorFocusedAt?: number
  focusedAt: number
}

interface LiveInstance {
  instance: InstanceInfo
  targets: TargetsPayload
}

interface DocumentEntry {
  instance: InstanceInfo
  document: RawDocument
  target: string
}

interface ThemeEntry {
  instance: InstanceInfo
  theme: RawTheme
  target: string
}

interface ParsedSession {
  instanceId: string
  sessionId: string
  token: string
}

const root = join(process.env.MARKTEXT_TEST_SKILL_HOME ?? homedir(), '.autumnmark', 'skill', 'instances')
const registryName = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.json$/i
const sessionFormat = /^([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i

function parseSession(value: unknown): ParsedSession {
  if (typeof value !== 'string') throw new Error('invalid-request')
  const match = sessionFormat.exec(value)
  if (!match) throw new Error('document-target-changed')
  return { instanceId: match[1], sessionId: match[2], token: value }
}

function extractOption(args: string[], flag: string): { value: string | undefined; rest: string[] } {
  const index = args.indexOf(flag)
  if (index === -1) return { value: undefined, rest: args }
  const value = args[index + 1]
  if (!value || value.startsWith('--')) throw new Error('invalid-request')
  return { value, rest: [...args.slice(0, index), ...args.slice(index + 2)] }
}

function extractSessionArg(args: string[]): { session: ParsedSession | undefined; rest: string[] } {
  const { value, rest } = extractOption(args, '--session')
  return { session: value === undefined ? undefined : parseSession(value), rest }
}

function parsePositiveInt(value: string | undefined): number | undefined {
  if (value === undefined) return undefined
  if (!/^\d+$/.test(value)) throw new Error('invalid-request')
  const parsed = Number(value)
  if (!Number.isSafeInteger(parsed) || parsed < 1) throw new Error('invalid-request')
  return parsed
}

async function request(instance: InstanceInfo, input: Record<string, unknown>): Promise<Record<string, unknown>> {
  const response = await fetch(`http://127.0.0.1:${instance.port}/skill`, {
    method: 'POST',
    redirect: 'error',
    headers: { Authorization: `Bearer ${instance.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(7000)
  })
  const result = await response.json() as Record<string, unknown>
  if (!response.ok || result.status !== 'ok') {
    throw new Error(typeof result.error === 'string' && result.error ? result.error : 'operation-failed')
  }
  return result
}

async function catalog(): Promise<LiveInstance[]> {
  let names: string[]
  try {
    names = await readdir(root)
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === 'ENOENT') return []
    throw error
  }
  const live = await Promise.all(names.filter(name => registryName.test(name)).map(async name => {
    const filePath = join(root, name)
    let instance: Partial<InstanceInfo> | null
    try {
      const info = await lstat(filePath)
      if (!info.isFile() || info.size > 1024) return undefined
      instance = JSON.parse(await readFile(filePath, 'utf8')) as Partial<InstanceInfo> | null
    } catch (error) {
      const code = (error as NodeJS.ErrnoException)?.code
      if (code === 'ENOENT' || error instanceof SyntaxError) return undefined
      throw error
    }
    if (!instance || typeof instance.instance !== 'string' || instance.instance + '.json' !== name ||
      typeof instance.port !== 'number' || !Number.isInteger(instance.port) || instance.port < 1 || instance.port > 65535 ||
      typeof instance.token !== 'string' || !/^[a-f0-9]{64}$/.test(instance.token)) return undefined
    const validInstance: InstanceInfo = { instance: instance.instance, port: instance.port, token: instance.token }
    try {
      const targets = await request(validInstance, { action: 'targets' }) as unknown as TargetsPayload
      return { instance: validInstance, targets }
    } catch (error) {
      const causeCode = (error as { cause?: { code?: string } })?.cause?.code
      if (causeCode !== 'ECONNREFUSED' && causeCode !== 'ECONNRESET') throw error
      return undefined
    }
  }))
  return live
    .filter((entry): entry is LiveInstance => entry !== undefined)
    .sort((left, right) => right.targets.focusedAt - left.targets.focusedAt)
}

function listDocuments(instances: LiveInstance[]): DocumentEntry[] {
  return instances.flatMap(({ instance, targets }) => targets.documents.map(document => ({
    instance,
    document,
    target: instance.instance + '/' + document.windowId + '/' + document.id
  })))
}

function themeSelection(instance: InstanceInfo, theme: RawTheme): ThemeEntry {
  return { instance, theme, target: instance.instance + '/' + theme.scope + '/' + theme.id }
}

function listTheme(instances: LiveInstance[]): ThemeEntry {
  const entry = instances.find(({ targets }) => targets.theme?.scope === 'draft') ?? instances[0]
  if (!entry?.targets.theme) throw new Error('theme-unavailable')
  return themeSelection(entry.instance, entry.targets.theme)
}

function appliedTheme({ targets }: LiveInstance): RawTheme | undefined {
  return targets.activeTheme ?? (targets.theme?.scope === 'active' ? targets.theme : undefined)
}

function listThemes(instances: LiveInstance[]): ThemeEntry[] {
  return instances.flatMap(entry => {
    const current = entry.targets.theme
    const themes = current?.scope === 'draft' ? [current, appliedTheme(entry)] : [appliedTheme(entry)]
    return themes.filter((item): item is RawTheme => Boolean(item)).map(theme => themeSelection(entry.instance, theme))
  })
}

function selectTheme(instances: LiveInstance[], requested: string | undefined): ThemeEntry {
  if (!requested) return listTheme(instances)
  const selection = listThemes(instances).find(theme => theme.target === requested)
  if (!selection) throw new Error('theme-target-changed')
  return selection
}

function editorInstance(instances: LiveInstance[]): LiveInstance | undefined {
  return instances
    .filter(({ targets }) => targets.activeEditorId === undefined ? targets.documents.length > 0 : targets.activeEditorId !== null)
    .sort((left, right) => (right.targets.editorFocusedAt ?? right.targets.focusedAt) -
      (left.targets.editorFocusedAt ?? left.targets.focusedAt))[0]
}

function selectEditorTheme(instances: LiveInstance[]): ThemeEntry {
  const entry = editorInstance(instances)
  if (!entry) throw new Error('editor-theme-unavailable')
  const theme = appliedTheme(entry)
  if (!theme) throw new Error('skill-app-update-required')
  return themeSelection(entry.instance, theme)
}

function publicDocument({ document: { name, path, editable, active, windowId }, target }: DocumentEntry) {
  return { target, name, path, editable, active, windowId }
}

function selectDocument(
  documents: DocumentEntry[],
  confirmed?: string,
  incomplete = false
): DocumentEntry | { status: 'no-documents' } | { status: 'confirmation-required'; documents: ReturnType<typeof publicDocument>[] } {
  if (!documents.length && incomplete) throw new Error('window-not-ready')
  if (!documents.length) return { status: 'no-documents' }
  if (!confirmed && (incomplete || documents.length > 1)) {
    return { status: 'confirmation-required', documents: documents.map(publicDocument) }
  }
  const selection = confirmed ? documents.find(item => item.target === confirmed) : documents[0]
  if (!selection) throw new Error('document-target-changed')
  if (!selection.document.editable) throw new Error('document-unavailable')
  return selection
}

function selectCurrentDocument(
  instances: LiveInstance[]
): DocumentEntry | { status: 'no-current-document' } | { status: 'no-documents' } | { status: 'confirmation-required'; documents: ReturnType<typeof publicDocument>[] } {
  const entry = editorInstance(instances)
  if (!entry) return { status: 'no-current-document' }
  const { activeEditorId } = entry.targets
  if (activeEditorId === undefined) return selectDocument(listDocuments(instances))
  const current = listDocuments([entry]).find(({ document }) => document.windowId === activeEditorId && document.active)
  if (!current) return { status: 'no-current-document' }
  if (!current.document.editable) throw new Error('document-unavailable')
  return current
}

async function readInput(filePath?: string): Promise<Record<string, unknown>> {
  let json = ''
  if (filePath) {
    const info = await lstat(filePath)
    if (!info.isFile() || info.size > 6_004_096) throw new Error('invalid-request-file')
    json = await readFile(filePath, 'utf8')
  } else {
    process.stdin.setEncoding('utf8')
    for await (const chunk of process.stdin) {
      json += chunk
      if (json.length > 6_004_096) throw new Error('request-too-large')
    }
  }
  const input = JSON.parse(json.replace(/^\uFEFF/, '')) as unknown
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('invalid-request')
  return input as Record<string, unknown>
}

const findOpenDocument: FindOpenDocument = async canonicalPath => {
  const instances = await catalog()
  const expected = normalizeComparePath(canonicalPath)
  for (const entry of listDocuments(instances)) {
    if (!entry.document.path) continue
    const candidatePath = await realpath(entry.document.path).catch(() => entry.document.path)
    if (normalizeComparePath(candidatePath) === expected) {
      return { target: entry.target, editable: entry.document.editable }
    }
  }
  if (instances.some(entry => entry.targets.incomplete)) throw new Error('window-not-ready')
  return undefined
}

async function maybeCopyExtractedMedia(
  result: Record<string, unknown>,
  outPath: string | undefined
): Promise<Record<string, unknown>> {
  if (!outPath || typeof result.path !== 'string') return result
  const destination = resolve(outPath)
  await mkdir(dirname(destination), { recursive: true })
  await copyFile(result.path, destination)
  return { ...result, path: destination }
}

async function run([action, ...args]: string[]): Promise<Record<string, unknown>> {
  if (action === 'read-file') {
    const startOpt = extractOption(args, '--start-line')
    const endOpt = extractOption(startOpt.rest, '--end-line')
    if (endOpt.rest.length !== 1) throw new Error('invalid-request')
    return readOfflineFile(endOpt.rest[0], {
      startLine: parsePositiveInt(startOpt.value),
      endLine: parsePositiveInt(endOpt.value),
      findOpenDocument: path => findOpenDocument(path).catch(() => undefined)
    })
  }
  if (action === 'edit-file') {
    const inputOpt = extractOption(args, '--input-file')
    if (inputOpt.rest.length) throw new Error('invalid-request')
    const input = await readInput(inputOpt.value)
    return editOfflineFile(input as unknown as OfflineEditInput, findOpenDocument)
  }
  if (action === 'extract-file-media') {
    const outOpt = extractOption(args, '--out')
    if (outOpt.rest.length !== 2) throw new Error('invalid-request')
    return extractOfflineFileMedia(outOpt.rest[0], outOpt.rest[1], outOpt.value)
  }
  if (action === 'search-files') {
    const maxOpt = extractOption(args, '--max-matches')
    let regex = false
    let ignoreCase = false
    const positional: string[] = []
    for (const token of maxOpt.rest) {
      if (token === '--regex') regex = true
      else if (token === '--ignore-case' || token === '-i') ignoreCase = true
      else if (token.startsWith('--')) throw new Error('invalid-request')
      else positional.push(token)
    }
    if (positional.length !== 2) throw new Error('invalid-request')
    return searchOfflineFiles(positional[0], positional[1], {
      regex,
      ignoreCase,
      maxMatches: parsePositiveInt(maxOpt.value)
    })
  }

  const readingDocument = action === 'read-document' || action === 'read-selection'
  const { session: readSession, rest: sessionRest } = readingDocument || action === 'extract-document-media'
    ? extractSessionArg(args)
    : { session: undefined, rest: args }
  const { value: lines, rest: selectionArgs } = action === 'read-selection'
    ? extractOption(sessionRest, '--context-lines')
    : { value: undefined, rest: sessionRest }
  if (action === 'read-selection' && (selectionArgs.length > 1 || (lines !== undefined && (!/^\d+$/.test(lines) || Number(lines) > 50)))) {
    throw new Error('invalid-request')
  }
  const contextLines = lines === undefined ? undefined : Number(lines)
  const { value: outPath, rest: documentArgs } = action === 'extract-document-media'
    ? extractOption(sessionRest, '--out')
    : { value: undefined, rest: selectionArgs }

  const scopedMeasurement = action === 'measure-theme' && args[0] === '--target'
  const measureTarget = scopedMeasurement ? args[1] : undefined
  if (scopedMeasurement && !measureTarget) throw new Error('invalid-theme-measurement')
  const [selected, argument, occurrence] = scopedMeasurement ? args.slice(2) : documentArgs
  if (selected === '--input-file' && !argument) throw new Error('invalid-request-file')
  const input = action === 'edit-document' || action === 'edit-theme'
    ? await readInput(selected === '--input-file' ? argument : undefined)
    : undefined

  const instances = await catalog()
  if (!instances.length) throw new Error('no-running-autumnmark')

  const incomplete = instances.some(entry => entry.targets.incomplete)
  if (action === 'targets') {
    const { theme, target } = listTheme(instances)
    return {
      status: 'ok',
      ...(incomplete ? { incomplete } : {}),
      documents: listDocuments(instances).map(publicDocument),
      theme: { ...theme, target },
      themes: listThemes(instances).map(({ theme: item, target: itemTarget }) => ({ ...item, target: itemTarget }))
    }
  }

  if (action === 'extract-document-media') {
    let targetArg: string | undefined
    let ref: string | undefined
    if (documentArgs.length === 1) {
      if (documentArgs[0] === '--editor') throw new Error('invalid-request')
      ref = documentArgs[0]
    } else if (documentArgs.length === 2) {
      targetArg = documentArgs[0]
      ref = documentArgs[1]
    } else {
      throw new Error('invalid-request')
    }
    if (readSession) {
      const entry = instances.find(({ instance }) => instance.instance === readSession.instanceId)
      if (!entry) throw new Error('document-target-changed')
      let id: string | undefined
      let windowId: number | undefined
      if (targetArg && targetArg !== '--editor') {
        const match = listDocuments([entry]).find(item => item.target === targetArg)
        if (!match) throw new Error('document-target-changed')
        id = match.document.id
        windowId = match.document.windowId
      }
      const result = await request(entry.instance, {
        action, id, windowId, confirmed: true, session: readSession.sessionId, ref
      })
      const doc = result.document as RawDocument | undefined
      if (!doc) throw new Error('skill-app-update-required')
      const target = entry.instance.instance + '/' + doc.windowId + '/' + doc.id
      const { document: _doc, session: _rawSession, ...payload } = result
      return maybeCopyExtractedMedia({
        ...publicDocument({ instance: entry.instance, document: doc, target }),
        documentPath: doc.path,
        ...payload,
        confirmed: target,
        session: readSession.token
      }, outPath)
    }
    const useEditor = targetArg === '--editor'
    const selection = useEditor ? selectCurrentDocument(instances) : selectDocument(listDocuments(instances), targetArg, incomplete)
    if ('status' in selection) return selection
    const { instance, document: { id, windowId }, target } = selection
    const confirmed = useEditor ? target : targetArg
    const result = await request(instance, {
      action, id, windowId, confirmed: !!confirmed, ref
    })
    const { document: _doc, session: rawSession, ...payload } = result
    const session = typeof rawSession === 'string' ? instance.instance + '/' + rawSession : undefined
    return maybeCopyExtractedMedia({
      ...publicDocument(selection),
      documentPath: selection.document.path,
      ...payload,
      ...(confirmed ? { confirmed } : {}),
      ...(session ? { session } : {})
    }, outPath)
  }

  if (readingDocument && readSession) {
    const entry = instances.find(({ instance }) => instance.instance === readSession.instanceId)
    if (!entry) throw new Error('document-target-changed')
    let id: string | undefined
    let windowId: number | undefined
    if (selected && selected !== '--editor') {
      const match = listDocuments([entry]).find(item => item.target === selected)
      if (!match) throw new Error('document-target-changed')
      id = match.document.id
      windowId = match.document.windowId
    }
    const result = await request(entry.instance, {
      action, id, windowId, confirmed: true, session: readSession.sessionId, contextLines
    })
    const doc = result.document as RawDocument | undefined
    if (!doc) throw new Error('skill-app-update-required')
    const target = entry.instance.instance + '/' + doc.windowId + '/' + doc.id
    const { document: _doc, session: _rawSession, ...payload } = result
    return {
      ...payload,
      ...publicDocument({ instance: entry.instance, document: doc, target }),
      confirmed: target,
      session: readSession.token
    }
  }

  if (readingDocument || action === 'edit-document') {
    const editSession = action === 'edit-document' && input?.session !== undefined ? parseSession(input.session) : undefined
    const requested = readingDocument
      ? selected
      : (typeof input?.confirmed === 'string' && input.confirmed === input.target ? input.confirmed : undefined)
    if (!requested) {
      const { theme, target } = listTheme(instances)
      if (theme.scope === 'draft') {
        if (action === 'edit-document') throw new Error('document-target-changed')
        return { status: 'theme-sample-open', theme: { ...theme, target } }
      }
    }
    const useEditor = readingDocument && requested === '--editor'
    const selection = useEditor ? selectCurrentDocument(instances) : selectDocument(listDocuments(instances), requested, incomplete)
    if ('status' in selection) return selection
    const { instance, document: { id, windowId }, target } = selection
    if (input && input.target !== target) throw new Error('document-target-changed')
    if (editSession && editSession.instanceId !== instance.instance) throw new Error('document-target-changed')
    const confirmed = useEditor ? target : requested
    const result = await request(instance, {
      action,
      id,
      windowId,
      confirmed: !!confirmed,
      session: editSession?.sessionId,
      contextLines,
      revision: input?.revision,
      markdown: input?.markdown,
      edits: input?.edits
    })
    const { document: _doc, session: rawSession, ...payload } = result
    const session = readingDocument && typeof rawSession === 'string'
      ? instance.instance + '/' + rawSession
      : undefined
    return { ...payload, ...publicDocument(selection), ...(confirmed ? { confirmed } : {}), ...(session ? { session } : {}) }
  }

  if (action === 'theme-workspace' || action === 'read-theme' || action === 'edit-theme' || action === 'measure-theme') {
    let requested: string | undefined = selected
    if (action === 'measure-theme') requested = measureTarget
    if (action === 'edit-theme') {
      requested = typeof input?.confirmed === 'string' && input.confirmed === input.target ? input.confirmed : undefined
    }
    const editorRequested = action === 'read-theme' && requested === '--editor'
    const draftRequested = action === 'read-theme' && requested === '--draft'
    const { instance, theme, target } = editorRequested
      ? selectEditorTheme(instances)
      : selectTheme(instances, draftRequested ? undefined : requested)
    if ((action === 'theme-workspace' || draftRequested) && theme.scope !== 'draft') throw new Error('theme-editor-unavailable')
    if (input && input.target !== target) throw new Error('theme-target-changed')
    const probe = action === 'measure-theme'
      ? { selector: selected, property: argument, occurrence: occurrence === undefined ? 1 : Number(occurrence) }
      : undefined
    const result = await request(instance, {
      action, id: theme.id, scope: theme.scope, explicit: !!requested, revision: input?.revision, css: input?.css, probe
    })
    const resolved = { ...theme, ...result } as RawTheme & Record<string, unknown>
    return {
      ...resolved,
      target: themeSelection(instance, resolved).target,
      ...(action === 'read-theme' && requested ? { confirmed: target } : {})
    }
  }

  throw new Error('invalid-command')
}

run(process.argv.slice(2)).then(result => {
  if (result.status === 'error') process.exitCode = 1
  process.stdout.write(JSON.stringify(result) + '\n')
}).catch((error: unknown) => {
  const rawMessage = error instanceof Error ? error.message : ''
  const message = /^[a-z][a-z-]{1,63}$/.test(rawMessage) ? rawMessage : 'autumnmark-unavailable'
  process.stdout.write(JSON.stringify({ status: 'error', error: message }) + '\n')
  process.exitCode = 1
})
