import {
  ElAutocomplete, ElButton, ElConfigProvider, ElDialog, ElIcon, ElInput, ElInputTag,
  ElOption, ElPopover, ElScrollbar, ElSelect, ElSlider, ElSwitch, ElTooltip
} from 'element-plus'
import './assets/styles/elementPlus'
import '@muyajs/core/assets/styles/index.css'
import './assets/styles/index.css'
import bootstrapRenderer from './bootstrap'
import { createRenderer } from './createRenderer'
import routes from './router'
import { usePreferencesStore } from './store/preferences'
import { observeExperiments } from './services/experiments'
import { observeLicense } from './services/license'
import { panels, scheduleIdleThemePreload, settingsActivated } from './prefComponents/panels'
import { prepareNow } from './services/intentPrewarm'
import { prepareSettingsTheme } from './util/settingsTheme'

bootstrapRenderer()
const initialState = Promise.all([
  window.electron.ipcRenderer.invoke('mt::preferences::get'),
  window.electron.ipcRenderer.invoke('mt::user-data::get').catch(() => ({}))
])
let cancelIdleThemePreload: (() => void) | undefined
const offActivated = window.electron.ipcRenderer.on('settings::activated', () => {
  settingsActivated.value = true
  cancelIdleThemePreload ??= scheduleIdleThemePreload()
})
if (new URLSearchParams(location.search).has('preloadTheme')) prepareNow(panels.theme)
const offPreload = window.electron.ipcRenderer.on('settings::preload-theme', () => prepareNow(panels.theme))
const stopExperiments = observeExperiments()
const stopLicense = observeLicense()
const app = createRenderer(routes(window.marktext?.env?.type))
app.onUnmount(stopExperiments)
app.onUnmount(stopLicense)
app.onUnmount(offActivated)
app.onUnmount(offPreload)
app.onUnmount(() => cancelIdleThemePreload?.())
for (const component of [
  ElAutocomplete, ElButton, ElConfigProvider, ElDialog, ElIcon, ElInput, ElInputTag,
  ElOption, ElPopover, ElScrollbar, ElSelect, ElSlider, ElSwitch, ElTooltip
]) {
  app.use(component)
}
const preferences = usePreferencesStore()
preferences.LISTEN_FOR_USER_PREFERENCE()
const [initial, userData] = await initialState
await Promise.all([
  preferences.SET_USER_PREFERENCE({ ...initial, ...userData }),
  prepareSettingsTheme(initial.theme)
])
app.mount('#app')
