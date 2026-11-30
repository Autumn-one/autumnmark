import { expect, test } from '@playwright/test'
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { launchElectron } from './helpers'

test('reports release Windows file loading diagnostics', async() => {
  const dir = await mkdtemp(path.join(tmpdir(), 'autumnmark-release-diagnostics-'))
  const filename = path.join(dir, 'diagnose.md')
  const profile = path.join(dir, 'profile')
  await writeFile(filename, '# Diagnostic heading\n\n' + 'sample paragraph\n\n'.repeat(4100))
  const { app, page } = await launchElectron([filename], {
    userDataDir: profile,
    preferences: { language: 'en', autoSave: false }
  })
  const consoleMessages: string[] = []
  page.on('console', message => consoleMessages.push(message.type() + ': ' + message.text()))
  page.on('pageerror', error => consoleMessages.push(error.stack ?? error.message))
  try {
    await expect(page.locator('.editor-component h1')).toHaveText('Diagnostic heading')
  } finally {
    const metadata = await app.evaluate(({ app }) => ({
      version: process.versions,
      argv: process.argv,
      logDirectory: app.getPath('logs'),
      userdata: app.getPath('userData')
    }))
    console.log('APP', JSON.stringify(metadata))
    console.log('WINDOW', (await page.locator('body').innerText()).slice(0, 800))
    console.log('RENDERER MESSAGES', consoleMessages.slice(-20).join('\n'))
    for (const root of new Set([metadata.logDirectory, path.join(profile, 'logs'), profile])) {
      const files = await readdir(root).catch(() => [] as string[])
      console.log('LOG DIRECTORY', root, files)
      for (const file of files.filter(name => name.endsWith('.log'))) {
        const log = await readFile(path.join(root, file), 'utf8')
        console.log('LOG', file, log.split('\n').slice(-35).join('\n'))
      }
    }
    const state = await readFile(path.join(profile, 'state', 'application-state.json'), 'utf8').catch(error => String(error))
    console.log('SESSION STATE', state.slice(0, 1700))
    await app.close()
    await rm(dir, { recursive: true, force: true })
  }
})
