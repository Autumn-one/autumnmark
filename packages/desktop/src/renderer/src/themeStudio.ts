import { createApp } from 'vue'
import { i18n, setLanguage, t } from './i18n'
import ThemeWorkspace from './prefComponents/theme/themeWorkspace.vue'
import { listenForGlass } from './util/glass'
import { addThemeStyle } from './util/theme'
import { tooltip } from './tooltip'
import './assets/styles/index.css'

listenForGlass()
const ipc = window.electron.ipcRenderer
const target = await ipc.invoke('mt::theme::launch')
if (target) {
  const [prefs, stars] = await Promise.all([ipc.invoke('mt::preferences::get'), ipc.invoke('mt::stargazer::state')])
  await setLanguage(prefs.language || navigator.language)
  document.title = t('studio.title') + ' · AutumnMark'
  addThemeStyle(prefs.theme, undefined, prefs)
  createApp(ThemeWorkspace, { ...target, initialPreferences: prefs, initialVerified: !!stars.verified })
    .directive('tooltip', tooltip)
    .use(i18n).mount('#app')
  ipc.send('mt::theme::ready')
}
