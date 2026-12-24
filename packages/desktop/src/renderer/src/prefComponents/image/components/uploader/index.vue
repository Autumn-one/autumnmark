<template>
  <div
    id="setting-imageUploader"
    class="pref-image-uploader"
  >
    <cur-select
      :description="preferenceLabel('imageUploader')"
      :value="currentUploader"
      :options="uploaderOptions"
      :on-change="setCurrentUploader"
    />
    <section
      v-if="currentUploader === 'picgo'"
      class="picgo"
    >
      <command-detection
        :state="detectionState"
        :message="detectionMessage"
        @check="testPicgo"
      />
      <setting-note v-if="lastDetectionTime">
        {{ t('preferences.image.uploader.lastDetectionTime') }}: {{ formatDetectionTime(lastDetectionTime) }}
      </setting-note>
      <setting-note v-if="lastSuccessTime">
        {{ t('preferences.image.uploader.lastSuccessTime') }}: {{ formatDetectionTime(lastSuccessTime) }}
      </setting-note>
      <uploader-guide :show-installation="!picgoExists" />
      <details
        v-if="picgoDetectionFailed && picgoDebugInfo"
        class="debug-info"
      >
        <summary>{{ t('preferences.image.uploader.debugInfo') }}</summary>
        <pre>{{ picgoDebugInfo }}</pre>
      </details>
    </section>
    <section
      v-if="currentUploader === 'piclist'"
      class="piclist"
    >
      <command-detection
        :state="piclistDetectionState"
        :message="piclistDetectionMessage"
        @check="testPiclist"
      />
      <setting-note v-if="piclistLastDetectionTime">
        {{ t('preferences.image.uploader.lastDetectionTime') }}: {{ formatDetectionTime(piclistLastDetectionTime) }}
      </setting-note>
      <setting-note v-if="piclistLastSuccessTime">
        {{ t('preferences.image.uploader.lastSuccessTime') }}: {{ formatDetectionTime(piclistLastSuccessTime) }}
      </setting-note>
      <text-box
        id="setting-piclistUrl"
        :description="preferenceLabel('piclistUrl')"
        :notes="preferenceNotes('piclistUrl')"
        :input="prefPiclistUrl"
        :default-value="DEFAULT_PICLIST_URL"
        :validate="validatePiclistUrl"
        :error-message="t('preferences.image.uploader.invalidPiclistUrl')"
        :on-change="savePiclistUrl"
      />
      <text-box
        id="setting-piclistPicbed"
        :description="preferenceLabel('piclistPicbed')"
        :notes="preferenceNotes('piclistPicbed')"
        :input="prefPiclistPicbed"
        :default-value="t('preferences.image.uploader.piclistPicbedPlaceholder')"
        :on-change="savePiclistPicbed"
      />
      <text-box
        id="setting-piclistConfigName"
        :description="preferenceLabel('piclistConfigName')"
        :notes="preferenceNotes('piclistConfigName')"
        :input="prefPiclistConfigName"
        :default-value="t('preferences.image.uploader.piclistConfigNamePlaceholder')"
        :on-change="savePiclistConfigName"
      />
      <text-box
        id="setting-piclistServerKey"
        :description="preferenceLabel('piclistServerKey')"
        :notes="preferenceNotes('piclistServerKey')"
        :input="prefPiclistServerKey"
        :default-value="t('preferences.image.uploader.piclistServerKeyPlaceholder')"
        :password="true"
        :on-change="savePiclistServerKey"
      />
      <piclist-guide />
      <details
        v-if="(piclistDetectionFailed || (!piclistAvailable && piclistLastDetectionTime)) && piclistDebugInfo"
        class="debug-info"
      >
        <summary>{{ t('preferences.image.uploader.debugInfo') }}</summary>
        <pre>{{ piclistDebugInfo }}</pre>
      </details>
    </section>
    <section
      v-if="currentUploader === 'cliScript'"
      class="script"
    >
      <setting-note>{{ t('preferences.image.uploader.scriptDescription') }}</setting-note>
      <text-box
        id="setting-cliScript"
        :description="preferenceLabel('cliScript')"
        :input="prefCliScript"
        :default-value="t('preferences.image.uploader.scriptPath')"
        :validate="validateScript"
        :error-message="t('preferences.image.uploader.invalidScript')"
        :on-change="saveScript"
      />
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, onActivated, onDeactivated } from 'vue'
import { useI18n } from 'vue-i18n'
import { storeToRefs } from 'pinia'
import { DEFAULT_PICLIST_URL, isValidPiclistUrl, redactPiclistUrl } from '@shared/piclist'
import { usePreferencesStore } from '@/store/preferences'
import { isFileExecutable } from '@/util/fileSystem'
import { preferenceLabel, preferenceNotes } from '@/prefComponents/registry'
import CurSelect from '@/prefComponents/common/select/index.vue'
import TextBox from '@/prefComponents/common/textBox/index.vue'
import SettingNote from '@/prefComponents/common/settingNote.vue'
import CommandDetection from '@/prefComponents/common/commandDetection.vue'
import type { CommandDetectionState, PrefSelectOption } from '@/prefComponents/common/types'
import getServices from './services'
import UploaderGuide from './guide.vue'
import PiclistGuide from './piclistGuide.vue'

