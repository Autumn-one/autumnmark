import { expect, type ElectronApplication, type Page } from '@playwright/test'

export const stargazerEnv = { AUTUMNMARK_GITHUB_OAUTH_CLIENT_ID: 'testAutumnMark' }

export async function mockStargazer(app: ElectronApplication, page: Page) {
  const github = await app.evaluateHandle(({ net }) => {
    const fetch = net.fetch.bind(net)
    const state = { status: 204 }
    net.fetch = async(url, options) => {
      switch (String(url)) {
        case 'https://github.com/login/device/code':
          return Response.json({
            device_code: 'test_device', user_code: 'TEST-CODE',
            verification_uri: 'https://github.com/login/device', expires_in: 120, interval: 1
          })
        case 'https://github.com/login/oauth/access_token':
          return Response.json({ access_token: 'test_reader' })
        case 'https://api.github.com/user':
          return Response.json({ id: 42, login: 'reader' })
        case 'https://api.github.com/user/starred/Autumn-one/autumnmark':
          return new Response(null, { status: state.status })
        default: return fetch(url, options)
      }
    }
    return state
  })
  await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::stargazer::start-sign-in'))
  await expect.poll(async() => page.evaluate(async() =>
    (await window.electron.ipcRenderer.invoke('mt::stargazer::state')).onlineThemeAccess
  )).toBe('granted')
  return github
}
