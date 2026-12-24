import { onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { isFeaturedTheme, themeLabel } from 'common/theme'
import type { FeaturedStatus } from '@shared/featuredPack'
import { featuredPack } from '@/util/featuredPacks'

export function useFeaturedDownloads() {
  const { t } = useI18n()
  const ipc = window.electron.ipcRenderer
  const status = ref<FeaturedStatus>({ installed: {}, updates: {}, offline: false })
  const checking = ref(false)
  const downloading = ref('')
  const message = ref('')
  let checkId = 0

  async function check(refresh = false) {
    const token = ++checkId
    checking.value = true
    try {
      const next = await ipc.invoke('mt::theme::featured-status', refresh)
      if (token !== checkId) return
      status.value = next
      if (refresh || next.offline) {
        const count = Object.keys(next.updates).length
        message.value = t(next.offline ? 'featuredDownloads.offline' : 'featuredDownloads.checked', { count })
      }
    } catch {
      message.value = t('featuredDownloads.offline')
    } finally {
      if (token === checkId) checking.value = false
    }
  }

  async function ensure(id: string) {
    if (!isFeaturedTheme(id)) return
    message.value = ''
    downloading.value = id
    try {
      const pack = await featuredPack(id)
      status.value.installed[id] = pack.revision
    } finally {
      downloading.value = ''
    }
  }

  async function update(id: string) {
    const revision = status.value.updates[id]
    if (!revision || downloading.value) return
    downloading.value = id
    message.value = ''
    try {
      await ipc.invoke('mt::theme::featured-pack', id, revision)
      message.value = t('preferences.theme.updated', { name: themeLabel(id) })
    } catch {
      message.value = t('featuredDownloads.updateFailed')
    } finally {
      downloading.value = ''
      await check()
    }
  }

  const unsubscribe = ipc.on('mt::theme::featured-updated', (_event, id, revision) => {
    status.value.installed[id] = revision
    delete status.value.updates[id]
  })
  onBeforeUnmount(unsubscribe)
  return { status, checking, downloading, message, check, ensure, update }
}
