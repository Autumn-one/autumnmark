// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const { emit, on, environment } = vi.hoisted(() => ({ emit: vi.fn(), on: vi.fn(), environment: { directory: '' } }))
vi.mock('electron', () => ({
  app: { getPath: () => tmpdir(), getVersion: () => '0.24.0' },
  ipcMain: { on, handle: vi.fn(), emit },
  BrowserWindow: { fromWebContents: vi.fn() },
  dialog: { showOpenDialog: vi.fn() }
}))
vi.mock('keytar', () => ({ default: { getPassword: vi.fn(), setPassword: vi.fn() } }))
vi.mock('electron-log', () => ({ default: { error: vi.fn(), warn: vi.fn() } }))

vi.mock('electron-store', async() => {
  const { createRequire } = await import('node:module')
  const require = createRequire(import.meta.url)
  const confPath = require.resolve('conf', { paths: [require.resolve('electron-store')] })
  const { default: Conf } = await import(confPath)
  return {
    default: class extends Conf {
      constructor(options: Record<string, unknown>) {
        super({ cwd: environment.directory, configName: 'dataCenter', ...options })
      }
    }
  }
})

const { default: DataCenter } = await import('main_renderer/dataCenter')
const profiles: string[] = []
const profile = (): string => {
  const directory = mkdtempSync(join(tmpdir(), 'mt-data-center-'))
  profiles.push(directory)
  environment.directory = directory
  return directory
}
afterEach(() => {
  profiles.splice(0).forEach((directory) => rmSync(directory, { recursive: true, force: true }))
  emit.mockClear()
})

