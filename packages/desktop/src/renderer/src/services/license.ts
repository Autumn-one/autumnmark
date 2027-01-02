import { computed, shallowRef } from 'vue'
import { hasDonorFeatures } from '@pro/edition'
import { createInitialLicenseSnapshot, type ActivateLicenseInput, type LicenseSnapshot } from '@shared/license'

const initialVersion = typeof MARKTEXT_VERSION === 'string' ? MARKTEXT_VERSION : '0.0.0'
export const licenseState = shallowRef<LicenseSnapshot>(createInitialLicenseSnapshot(initialVersion))
export const donorAccessGranted = computed(() => hasDonorFeatures && licenseState.value.granted)
export const licenseBusy = shallowRef(false)
export const licenseCelebration = shallowRef<'activation' | 'replay' | null>(null)

export function observeLicense(): () => void {
  const ipc = window.electron.ipcRenderer
  const stopChanged = ipc.on('mt::license::changed', (_event, next) => {
    if (!next) return
    licenseState.value = next
    if (!next.granted) licenseCelebration.value = null
  })

  try {
    const snapshot = ipc.sendSync('mt::license::snapshot')
    if (snapshot) licenseState.value = snapshot
  } catch {
    // Async state fetch below populates the snapshot if sync fails.
  }

  void ipc.invoke('mt::license::state').then(snapshot => {
    if (snapshot) licenseState.value = snapshot
  }).catch(() => {})

  const onOnline = (): void => {
    const s = licenseState.value
    if (s.hasStoredToken && (s.status === 'update_required' || s.status === 'expired_offline' || s.status === 'network_error')) {
      void verifyLicenseNow()
    }
  }
  window.addEventListener('online', onOnline)

  return () => {
    stopChanged()
    window.removeEventListener('online', onOnline)
  }
}

export async function activateLicense(input: ActivateLicenseInput): Promise<LicenseSnapshot> {
  if (licenseBusy.value) return licenseState.value
  licenseBusy.value = true
  try {
    const next = await window.electron.ipcRenderer.invoke('mt::license::activate', input)
    licenseState.value = next
    // The broadcast can unmount the activation form before this reply reaches the initiating window.
    if (next.granted && !next.errorCode) licenseCelebration.value = 'activation'
    return next
  } finally {
    licenseBusy.value = false
  }
}

export async function verifyLicenseNow(): Promise<LicenseSnapshot> {
  if (licenseBusy.value) return licenseState.value
  licenseBusy.value = true
  try {
    const next = await window.electron.ipcRenderer.invoke('mt::license::verify')
    licenseState.value = next
    return next
  } finally {
    licenseBusy.value = false
  }
}

export async function clearLocalLicense(): Promise<LicenseSnapshot> {
  if (licenseBusy.value) return licenseState.value
  licenseBusy.value = true
  try {
    const next = await window.electron.ipcRenderer.invoke('mt::license::clear')
    licenseState.value = next
    return next
  } finally {
    licenseBusy.value = false
  }
}
