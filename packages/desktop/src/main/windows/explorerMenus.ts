import { execFile } from 'node:child_process'
import path from 'node:path'
import { MARKDOWN_EXTENSIONS } from '@shared/markdownExtensions'
import { CODE_EXTENSIONS } from '@shared/sourceView'
import { integrationGroups, type IntegrationGroup, type IntegrationStatus } from '@shared/types/systemIntegration'

// Only the pre-0.30.36 menu keys owned by this executable may be removed.
const legacyKeys = [...MARKDOWN_EXTENSIONS, ...CODE_EXTENSIONS].map(extension =>
  `Software\\Classes\\SystemFileAssociations\\.${extension}\\shell\\AutumnMark`
)

interface MenuEntry {
  group: IntegrationGroup
  key: string
  command: string
}

interface MenuValues {
  title: string | null
  icon: string | null
  command: string | null
}

interface MenuRequest {
  entries: MenuEntry[]
  legacyKeys: string[]
  title: string
  icon: string
  group?: IntegrationGroup
  enabled?: boolean
}

export function menuEntries(executable: string): MenuEntry[] {
  const entries: MenuEntry[] = []
  const add = (group: IntegrationGroup, parent: string, args: string) => {
    entries.push({
      group,
      key: `Software\\Classes\\${parent}\\shell\\AutumnMark`,
      command: `"${executable}" ${args}`
    })
  }
  add('folders', 'Directory', '--add-folder "%1"')
  // A quoted drive root would end in a backslash that escapes the closing quote.
  add('folders', 'Directory\\Background', '--add-folder "%V\\."')
  add('files', '*', '--reuse-window "%1"')
  return entries
}

export const registryScript = String.raw`
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::InputEncoding = [Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$request = [Console]::In.ReadToEnd() | ConvertFrom-Json
$root = [Microsoft.Win32.Registry]::CurrentUser
if ($request.group) {
  Add-Type -Namespace AutumnMark -Name Shell -MemberDefinition '
    [System.Runtime.InteropServices.DllImport("shell32.dll")]
    public static extern void SHChangeNotify(int eventId, uint flags, System.IntPtr a, System.IntPtr b);
  '
  foreach ($entry in $request.entries) {
    if ($entry.group -ne $request.group) { continue }
    if ($request.enabled) {
      $menu = $root.CreateSubKey($entry.key)
      try {
        $menu.SetValue('', $request.title)
        $menu.SetValue('Icon', $request.icon)
        $command = $menu.CreateSubKey('command')
        try { $command.SetValue('', $entry.command) } finally { $command.Dispose() }
      } finally { $menu.Dispose() }
    } else {
      $root.DeleteSubKeyTree($entry.key, $false)
    }
  }
  if ($request.group -eq 'files') {
    $fileEntry = $request.entries | Where-Object { $_.group -eq 'files' }
    foreach ($key in $request.legacyKeys) {
      $old = $root.OpenSubKey("$key\command")
      if (!$old) { continue }
      try { $owned = $old.GetValue('') -eq $fileEntry.command } finally { $old.Dispose() }
      if ($owned) { $root.DeleteSubKeyTree($key, $false) }
    }
  }
  [AutumnMark.Shell]::SHChangeNotify(0x08000000, 0, [IntPtr]::Zero, [IntPtr]::Zero)
}
$values = @{}
foreach ($key in (@($request.entries.key) + $request.legacyKeys)) {
  $menu = $root.OpenSubKey($key)
  if (!$menu) { continue }
  try {
    $command = $menu.OpenSubKey('command')
    try {
      $values[$key] = @{
        title = $menu.GetValue('')
        icon = $menu.GetValue('Icon')
        command = if ($command) { $command.GetValue('') }
      }
    } finally { if ($command) { $command.Dispose() } }
  } finally { $menu.Dispose() }
}
[Console]::Write(($values | ConvertTo-Json -Compress))
`

type RegistryRunner = (request: MenuRequest) => Promise<Record<string, MenuValues>>

const runRegistry: RegistryRunner = request => new Promise((resolve, reject) => {
  const systemRoot = process.env.SystemRoot
  if (!systemRoot || !path.isAbsolute(systemRoot)) {
    reject(new Error('Missing Windows system root'))
    return
  }
  const executable = path.join(systemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  const child = execFile(executable, [
    '-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(registryScript, 'utf16le').toString('base64')
  ], { windowsHide: true, timeout: 20000, encoding: 'utf8' }, (error, stdout) => {
    if (error) {
      reject(error)
      return
    }
    try {
      resolve(JSON.parse(stdout))
    } catch (error) {
      reject(error)
    }
  })
  child.stdin?.on('error', reject)
  child.stdin?.end(JSON.stringify(request), 'utf8')
})

function ownedLegacyMenu(entries: MenuEntry[], values: Record<string, MenuValues>) {
  const file = entries.find(entry => entry.group === 'files')!
  const command = file.command.toLowerCase()
  const key = legacyKeys.find(key => values[key]?.command?.toLowerCase() === command)
  return { file, legacy: key ? values[key] : undefined }
}

export async function explorerMenus(
  executable: string,
  title: string,
  group?: IntegrationGroup,
  enabled?: boolean,
  run = runRegistry
): Promise<IntegrationStatus> {
  const entries = menuEntries(executable)
  const icon = `"${executable}",0`
  const values = await run({ entries, legacyKeys, title, icon, group, enabled })
  const states: NonNullable<IntegrationStatus['states']> = { folders: 'off', files: 'off' }
  for (const id of integrationGroups) {
    const menus = entries.filter(entry => entry.group === id)
    if (!menus.some(entry => values[entry.key])) continue
    const complete = menus.every(entry => {
      const value = values[entry.key]
      return value?.title === title && value.icon === icon && value.command === entry.command
    })
    states[id] = complete ? 'on' : 'stale'
  }
  const { legacy } = ownedLegacyMenu(entries, values)
  if (legacy) states.files = 'stale'
  if (group && states[group] !== (enabled ? 'on' : 'off')) {
    throw new Error('Explorer menu verification failed')
  }
  return { states }
}

export async function migrateExplorerFiles(executable: string, title: string, run = runRegistry): Promise<void> {
  const entries = menuEntries(executable)
  const values = await run({ entries, legacyKeys, title, icon: '"' + executable + '",0' })
  const { file, legacy } = ownedLegacyMenu(entries, values)
  if (!legacy) return
  const existing = values[file.key]
  if (existing && existing.command?.toLowerCase() !== file.command.toLowerCase()) return
  await explorerMenus(executable, existing?.title || legacy.title || title, 'files', true, run)
}

export const developmentStatus: IntegrationStatus = { states: null }
