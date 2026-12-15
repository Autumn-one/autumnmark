<template>
  <el-dialog
    :model-value="updates.visible"
    :title="t('updates.title')"
    class="update-dialog"
    :width="showAdvertisement ? 'min(504px, calc(100vw - 32px))' : 'min(420px, calc(100vw - 32px))'"
    align-center
    append-to-body
    @update:model-value="updates.hide"
  >
    <template #header="{ titleId }">
      <update-dialog-header
        :title-id="titleId"
        :title="t('updates.title')"
      >
        <Download />
      </update-dialog-header>
    </template>
    <div class="update-status">
      <span role="status">{{ status }}</span>
      <strong v-if="percent !== null">{{ percent }}%</strong>
    </div>
    <div
      v-if="busy || state.phase === 'ready' || state.phase === 'installing'"
      class="update-meter"
      :class="{ indeterminate: percent === null && state.phase !== 'ready' }"
      role="progressbar"
      :aria-label="t('updates.title')"
      :aria-valuenow="percent ?? (state.phase === 'ready' ? 100 : undefined)"
    >
      <span :style="{ width: (percent ?? 100) + '%' }" />
    </div>
    <div
      v-if="progress"
      class="update-details"
    >
      <span>
        {{ size.format(progress.transferred / 1e6) }}
        <template v-if="progress.total > 0"> / {{ size.format(progress.total / 1e6) }}</template>
      </span>
      <span v-if="progress.bytesPerSecond > 0 && !waiting && percent !== 100">
        {{ speed.format(progress.bytesPerSecond / 1e6) }}
      </span>
    </div>
    <p
      v-if="waiting"
      class="update-hint"
      role="status"
    >
      {{ t('updates.waiting') }}
    </p>
    <p
      v-if="state.phase === 'ready' && state.ignored"
      class="update-hint"
    >
      {{ t('updates.ignoredReady') }}
    </p>
    <p
      v-if="ignoreError"
      class="update-hint update-error"
      role="alert"
    >
      {{ t('updates.saveFailed') }}
    </p>
    <update-advertisement
      v-if="showAdvertisement && advertisement"
      :ad="advertisement"
    />
    <template #footer>
      <div class="update-footer">
        <el-button
          v-if="supported && state.phase !== 'installing'"
          link
          type="primary"
          @click="openSettings"
        >
          {{ t('updates.settings') }}
        </el-button>
        <div class="update-actions">
          <el-button
            v-if="state.phase === 'ready' && !state.ignored"
            link
            :loading="ignoring"
            @click="ignoreVersion"
          >
            {{ t('updates.ignoreVersion') }}
          </el-button>
          <el-button @click="updates.hide">
            {{ busy ? t('updates.background') : state.phase === 'ready' ? t('updates.later') : t('titleBar.close') }}
          </el-button>
          <el-button
            v-if="canInstall"
            type="primary"
            :disabled="ignoring"
            @click="updates.install"
          >
            {{ t('updates.install') }}
          </el-button>
          <el-button
            v-else-if="state.phase === 'error'"
            type="primary"
            @click="updates.retry"
          >
            {{ t('updates.retry') }}
          </el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import { Download } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { useAutoUpdatesStore } from '@/store/autoUpdates'
import { usePreferencesStore } from '@/store/preferences'
import { renderAdvertisement, type AdvertisementView } from '@/util/updateAdvertisement'
import UpdateAdvertisement from './updateAdvertisement.vue'
import UpdateDialogHeader from './updateDialogHeader.vue'

const updates = useAutoUpdatesStore()
const { ipcRenderer: ipc, isUpdatable: supported } = window.electron
let cached: AdvertisementView | null = null
const advertisement = shallowRef<AdvertisementView | null>(null)
const stopAdvertisements = ipc.on('mt::update-advertisement', (_event, next) => {
  cached = next ? renderAdvertisement(next) : null
})
onBeforeUnmount(stopAdvertisements)
const stopListening = updates.listen()
onBeforeUnmount(stopListening)
const { t, locale } = useI18n()
const { state, progress, percent, status } = storeToRefs(updates)
const preferences = usePreferencesStore()
const showAdvertisement = computed(() => !!advertisement.value && state.value.phase !== 'error' &&
  state.value.phase !== 'installing' && state.value.phase !== 'idle')
