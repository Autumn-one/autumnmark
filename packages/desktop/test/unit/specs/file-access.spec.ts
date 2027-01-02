// @vitest-environment node
import { EventEmitter } from 'node:events'
import { mkdtemp, mkdir, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { authorizeFile, grantSelectedFile, type FileScope } from 'main_renderer/ipc/fileAccess'

function senderEvent() {
  const sender = Object.assign(new EventEmitter(), { mainFrame: {}, isDestroyed: () => false })
  return { sender, senderFrame: sender.mainFrame } as Electron.IpcMainInvokeEvent
}

let dir: string
let project: string
let scope: FileScope
beforeEach(async() => {
  dir = await mkdtemp(join(tmpdir(), 'am-access-'))
  project = join(dir, 'project')
  await mkdir(project)
  scope = {
    projects: [project], documents: [], settings: false, editor: true, userData: dir, imageFolder: join(dir, 'images'),
    imageRelativeDirectoryBase: 'file', imageRelativeDirectoryName: 'assets'
  }
})
afterEach(async() => { await rm(dir, { recursive: true, force: true }) })

it('separates project actions, asset saves, CSS reads and explicit window grants', async() => {
  const event = senderEvent()
  const target = join(dir, 'export.json')
  await expect(authorizeFile(event, join(project, 'note.md'), 'project', scope)).resolves.toBeUndefined()
  await expect(authorizeFile(event, project, 'project', scope)).rejects.toThrow()
  await expect(authorizeFile(event, join(project, 'note.md'), 'save', scope)).rejects.toThrow()
  await expect(authorizeFile(event, join(dir, 'images', 'a'.repeat(40) + '.png'), 'save', scope)).resolves.toBeUndefined()
  await expect(authorizeFile(event, join(dir, 'themes/export/a.css'), 'read', scope)).resolves.toBeUndefined()
  await expect(authorizeFile(event, join(dir, 'other.css'), 'read', scope)).rejects.toThrow()
  const script = join(dir, 'script')
  await expect(authorizeFile(event, script, 'executable', { ...scope, cliScript: script })).resolves.toBeUndefined()
  await expect(authorizeFile(event, target, 'executable', { ...scope, cliScript: script })).rejects.toThrow()
  await grantSelectedFile(event.sender, target, 'read')
  await expect(authorizeFile(event, target, 'save', scope)).rejects.toThrow()
  await grantSelectedFile(event.sender, target, 'save')
  await expect(authorizeFile(event, target, 'save', scope)).resolves.toBeUndefined()
  await expect(authorizeFile(senderEvent(), target, 'save', scope)).rejects.toThrow()
  event.sender.emit('destroyed')
  await expect(authorizeFile(event, target, 'save', scope)).rejects.toThrow()
})

it('checks existing parents when creating paths through directory links', async() => {
  const outside = join(dir, 'outside')
  await mkdir(outside)
  await writeFile(join(outside, 'a.png'), 'image')
  const link = join(project, 'linked')
  await symlink(outside, link, process.platform === 'win32' ? 'junction' : 'dir')
  const event = senderEvent()
  await expect(authorizeFile(event, join(link, 'a.png'), 'read', scope)).rejects.toThrow()
  await expect(authorizeFile(event, join(link, 'sub', 'new.md'), 'project', scope)).rejects.toThrow()
})

it('loads export themes and saves assets through a linked root without following escaping children', async() => {
  const event = senderEvent()
  const real = join(dir, 'real')
  const alias = join(dir, 'alias')
  await mkdir(join(real, 'themes/export'), { recursive: true })
  await symlink(real, alias, process.platform === 'win32' ? 'junction' : 'dir')
  const themes = join(alias, 'themes/export')
  const sheet = join(themes, 'test.css')
  await writeFile(sheet, 'body {}')
  const linked = { ...scope, userData: alias, imageFolder: alias, projects: [alias] }
  await expect(authorizeFile(event, themes, 'stat', linked)).resolves.toBeUndefined()
  await expect(authorizeFile(event, themes, 'themes', linked)).resolves.toBeUndefined()
  await expect(authorizeFile(event, sheet, 'read', linked)).resolves.toBeUndefined()
  const asset = 'a'.repeat(40) + '.png'
  await expect(authorizeFile(event, join(alias, asset), 'save', linked)).resolves.toBeUndefined()
  await symlink(project, join(real, 'escape'), process.platform === 'win32' ? 'junction' : 'dir')
  await expect(authorizeFile(event, join(alias, 'escape', asset), 'save', linked)).rejects.toThrow()
})

it('supports untitled templates and configured sibling asset folders based on the file or project', async() => {
  const event = senderEvent()
  scope.imageFolder = join(dir, 'images', '${filename}', 'files')
  const asset = 'b'.repeat(40) + '.png'
  await expect(authorizeFile(event, join(dir, 'images/files', asset), 'save', scope)).resolves.toBeUndefined()
  scope.projects = []
  scope.documents = [join(project, 'note.md')]
  scope.imageRelativeDirectoryName = '../shared/${filename}'
  const directory = join(dir, 'shared/note')
  await expect(authorizeFile(event, directory, 'directory', scope)).resolves.toBeUndefined()
  await expect(authorizeFile(event, join(directory, asset), 'save', scope)).resolves.toBeUndefined()
  scope.projects = [project]
  scope.documents = [join(project, 'nested/note.md')]
  scope.imageRelativeDirectoryBase = 'folder'
  await expect(authorizeFile(event, directory, 'asset', scope)).resolves.toBeUndefined()
  await expect(authorizeFile(event, join(dir, 'unrelated', asset), 'save', scope)).rejects.toThrow()
})

it('permits local external media only for editor reads and metadata', async() => {
  const event = senderEvent()
  for (const name of ['photo.png', 'clip.mp4', 'diagram.excalidraw']) {
    const file = join(dir, name)
    await writeFile(file, '')
    await expect(authorizeFile(event, file, 'read', scope)).resolves.toBeUndefined()
    await expect(authorizeFile(event, file, 'stat', scope)).resolves.toBeUndefined()
    await expect(authorizeFile(event, file, 'save', scope)).rejects.toThrow()
    await expect(authorizeFile(event, file, 'read', { ...scope, editor: false })).rejects.toThrow()
  }
  for (const name of ['.env', 'secret.key', 'settings.json', 'notes.md']) {
    await expect(authorizeFile(event, join(dir, name), 'read', scope)).rejects.toThrow()
  }
  await expect(authorizeFile(event, '//host/share/photo.png', 'read', scope)).rejects.toThrow()
})

it.runIf(process.platform === 'win32')('matches a dialog grant before the file exists and a configured uploader across case changes', async() => {
  const event = senderEvent()
  const file = join(dir, 'Draft.json')
  await grantSelectedFile(event.sender, file, 'save')
  await expect(authorizeFile(event, file.toUpperCase(), 'save', scope)).resolves.toBeUndefined()
  scope.cliScript = join(dir, 'Upload.exe')
  await expect(authorizeFile(event, scope.cliScript.toLowerCase(), 'executable', scope)).resolves.toBeUndefined()
})