const { t, locale } = useI18n()
const preferenceStore = usePreferencesStore()
const {
  currentUploader,
  cliScript: prefCliScript,
  piclistUrl: prefPiclistUrl,
  piclistPicbed: prefPiclistPicbed,
  piclistConfigName: prefPiclistConfigName,
  piclistServerKey: prefPiclistServerKey
} = storeToRefs(preferenceStore)
const uploaderOptions = computed<PrefSelectOption<string>[]>(() =>
  Object.entries(getServices()).map(([value, service]) => ({ value, label: service.name }))
)
const picgoExists = ref(false)
const picgoDetectionFailed = ref(false)
const picgoDebugInfo = ref('')
const isDetecting = ref(false)
const lastDetectionTime = ref<string | null>(null)
const lastSuccessTime = ref<string | null>(null)
const consecutiveFailures = ref(0)

const piclistAvailable = ref(false)
const piclistDetectionFailed = ref(false)
const piclistDebugInfo = ref('')
const isDetectingPiclist = ref(false)
const piclistLastDetectionTime = ref<string | null>(null)
const piclistLastSuccessTime = ref<string | null>(null)
const piclistConsecutiveFailures = ref(0)

const isPageVisible = ref(true)
let detectionTimer: ReturnType<typeof setTimeout> | undefined
let detectionGeneration = 0
let piclistCheckSeq = 0

const detectionState = computed<CommandDetectionState>(() => {
  if (isDetecting.value || !lastDetectionTime.value) return 'checking'
  if (picgoDetectionFailed.value) return 'failed'
  return picgoExists.value ? 'found' : 'not-found'
})
const detectionMessage = computed(() => {
  if (picgoDetectionFailed.value) return t('preferences.image.uploader.picgoDetectionFailed')
  return t(picgoExists.value ? 'preferences.image.uploader.picgoInstalled' : 'preferences.image.uploader.picgoNotInstalled')
})

const piclistDetectionState = computed<CommandDetectionState>(() => {
  if (isDetectingPiclist.value || !piclistLastDetectionTime.value) return 'checking'
  if (piclistDetectionFailed.value) return 'failed'
  return piclistAvailable.value ? 'found' : 'not-found'
})
const piclistDetectionMessage = computed(() => {
  if (piclistDetectionFailed.value) return t('preferences.image.uploader.piclistDetectionFailed')
  return t(piclistAvailable.value ? 'preferences.image.uploader.piclistConnected' : 'preferences.image.uploader.piclistNotConnected')
})

const validateScript = (value: string): boolean | Promise<boolean> => {
  if (!value) return false
  return isFileExecutable(value)
}
const saveScript = (value: string): void => {
  preferenceStore.SET_USER_DATA({ type: 'cliScript', value })
}
const validatePiclistUrl = (value: string): boolean => isValidPiclistUrl(value)
const savePiclistUrl = (value: string): void => {
  preferenceStore.SET_USER_DATA({ type: 'piclistUrl', value: value.trim() })
}
const savePiclistPicbed = (value: string): void => {
  preferenceStore.SET_USER_DATA({ type: 'piclistPicbed', value: value.trim() })
}
const savePiclistConfigName = (value: string): void => {
  preferenceStore.SET_USER_DATA({ type: 'piclistConfigName', value: value.trim() })
}
const savePiclistServerKey = (value: string): void => {
  preferenceStore.SET_USER_DATA({ type: 'piclistServerKey', value: value.trim() })
}
const setCurrentUploader = (value: string | number | boolean): void => {
  preferenceStore.SET_USER_DATA({ type: 'currentUploader', value })
}
const formatDetectionTime = (time: string): string => new Date(time).toLocaleString(locale.value)

const testPicgo = async(): Promise<void> => {
  if (isDetecting.value) return
  isDetecting.value = true
  lastDetectionTime.value = new Date().toISOString()
  const debugMessages = [
    `Detection time: ${lastDetectionTime.value}`,
    `Platform: ${window.process?.platform || 'unknown'}`
  ]
  try {
    if (!window.commandExists || typeof window.commandExists.exists !== 'function') {
      throw new Error('Command detection bridge is unavailable')
    }
    const [nodeExists, npmExists, result] = await Promise.all([
      window.commandExists.exists('node'),
      window.commandExists.exists('npm'),
      window.commandExists.exists('picgo')
    ])
    debugMessages.push(`Node.js detected: ${nodeExists}`, `npm detected: ${npmExists}`, `PicGo-Core detected: ${result}`)
    picgoExists.value = result
    picgoDetectionFailed.value = false
    if (result) {
      lastSuccessTime.value = new Date().toISOString()
      consecutiveFailures.value = 0
    } else {
      debugMessages.push('PicGo-Core was not found. Check its installation and PATH in the Electron environment.')
    }
  } catch (error) {
    picgoExists.value = false
    picgoDetectionFailed.value = true
    consecutiveFailures.value++
    debugMessages.push(error instanceof Error ? error.stack || error.message : String(error))
  } finally {
    picgoDebugInfo.value = debugMessages.join('\n')
    isDetecting.value = false
  }
}

