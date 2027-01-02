export type CloudDrive = 'onedrive' | 'dropbox' | 'google' | 'baidu' | 'alipan'
export type SyncProtocol = 's3' | 'webdav' | 'git' | CloudDrive
export type FileSyncState = 'synced' | 'waiting' | 'working' | 'attention' | 'paused' | 'unconfirmed' | 'notLinked' | 'unsaved'

export type GitConnection = 'github' | 'native' | 'token'
export type GitTransport = 'ssh' | 'https'

export interface GitHubRepository {
  id: number
  installationId: number
  name: string
  branch: string
  private: boolean
}

export interface GitSyncIdentity {
  gitMode?: GitConnection
  gitTransport?: GitTransport
  gitAccountId?: number
  gitRepoId?: number
  gitInstallationId?: number
}

export interface GitAuthState {
  configured: boolean
  nativeVersion?: string
  account?: { id: number; login: string }
  device?: { code: string; expires: number; copied?: boolean }
  repositories?: GitHubRepository[]
  error?: string
}

export type GitAuthAction = 'state' | 'begin' | 'cancel' | 'disconnect' | 'repositories' | 'install'

export interface SyncFolder extends GitSyncIdentity {
  id: string
  root: string
  protocol: SyncProtocol
  branch?: string
  author?: string
  email?: string
  drive?: 'default' | 'resource' | 'backup'
  endpoint: string
  prefix: string
  username: string
  bucket: string
  region: string
  pathStyle: boolean
  allowHttp: boolean
  extra: string[]
  exclude: string[]
  limitMB: number
}

export interface SyncSchedule {
  onSave: boolean
  periodic: boolean
  intervalMinutes: number
}

export interface RefreshOptions {
  clientId?: string
  clientSecret?: string
  refreshToken?: string
  expiresAt?: number
}
export type SyncDraft = SyncFolder & RefreshOptions & { secret: string }
export interface SyncCapabilities {
  create: boolean
  update: boolean
  remove: boolean
}

export type SyncAction = 'upload' | 'download' | 'conflict' | 'deleteLocal' | 'deleteRemote' | 'same' | 'skip'
export type SyncReason = 'excluded' | 'oversize' | 'sensitive' | 'link' | 'unsupported' | 'repository'
export interface SyncRow {
  name: string
  action: SyncAction
  localSize?: number
  remoteSize?: number
  reason?: SyncReason
  manual?: boolean
}
export interface SyncPreview {
  token: string
  rows: SyncRow[]
  bulk: boolean
}

export interface SyncStatus extends SyncFolder {
  auto: boolean
  enabled: boolean
  confirmed: boolean
  capabilities: SyncCapabilities
  lastSuccess?: number
  running: boolean
  pending: number
  error?: string
  problem?: string
  warnings: string[]
  states?: Partial<Record<'synced' | 'waiting' | 'attention' | 'skip', string[]>>
  hasRefresh?: boolean
}

export interface SyncSummary {
  folders: SyncStatus[]
  schedule: SyncSchedule
  defaultId: string
  quotaMB: number
  suggestion?: string
  focusId?: string
  checkId?: string
}

export interface SyncComparison {
  local: string
  remote: string
}

export type Resolution = 'local' | 'remote' | 'both'
export type SyncRequest =
  | { op: 'list' | 'choose' | 'export' | 'backups' }
  | { op: 'schedule'; schedule: SyncSchedule }
  | { op: 'quota'; mb: number }
  | { op: 'suggest' | 'status' | 'drop' | 'treeDrop'; path: string }
  | { op: 'openFolder' | 'manage' | 'check'; id: string }
  | { op: 'test' | 'probe' | 'save'; draft: SyncDraft }
  | { op: 'preview' | 'pause' | 'resume' | 'remove' | 'default'; id: string }
  | { op: 'apply' | 'dismiss'; id: string; token: string }
  | { op: 'compare' | 'resolve'; id: string; token: string; name: string; resolution?: Resolution }

export interface SyncReply {
  summary: SyncSummary
  error?: string
  path?: string
  capabilities?: SyncCapabilities
  preview?: SyncPreview
  comparison?: SyncComparison
  fileState?: string
}
