import { ref } from 'vue'
import { createPinia, defineStore } from 'pinia'

const pinia = createPinia()

export const useMainStore = defineStore('main', () => {
  const platform = ref<NodeJS.Platform>(window.electron.process.platform)
  const appVersion = ref<string>(window.electron.process.env.MARKTEXT_VERSION_STRING ?? '')
  const windowActive = ref(true)
  const closingTabs = ref(false)
  const init = ref(false)

  function SET_WIN_STATUS(status: boolean): void {
    windowActive.value = status
  }

  function SET_INITIALIZED(): void {
    init.value = true
  }

  function LISTEN_WIN_STATUS(): void {
    window.electron.ipcRenderer.on('mt::window-active-status', (_e, status) => {
      const flag = (status as unknown as { status?: boolean } | undefined)?.status
      windowActive.value = !!flag
    })
    window.addEventListener('focus', () => {
      windowActive.value = true
    })
  }

  return {
    platform,
    appVersion,
    windowActive,
    closingTabs,
    init,
    SET_WIN_STATUS,
    SET_INITIALIZED,
    LISTEN_WIN_STATUS
  }
})

export default pinia