const busy = computed(() => ['checking', 'downloading'].includes(state.value.phase))
const size = computed(() => new Intl.NumberFormat(locale.value, {
  style: 'unit', unit: 'megabyte', maximumFractionDigits: 1
}))
const speed = computed(() => new Intl.NumberFormat(locale.value, {
  style: 'unit', unit: 'megabyte-per-second', maximumFractionDigits: 2
}))
const canInstall = computed(() => state.value.phase === 'ready' ||
  (state.value.phase === 'error' && state.value.stage === 'install'))
const ignoring = ref(false)
const ignoreError = ref(false)

function openSettings(): void {
  updates.hide()
  ipc.send('mt::open-setting-window', 'updates')
}

async function ignoreVersion(): Promise<void> {
  const current = state.value
  if (current.phase !== 'ready' || current.ignored || ignoring.value) return
  ignoring.value = true
  ignoreError.value = false
  try {
    const result = await ipc.invoke('mt::update-ignore', current.version)
    if (result === 'ignored') {
      const message = preferences.automaticUpdates ? 'updates.ignoredNoticeWithReminder' : 'updates.ignoredNotice'
      ElMessage.success(t(message, { version: current.version }))
    } else {
      ignoreError.value = result === 'failed'
    }
  } catch {
    ignoreError.value = true
  } finally {
    ignoring.value = false
  }
}

watch(() => updates.visible, visible => {
  ignoreError.value = false
  // A background refresh must not move the controls under the user's pointer.
  if (visible) advertisement.value = cached && cached.expiresAt > Date.now() ? cached : null
})
const waiting = ref(false)
watch([() => updates.visible, () => state.value.phase, () => progress.value?.transferred], (_, __, cleanUp) => {
  waiting.value = false
  if (!updates.visible || !busy.value || percent.value === 100) return
  const timer = setTimeout(() => { waiting.value = true }, 15000)
  cleanUp(() => clearTimeout(timer))
}, { immediate: true })
</script>

<style scoped>
.update-status, .update-details {
  display: flex;
  align-items: center;
  gap: 12px;
}

.update-status, .update-details {
  justify-content: space-between;
  color: var(--editorColor80);
  font-variant-numeric: tabular-nums;
}

.update-meter {
  overflow: hidden;
  height: 7px;
  margin-top: 14px;
  border-radius: 8px;
  background: var(--editorColor10);
}

.update-meter > span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--themeColor);
  transition: width 240ms ease-out;
}

.update-meter.indeterminate > span {
  max-width: 35%;
  animation: update-pulse 1.6s ease-in-out infinite alternate;
}

@keyframes update-pulse {
  to { transform: translateX(185%); }
}

.update-details, .update-hint {
  margin: 8px 0 0;
  color: var(--editorColor60);
  font-size: 12px;
}

.update-error {
  color: var(--deleteColor);
}

.update-footer, .update-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.update-actions {
  justify-content: flex-end;
  margin-inline-start: auto;
}

.update-actions .el-button + .el-button {
  margin-inline-start: 0;
}

.update-footer .el-button.is-link {
  color: var(--editorColor60);
  box-shadow: none;
}

.update-footer .el-button.is-link.el-button--primary {
  color: color-mix(in srgb, var(--themeColor) 60%, var(--editorColor80));
}

.update-footer .el-button.is-link:hover {
  text-decoration: underline;
}

@media (prefers-reduced-motion: reduce) {
  .update-meter > span { transition: none; }
  .update-meter.indeterminate > span { animation: none; }
}
</style>