const testPiclist = async(): Promise<void> => {
  const seq = ++piclistCheckSeq
  isDetectingPiclist.value = true
  const checkedAt = new Date().toISOString()
  piclistLastDetectionTime.value = checkedAt
  const targetUrl = prefPiclistUrl.value || DEFAULT_PICLIST_URL
  const debugMessages = [
    `Detection time: ${checkedAt}`,
    `Configured URL: ${redactPiclistUrl(targetUrl)}`
  ]
  try {
    if (!window.uploader || typeof window.uploader.checkPiclist !== 'function') {
      throw new Error('PicList detection bridge is unavailable')
    }
    const result = await window.uploader.checkPiclist(targetUrl)
    if (seq !== piclistCheckSeq) return
    if (result.endpoint) debugMessages.push(`Heartbeat endpoint: ${result.endpoint}`)
    debugMessages.push(`PicList reachable: ${result.available}`)
    piclistAvailable.value = result.available
    piclistDetectionFailed.value = false
    if (result.available) {
      piclistLastSuccessTime.value = new Date().toISOString()
      piclistConsecutiveFailures.value = 0
    } else {
      piclistConsecutiveFailures.value++
      if (result.error) debugMessages.push(`Details: ${result.error}`)
    }
  } catch (error) {
    if (seq !== piclistCheckSeq) return
    piclistAvailable.value = false
    piclistDetectionFailed.value = true
    piclistConsecutiveFailures.value++
    debugMessages.push(error instanceof Error ? error.stack || error.message : String(error))
  } finally {
    if (seq === piclistCheckSeq) {
      piclistDebugInfo.value = debugMessages.join('\n')
      isDetectingPiclist.value = false
    }
  }
}

const stopRealtimeDetection = (): void => {
  detectionGeneration++
  piclistCheckSeq++
  isDetectingPiclist.value = false
  if (detectionTimer) clearTimeout(detectionTimer)
  detectionTimer = undefined
}
const scheduleNextDetection = (generation: number): void => {
  if (generation !== detectionGeneration || !isPageVisible.value) return
  if (currentUploader.value === 'picgo') {
    const interval = Math.min(30_000 * 2 ** consecutiveFailures.value, 300_000)
    detectionTimer = setTimeout(async() => {
      await testPicgo()
      scheduleNextDetection(generation)
    }, interval)
  } else if (currentUploader.value === 'piclist') {
    const interval = Math.min(30_000 * 2 ** piclistConsecutiveFailures.value, 300_000)
    detectionTimer = setTimeout(async() => {
      await testPiclist()
      scheduleNextDetection(generation)
    }, interval)
  }
}
const startRealtimeDetection = (): void => {
  stopRealtimeDetection()
  if (!isPageVisible.value) return
  const generation = detectionGeneration
  if (currentUploader.value === 'picgo') {
    void testPicgo().then(() => scheduleNextDetection(generation))
  } else if (currentUploader.value === 'piclist') {
    void testPiclist().then(() => scheduleNextDetection(generation))
  }
}
const handleVisibilityChange = (): void => {
  isPageVisible.value = !document.hidden
  if (isPageVisible.value) {
    startRealtimeDetection()
  } else {
    stopRealtimeDetection()
  }
}
watch(currentUploader, startRealtimeDetection)
watch(prefPiclistUrl, () => {
  if (currentUploader.value === 'piclist') {
    piclistConsecutiveFailures.value = 0
    startRealtimeDetection()
  }
})
onMounted(() => {
  document.addEventListener('visibilitychange', handleVisibilityChange)
  startRealtimeDetection()
})
onActivated(() => {
  isPageVisible.value = true
  startRealtimeDetection()
})
onDeactivated(() => {
  isPageVisible.value = false
  stopRealtimeDetection()
})
onUnmounted(() => {
  stopRealtimeDetection()
  document.removeEventListener('visibilitychange', handleVisibilityChange)
})
</script>

<style scoped>
.pref-image-uploader { color: var(--editorColor); font-size: 14px; }
.debug-info { margin-top: 16px; }
.debug-info summary { cursor: pointer; }
.debug-info pre {
  max-height: 200px;
  overflow: auto;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
