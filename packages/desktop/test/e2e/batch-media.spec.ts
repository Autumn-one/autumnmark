import { expect, test, type Locator } from '@playwright/test'
import { copyFile, link, mkdir, mkdtemp, readFile, realpath, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { enterSourceMode, getMarkdownContent, launchElectron, waitForEditor, expectNoRendererErrors, setSourceMarkdown } from './helpers'

test('scans the selected folder, converts only checked media, and reopens on a single file', async() => {
  test.setTimeout(60000)
  const root = await realpath(await mkdtemp(join(tmpdir(), 'autumnmark-embed-')))
  const nested = join(root, 'nested')
  await mkdir(nested)
  const first = join(root, 'first.md')
  const second = join(nested, 'second.md')
  const alias = join(nested, 'copy.md')
  await copyFile(resolve('static/logo-96px.png'), join(root, 'picture.png'))
  await copyFile(resolve('test/e2e/data/portrait.mp4'), join(root, 'clip.mp4'))
  await writeFile(first, '![picture](picture.png)\n\n<video src="clip.mp4"></video>\n')
  const contents = '\uFEFF![leaf](../picture.png)\r\n\r\n<video controls src="../clip.mp4"></video>\n'
  await writeFile(second, contents)
  await link(second, alias)
  await symlink(root, join(nested, 'cycle'), 'junction')
  const { app, page } = await launchElectron([first], {
    windowLayout: { showSideBar: true, showTabBar: true },
    preferences: { language: 'en', autoSave: false, imageInsertAction: 'compact' },
    suppressErrorDialog: true
  })
  try {
    await waitForEditor(page)
    await app.evaluate(({ ipcMain, BrowserWindow }, pathname) => {
      ipcMain.removeAllListeners('mt::menu::popup')
      ipcMain.on('mt::menu::popup', (event, template: Array<{ id?: string }>) => {
        const action = template.find(item => item.id?.startsWith('embedBatchMedia-'))
        if (action) event.sender.send('mt::menu::click', { id: action.id })
      })
      ipcMain.emit('app-add-directory-by-id', BrowserWindow.getAllWindows()[0].id, pathname)
    }, root)
    const folder = page.locator('.project-root')
    const dialog = page.getByRole('dialog', { name: 'Batch embed images and videos' })
    await expect(folder).toBeVisible()
    await expect(page.locator('.root-status')).toHaveCount(0)
    await folder.click({ button: 'right' })
    const images = dialog.getByRole('checkbox', { name: 'Images (2)' })
    const videos = dialog.getByRole('checkbox', { name: 'Videos (2)' })
    await expect(images).toBeChecked()
    await expect(videos).toBeChecked()
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    expect(await readFile(second, 'utf8')).toBe(contents)
    await folder.click({ button: 'right' })
    await dialog.getByText('Images (2)', { exact: true }).click()
    await dialog.getByText('Videos (2)', { exact: true }).click()
    await expect(dialog.getByRole('button', { name: 'Embed selected (0)' })).toBeDisabled()
    await dialog.getByText('Videos (2)', { exact: true }).click()
    await dialog.getByRole('button', { name: 'Embed selected (2)' }).click()
    await expect(dialog.getByRole('status')).toHaveText('Media references embedded: 2')
    const data = 'data:video/mp4;base64,' + (await readFile(join(root, 'clip.mp4'))).toString('base64')
    expect(await readFile(second, 'utf8') === contents.replace('../clip.mp4', data)).toBe(true)
    expect((await stat(alias, { bigint: true })).ino).toBe((await stat(second, { bigint: true })).ino)
    expect((await readFile(first, 'utf8')).includes(data)).toBe(true)
    await dialog.getByRole('button', { name: 'Close', exact: true }).last().click()
    await page.locator('.tabs-container > li.active').click({ button: 'right' })
    await expect(dialog.getByRole('checkbox', { name: 'Videos (0)' })).toBeChecked()
    await expect(dialog.getByRole('checkbox', { name: 'Images (1)' })).toBeChecked()
    await dialog.getByRole('button', { name: 'Embed selected (1)' }).click()
    await expect(dialog.getByRole('status')).toHaveText('Media references embedded: 1')
    expect(await readFile(first, 'utf16le')).toContain('![picture](am3:')
    await dialog.getByRole('button', { name: 'Close', exact: true }).last().click()

    const saved = await readFile(first)
    await setSourceMarkdown(page, app, 'Unsaved note\n\n![new](picture.png)\n')
    await enterSourceMode(page, app)
    const row = page.locator('.side-bar-file').filter({ hasText: 'first.md' })
    if (!await row.isVisible()) await folder.click()
    await row.click({ button: 'right' })
    await dialog.getByRole('button', { name: 'Embed selected (1)' }).click()
    await expect(dialog.getByRole('status')).toHaveText('Media references embedded: 1')
    expect(await readFile(first)).toEqual(saved)
    const draft = await getMarkdownContent(page, app)
    expect(draft).toContain('Unsaved note')
    expect(draft).toContain('data:image/png;base64,')
    await dialog.getByRole('button', { name: 'Close', exact: true }).last().click()

    await folder.click({ button: 'right' })
    await expect(dialog.getByRole('checkbox', { name: 'Images (1)' })).toBeChecked()
    await writeFile(second, 'Externally edited')
    await dialog.getByRole('button', { name: 'Embed selected (1)' }).click()
    await expect(dialog.getByRole('status')).toHaveText('Media references embedded: 0')
    await expect(dialog.getByText('Issues (1)')).toBeVisible()
    expect(await readFile(alias, 'utf8')).toBe('Externally edited')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
    await rm(root, { recursive: true, force: true })
  }
})

test('converts embedded images in place from the sidebar for a file, nested folder and project root', async() => {
  test.setTimeout(90_000)
  const root = await realpath(await mkdtemp(join(tmpdir(), 'autumnmark-image-storage-')))
  const nested = join(root, 'nested')
  const first = join(root, 'first.md')
  const second = join(nested, 'second.md')
  const linked = join(root, 'linked.md')
  const picture = await readFile(resolve('static/logo-96px.png'))
  const url = 'data:image/png;base64,' + picture.toString('base64')
  const firstText = '秋天\r\n\r\n![logo](' + url + ')\r\n'
  const secondText = '<img src="' + url + '" width="96">\n'
  const linkedText = '![outside](images/photo.png)\n'
  await mkdir(nested)
  await writeFile(first, firstText)
  await writeFile(second, secondText)
  await writeFile(linked, linkedText)
  const { app, page } = await launchElectron([first], {
    windowLayout: { showSideBar: true, showTabBar: true },
    preferences: { language: 'en', autoSave: false },
    suppressErrorDialog: true
  })
  try {
    await waitForEditor(page)
    await app.evaluate(({ ipcMain, BrowserWindow }, pathname) => {
      ipcMain.emit('app-add-directory-by-id', BrowserWindow.getAllWindows()[0].id, pathname)
    }, root)
    const project = page.locator('.project-root')
    await expect(project).toBeVisible()
    await expect(page.locator('.root-status')).toHaveCount(0)
    const file = page.locator('.side-bar-file').filter({ hasText: 'first.md' })
    const folder = page.locator('.side-bar-folder > .folder-name').filter({ hasText: 'nested' })
    const expanded = await file.isVisible()
    if (!expanded) await project.click()
    const select = async(target: Locator, storage: 'base64' | 'compact') => {
      const title = storage === 'base64' ? 'Convert to Base64' : 'Convert to compact embedded images'
      await app.evaluate(({ ipcMain }, label) => {
        ipcMain.removeAllListeners('mt::menu::popup')
        ipcMain.on('mt::menu::popup', (event, template: { id?: string; label?: string; enabled?: boolean }[]) => {
          const action = template.find(item => item.label === label)
          if (action?.enabled) event.sender.send('mt::menu::click', { id: action.id })
          event.sender.send('mt::menu::closed')
        })
      }, title)
      await target.click({ button: 'right' })
      const dialog = page.getByRole('dialog', { name: title })
      await expect(dialog.getByRole('status')).toContainText(storage === 'compact' ? 'UTF-16LE' : 'UTF-8')
      return dialog
    }
    const confirm = async(dialog: Locator, count: number) => {
      await dialog.getByRole('button', { name: 'Convert images (' + count + ')' }).click()
      await expect(dialog.getByRole('status')).toHaveText('Images converted: ' + count)
      await dialog.getByRole('button', { name: 'Close', exact: true }).last().click()
      await expect(dialog).toBeHidden()
    }
    const cancelled = await select(project, 'compact')
    await cancelled.getByRole('button', { name: 'Cancel' }).click()
    await expect(cancelled).toBeHidden()
    expect(await readFile(first, 'utf8')).toBe(firstText)
    expect(await readFile(second, 'utf8')).toBe(secondText)
    await confirm(await select(project, 'compact'), 2)
    expect(await readFile(first, 'utf16le')).toMatch(/^\uFEFF秋天\r\n\r\n!\[logo\]\(am3:/)
    expect(await readFile(second, 'utf16le')).toContain('<img src="am3:')
    expect(await readFile(linked, 'utf8')).toBe(linkedText)

    await confirm(await select(file, 'base64'), 1)
    expect(await readFile(first, 'utf8')).toBe(firstText)
    expect(await readFile(second, 'utf16le')).toContain('am3:')
    await confirm(await select(folder, 'base64'), 1)
    expect(await readFile(second, 'utf8')).toBe(secondText)

    await setSourceMarkdown(page, app, 'Pending edits\n\n![logo](' + url + ')\n')
    const remaining = await select(project, 'compact')
    await expect(remaining.getByText('Issues (1)')).toBeVisible()
    await confirm(remaining, 1)
    expect(await readFile(first, 'utf8')).toBe(firstText)
    expect(await getMarkdownContent(page, app)).toContain('Pending edits')
    expect(await readFile(second, 'utf16le')).toContain('am3:')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
    await rm(root, { recursive: true, force: true })
  }
})
