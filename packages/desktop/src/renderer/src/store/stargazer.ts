import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { GITHUB_REPO_URL } from '@shared/brand'
import {
  createEmptyStargazerSnapshot,
  deriveStargazerEdition,
  type StargazerSnapshot
} from '@shared/stargazer'
import bus from '@/bus'

export const useStargazerStore = defineStore('stargazer', () => {
  const snapshot = ref<StargazerSnapshot>(createEmptyStargazerSnapshot(false))
  const dialogOpen = ref(false)
  const busy = ref(false)
  const newlyUnlocked = ref(false)
  const awaitingStarReturn = ref(false)

  let initialized = false
  let requestingCode = false
  let unlockTimer: ReturnType<typeof setTimeout> | null = null

  const canDownload = computed(() => snapshot.value.onlineThemeAccess === 'granted')
  const isVerified = computed(() => snapshot.value.verified !== null)
  const edition = computed(() =>
    deriveStargazerEdition(snapshot.value.verified?.githubId ?? snapshot.value.account?.id)
  )

  const applySnapshot = (next: StargazerSnapshot): void => {
    const wasVerified = snapshot.value.verified !== null
    snapshot.value = next
    if (!wasVerified && next.verified !== null && dialogOpen.value) {
      newlyUnlocked.value = true
      if (unlockTimer) clearTimeout(unlockTimer)
      unlockTimer = setTimeout(() => {
        newlyUnlocked.value = false
        unlockTimer = null
      }, 2400)
    }
    if (next.verified !== null) {
      awaitingStarReturn.value = false
    }
  }

  const ensureInitialized = (): void => {
    if (initialized) return
    initialized = true
    window.electron?.ipcRenderer?.on?.('mt::stargazer::changed', (_event, next) => {
      applySnapshot(next)
    })
    bus.on('stargazerDialog', () => {
      openDialog()
    })
    void refresh()
  }

  const refresh = async(): Promise<void> => {
    if (!window.electron?.ipcRenderer?.invoke) return
    try {
      const next = await window.electron.ipcRenderer.invoke('mt::stargazer::state')
      if (next) applySnapshot(next)
    } catch {
      // Keep the resting snapshot when the IPC channel is unavailable in tests.
    }
  }

  const openDialog = (): void => {
    ensureInitialized()
    bus.emit('editor-blur')
    dialogOpen.value = true
    void refresh()
  }

  const closeDialog = (): void => {
    dialogOpen.value = false
    awaitingStarReturn.value = false
    newlyUnlocked.value = false
    if (requestingCode || snapshot.value.phase === 'authorizing') {
      void cancelSignIn()
    }
  }

  const startSignIn = async(): Promise<void> => {
    if (busy.value) return
    busy.value = true
    try {
      requestingCode = true
      const next = await window.electron.ipcRenderer.invoke('mt::stargazer::start-sign-in')
      requestingCode = false
      applySnapshot(next)
      if (next.device && dialogOpen.value) {
        const copied = await window.electron.clipboard.writeText(next.device.userCode)
        if (copied && dialogOpen.value) await window.electron.shell.openExternal(next.device.verificationUri)
      }
    } finally {
      requestingCode = false
      busy.value = false
    }
  }

  const cancelSignIn = async(): Promise<void> => {
    try {
      const next = await window.electron.ipcRenderer.invoke('mt::stargazer::cancel-sign-in')
      applySnapshot(next)
    } catch {
      // Cancellation is best-effort during window teardown.
    }
  }

  const verify = async(): Promise<void> => {
    if (busy.value) return
    busy.value = true
    try {
      const next = await window.electron.ipcRenderer.invoke('mt::stargazer::verify')
      applySnapshot(next)
    } finally {
      busy.value = false
    }
  }

  const signOut = async(): Promise<void> => {
    if (busy.value) return
    busy.value = true
    try {
      awaitingStarReturn.value = false
      newlyUnlocked.value = false
      const next = await window.electron.ipcRenderer.invoke('mt::stargazer::sign-out')
      applySnapshot(next)
    } finally {
      busy.value = false
    }
  }

  const openRepository = async(): Promise<void> => {
    if (snapshot.value.account) {
      awaitingStarReturn.value = true
    }
    await window.electron.shell.openExternal(GITHUB_REPO_URL)
  }

  const handleWindowFocus = (): void => {
    if (!awaitingStarReturn.value) return
    awaitingStarReturn.value = false
    if (snapshot.value.phase !== 'authorizing' && snapshot.value.account) {
      void verify()
    }
  }

  return {
    snapshot,
    dialogOpen,
    busy,
    newlyUnlocked,
    awaitingStarReturn,
    isVerified,
    canDownload,
    edition,
    ensureInitialized,
    refresh,
    openDialog,
    closeDialog,
    startSignIn,
    cancelSignIn,
    verify,
    signOut,
    openRepository,
    handleWindowFocus
  }
})
