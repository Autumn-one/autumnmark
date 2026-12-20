// @vitest-environment node
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { explorerMenus, menuEntries, migrateExplorerFiles, registryScript } from 'main_renderer/windows/explorerMenus'

const exe = 'C:\\用户\\A & B\\autumnmark-editor.exe'
const title = '使用 AutumnMark 打开'
const icon = `"${exe}",0`
const entries = menuEntries(exe)

describe('Explorer menu registry adapter', () => {
  it('only registers dedicated per-user verbs and quotes folder backgrounds safely', () => {
    expect(entries[0].command).toBe(`"${exe}" --add-folder "%1"`)
    expect(entries[1].command).toBe(`"${exe}" --add-folder "%V\\."`)
    for (const dir of ['C:\\', 'C:\\a b', '\\\\host\\share\\dir']) {
      expect(path.win32.resolve(dir + '\\.')).toBe(path.win32.resolve(dir))
    }
    expect(entries.slice(2)).toEqual([{
      group: 'files',
      key: 'Software\\Classes\\*\\shell\\AutumnMark',
      command: '"' + exe + '" --reuse-window "%1"'
    }])
    expect(registryScript).toContain('[Microsoft.Win32.Registry]::CurrentUser')
    expect(registryScript).not.toContain(exe)
  })

  it('detects partial groups, moved installations and translated titles and verifies writes', async() => {
    const values = Object.fromEntries(entries.slice(0, 2).map(({ key, command }) => [key, { command, title, icon }]))
    const read = async() => values
    const status = async(file = exe, label = title) => (await explorerMenus(file, label, undefined, undefined, read)).states
    expect(await status()).toEqual({ folders: 'on', files: 'off' })
    expect((await status(exe, 'Open'))?.folders).toBe('stale')
    expect((await status('D:\\new.exe'))?.folders).toBe('stale')
    delete values[entries[0].key]
    expect((await status())?.folders).toBe('stale')
    await expect(explorerMenus(exe, title, 'folders', true, read)).rejects.toThrow('verification')
    await expect(explorerMenus(exe, title, 'folders', false, read)).rejects.toThrow('verification')
    await expect(explorerMenus(exe, title, 'folders', false, async() => ({}))).resolves.toMatchObject({
      states: { folders: 'off' }
    })
  })

  it('migrates only this installation’s enabled file menus and leaves opt-outs alone', async() => {
    const legacy = 'Software\\Classes\\SystemFileAssociations\\.md\\shell\\AutumnMark'
    const file = entries[2]
    const value = { title, icon, command: file.command }
    const read = vi.fn().mockResolvedValueOnce({ [legacy]: value }).mockResolvedValueOnce({ [file.key]: value })
    await migrateExplorerFiles(exe, title, read)
    expect(read).toHaveBeenLastCalledWith(expect.objectContaining({
      group: 'files', enabled: true, legacyKeys: expect.arrayContaining([legacy])
    }))
    for (const values of [{}, { [legacy]: { ...value, command: 'other' } },
      { [legacy]: value, [file.key]: { ...value, command: 'other' } }]) {
      const query = vi.fn().mockResolvedValue(values)
      await migrateExplorerFiles(exe, title, query)
      expect(query).toHaveBeenCalledOnce()
    }
  })

  it('checks executable ownership and preserves menus on update', () => {
    const installer = readFileSync(path.resolve(__dirname, '../../../build/windows/installer.nsh'), 'utf8')
    expect(installer).toContain('!insertmacro autumnmarkRemoveMenu "*"')
    expect(installer).toContain('EnumRegKey $R1 HKCU "Software\\Classes\\SystemFileAssociations"')
    expect(installer).toContain('$R2 == \'"$INSTDIR\\${APP_EXECUTABLE_FILENAME}" ${ARGS}\'')
    expect(installer).toMatch(/!macro customUnInstall\s+[^]*?\$\{ifNot\} \$\{isUpdated\}[^]*?!insertmacro autumnmarkRemoveExplorerMenus/)
  })

  it.skipIf(process.platform !== 'win32')('round-trips Unicode data through PowerShell with an in-memory key tree', { timeout: 45000 }, async() => {
    const mock = `
class FakeKey {
  [hashtable]$values = @{}
  [hashtable]$keys = @{}
  [FakeKey] CreateSubKey([string]$name) {
    $this.keys[$name] = [FakeKey]::new()
    return $this.keys[$name]
  }
  [FakeKey] OpenSubKey([string]$name) { return $this.keys[$name] }
  [void] SetValue([string]$key, [string]$value) { $this.values[$key] = $value }
  [string] GetValue([string]$key) { return $this.values[$key] }
  [void] DeleteSubKeyTree([string]$name, [bool]$throwOnMissing) {
    if (!$this.keys.ContainsKey($name)) { throw 'Expected pre-existing menu' }
    $this.keys.Remove($name)
  }
  [void] Dispose() {}
}
`
    const script = registryScript.replace('[Microsoft.Win32.Registry]::CurrentUser', '[FakeKey]::new()')
      .replace(/Add-Type[^]*?foreach/, '  foreach')
      .replace(/\[AutumnMark.Shell\]::SHChangeNotify.+/, '')
    expect(script).not.toMatch(/Registry|SHChangeNotify/)
    const prepared = script.replace('if ($request.group)', `
$legacy = $request.legacyKeys[0]
$previous = $root.CreateSubKey($legacy)
$command = $previous.CreateSubKey('command')
$root.keys["$legacy\\command"] = $command
$command.SetValue('', $request.entries[2].command)
if (!$request.enabled) {
  foreach ($entry in $request.entries) {
    if ($entry.group -eq $request.group) { $null = $root.CreateSubKey($entry.key) }
  }
}
if ($request.group)`)
    for (const enabled of [true, false]) {
      const result = await explorerMenus(exe, title, 'files', enabled, async request => {
        const output = execFileSync(path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32/WindowsPowerShell/v1.0/powershell.exe'),
          ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(mock + prepared, 'utf16le').toString('base64')],
          { input: JSON.stringify(request), timeout: 20000, encoding: 'utf8', windowsHide: true })
        const values = JSON.parse(output)
        expect(Object.keys(values)).toEqual(enabled ? [entries[2].key] : [])
        return values
      })
      expect(result.states).toEqual({ folders: 'off', files: enabled ? 'on' : 'off' })
    }
  })
})