describe('DataCenter startup isolation', () => {
  it.each(['{broken', '[]', 'null', JSON.stringify({ imageFolderPath: 123 })])(
    'uses read-only defaults and preserves unavailable storage: %s',
    async(input) => {
      const directory = profile()
      const pathname = join(directory, 'dataCenter.json')
      writeFileSync(pathname, input)
      const dataCenter = new DataCenter({ dataCenterPath: directory, userDataPath: directory })
      expect(await dataCenter.getAll()).toMatchObject({
        imageFolderPath: join(directory, 'images'),
        screenshotFolderPath: join(directory, 'screenshot'),
        webImages: [],
        cloudImages: [],
        currentUploader: 'picgo'
      })
      expect(await dataCenter.getItem('screenshotFolderPath')).toBe(join(directory, 'screenshot'))
      const first = await dataCenter.getAll()
      const images = first.webImages as unknown[]
      images.push('mutation')
      expect((await dataCenter.getAll()).webImages).toEqual([])
      await dataCenter.setItem('imageFolderPath', '/replacement')
      expect(readFileSync(pathname, 'utf8')).toBe(input)
      expect(emit).not.toHaveBeenCalled()
    }
  )

  it('keeps an unreadable path intact and continues with defaults', async() => {
    const directory = profile()
    mkdirSync(join(directory, 'dataCenter.json'))
    const dataCenter = new DataCenter({ dataCenterPath: directory, userDataPath: directory })
    expect(await dataCenter.getItem('webImages')).toEqual([])
  })

  it('persists defaults and creates the screenshot directory on a fresh profile', async() => {
    const directory = profile()
    const dataCenter = new DataCenter({ dataCenterPath: directory, userDataPath: directory })
    expect(JSON.parse(readFileSync(join(directory, 'dataCenter.json'), 'utf8'))).toMatchObject(
      await dataCenter.getAll()
    )
    expect(await dataCenter.getItem('currentUploader')).toBe('picgo')
    expect(statSync(join(directory, 'screenshot')).isDirectory()).toBe(true)
  })

  it('retains valid values and unknown keys while persisting normal updates', async() => {
    const directory = profile()
    const pathname = join(directory, 'dataCenter.json')
    writeFileSync(
      pathname,
      JSON.stringify({ imageFolderPath: '/custom/images', legacy: { retained: true } })
    )
    const dataCenter = new DataCenter({ dataCenterPath: directory, userDataPath: directory })
    expect(await dataCenter.getItem('imageFolderPath')).toBe('/custom/images')
    expect(await dataCenter.getItem('cloudImages')).toEqual([])
    await dataCenter.setItem('currentUploader', 'picgo')
    expect(JSON.parse(readFileSync(pathname, 'utf8'))).toMatchObject({
      imageFolderPath: '/custom/images',
      legacy: { retained: true },
      currentUploader: 'picgo'
    })
    expect(emit).toHaveBeenCalledWith('broadcast-user-data-changed', { currentUploader: 'picgo' })
  })

  it('encrypts PicList server keys outside dataCenter.json, migrates legacy plaintext keys, and never broadcasts raw secrets', async() => {
    const directory = profile()
    const pathname = join(directory, 'dataCenter.json')
    const secretPath = join(directory, 'piclist-secret.json')
    writeFileSync(
      pathname,
      JSON.stringify({ currentUploader: 'piclist', piclistServerKey: 'legacy-plain-key' })
    )
    const cipher = {
      canEncrypt: async() => true,
      encrypt: async(plain: string) => Buffer.from(`enc:${plain}`).toString('base64'),
      decrypt: async(ciphertext: string) => Buffer.from(ciphertext, 'base64').toString('utf8').replace(/^enc:/, '')
    }
    const dataCenter = new DataCenter({ dataCenterPath: directory, userDataPath: directory, secretCipher: cipher })

    const all = await dataCenter.getAll()
    expect(all.piclistHasServerKey).toBe(true)
    expect(all).not.toHaveProperty('piclistServerKey')
    expect(readFileSync(pathname, 'utf8')).not.toContain('legacy-plain-key')
    expect(readFileSync(secretPath, 'utf8')).not.toContain('legacy-plain-key')
    expect(await dataCenter.getPiclistServerKey()).toBe('legacy-plain-key')

    emit.mockClear()
    await dataCenter.setItem('piclistServerKey', 'rotated-secret')
    expect(readFileSync(pathname, 'utf8')).not.toContain('rotated-secret')
    expect(readFileSync(secretPath, 'utf8')).not.toContain('rotated-secret')
    expect(await dataCenter.getPiclistServerKey()).toBe('rotated-secret')
    expect(emit).toHaveBeenCalledWith('broadcast-user-data-changed', {
      piclistHasServerKey: true,
      piclistKeyRevision: 1
    })

    emit.mockClear()
    await dataCenter.setItem('piclistServerKey', '')
    expect(await dataCenter.getPiclistServerKey()).toBe('')
    expect((await dataCenter.getAll()).piclistHasServerKey).toBe(false)
    expect(emit).toHaveBeenCalledWith('broadcast-user-data-changed', {
      piclistHasServerKey: false,
      piclistKeyRevision: 2
    })
  })
})

it('only accepts uploader changes from the settings main frame', async() => {
  const directory = profile()
  const settings = { mainFrame: {} } as Electron.WebContents
  const editor = { mainFrame: {} } as Electron.WebContents
  const store = new DataCenter({ dataCenterPath: directory, userDataPath: directory }, sender => sender === settings)
  const update = [...on.mock.calls].reverse().find(([channel]) => channel === 'mt::set-user-data')?.[1]
  const patch = { currentUploader: 'cliScript', cliScript: '/local/uploader' }
  update({ sender: editor, senderFrame: editor.mainFrame }, patch)
  update({ sender: settings, senderFrame: {} }, patch)
  expect(await store.uploadPreferences()).toMatchObject({ currentUploader: 'picgo' })
  update({ sender: settings, senderFrame: settings.mainFrame }, patch)
  expect(await store.uploadPreferences()).toMatchObject(patch)
  update({ sender: editor, senderFrame: editor.mainFrame }, { lastReadAnnouncement: '42' })
  expect(await store.getItem('lastReadAnnouncement')).toBe('42')
})
