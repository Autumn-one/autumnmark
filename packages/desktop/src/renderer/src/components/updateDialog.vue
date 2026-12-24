<template>
  <el-dialog
    :model-value="updates.visible"
    :title="t('updates.title')"
    class="update-dialog"
    :width="wideDialog ? 'min(504px, calc(100vw - 32px))' : 'min(420px, calc(100vw - 32px))'"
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
    <el-button
      v-if="releaseUrl"
      link
      type="primary"
      @click="openReleases"
    >
      {{ windowIsMac ? 'GitHub Releases' : t('updates.manualDownload') }} ↗
    </el-button>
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
    <div
      v-if="showTabs && advertisement && releaseNotesView"
      class="update-showcase"
    >
      <div
        class="update-tabs"
        role="tablist"
        :aria-label="t('updates.title')"
        @keydown.left.prevent="selectTab('ad')"
        @keydown.right.prevent="selectTab('notes')"
      >
        <button
          :id="adTabId"
          type="button"
          role="tab"
          class="update-tab"
          :class="{ 'is-active': activeTab === 'ad', 'is-ad': activeTab === 'ad' }"
          :aria-selected="activeTab === 'ad'"
          :aria-controls="panelId"
          :tabindex="activeTab === 'ad' ? 0 : -1"
          @click="selectTab('ad')"
        >
          <el-icon><Star /></el-icon>
          <span>{{ t('updates.featuredTab') }}</span>
        </button>
        <button
          :id="notesTabId"
          type="button"
          role="tab"
          class="update-tab"
          :class="{ 'is-active': activeTab === 'notes' }"
          :aria-selected="activeTab === 'notes'"
          :aria-controls="panelId"
          :tabindex="activeTab === 'notes' ? 0 : -1"
          @click="selectTab('notes')"
        >
          <el-icon><Document /></el-icon>
          <span>{{ t('updates.releaseNotesTab') }}</span>
          <span class="update-tab-version">v{{ releaseNotesView.version }}</span>
        </button>
      </div>
      <div
        :id="panelId"
        class="update-tab-panel"
        role="tabpanel"
        :aria-labelledby="activeTab === 'ad' ? adTabId : notesTabId"
      >
        <update-advertisement
          v-if="activeTab === 'ad'"
          :ad="advertisement"
          embedded
          :collapsible="false"
        />
        <update-release-notes
          v-else
          :notes="releaseNotesView"
          embedded
        />
      </div>
    </div>
    <update-advertisement
      v-else-if="showAdvertisement && advertisement"
      :ad="advertisement"
    />
    <update-release-notes
      v-else-if="showReleaseNotes && releaseNotesView"
      :notes="releaseNotesView"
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
            {{ t('installer' in state && state.installer === 'dmg'
              ? (state.phase === 'ready' && state.opened ? 'updates.reopenDmg' : 'updates.openDmg')
              : 'updates.install') }}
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
import { computed, onBeforeUnmount, ref, shallowRef, useId, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import { Document, Download, Star } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import type { UpdateReleaseNotes as UpdateReleaseNotesPayload } from '@shared/types/ipc'
import { manualUpdateUrl } from '@/util/manualUpdateUrl'
import { useAutoUpdatesStore } from '@/store/autoUpdates'
import { usePreferencesStore } from '@/store/preferences'
import { renderAdvertisement, type AdvertisementView } from '@/util/updateAdvertisement'
import { renderReleaseNotes } from '@/util/updateReleaseNotes'
import UpdateAdvertisement from './updateAdvertisement.vue'
import UpdateDialogHeader from './updateDialogHeader.vue'
import UpdateReleaseNotes from './updateReleaseNotes.vue'

type ShowcaseTab = 'ad' | 'notes'

const updates = useAutoUpdatesStore()
const windowIsMac = window.electron.process.platform === 'darwin'

function openReleases(): void {
  if (releaseUrl.value) void window.electron.shell.openExternal(releaseUrl.value)
}

const { ipcRenderer: ipc, isUpdatable: supported } = window.electron
let cached: AdvertisementView | null = null
let cachedNotes: UpdateReleaseNotesPayload | null = null
const advertisement = shallowRef<AdvertisementView | null>(null)
const releaseNotes = shallowRef<UpdateReleaseNotesPayload | null>(null)
const activeTab = ref<ShowcaseTab>('ad')
const adTabId = useId()
const notesTabId = useId()
const panelId = useId()
const stopAdvertisements = ipc.on('mt::update-advertisement', (_event, next) => {
  cached = next ? renderAdvertisement(next) : null
})
onBeforeUnmount(stopAdvertisements)
const stopReleaseNotes = ipc.on('mt::update-release-notes', (_event, next) => {
  cachedNotes = next
  if (updates.visible && next && (!releaseNotes.value || releaseNotes.value.version !== next.version)) {
    releaseNotes.value = next
  }
})
onBeforeUnmount(stopReleaseNotes)
const stopListening = updates.listen()
onBeforeUnmount(stopListening)
const { t, locale } = useI18n()
const { state, progress, percent, status } = storeToRefs(updates)
const releaseUrl = computed(() => manualUpdateUrl(state.value, windowIsMac))
const preferences = usePreferencesStore()
const activeVersion = computed(() => 'version' in state.value ? state.value.version?.replace(/^v/i, '') : undefined)
const showAdvertisement = computed(() => !!advertisement.value && state.value.phase !== 'error' &&
  state.value.phase !== 'installing' && state.value.phase !== 'idle')
const releaseNotesView = computed(() => {
  const notes = releaseNotes.value
  if (!notes || !activeVersion.value || notes.version !== activeVersion.value) return null
  if (state.value.phase === 'installing' || state.value.phase === 'idle') return null
  return renderReleaseNotes(notes, locale.value)
})
const showReleaseNotes = computed(() => !!releaseNotesView.value)
const showTabs = computed(() => showAdvertisement.value && showReleaseNotes.value)
const wideDialog = computed(() => showAdvertisement.value || showReleaseNotes.value)

function selectTab(tab: ShowcaseTab): void {
  activeTab.value = tab
}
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
  if (visible) {
    advertisement.value = cached && cached.expiresAt > Date.now() ? cached : null
    releaseNotes.value = cachedNotes
    activeTab.value = 'ad'
  }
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

.update-showcase {
  margin-top: 18px;
}

.update-tabs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px;
  padding: 4px;
  margin-bottom: 10px;
  border-radius: 11px;
  background: var(--editorColor04);
  border: 1px solid var(--editorColor10);
}

.update-tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 0;
  padding: 6px 10px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--editorColor60);
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.4;
  cursor: pointer;
  transition: background-color 150ms ease, color 150ms ease, box-shadow 150ms ease;
}

.update-tab:hover {
  color: var(--editorColor80);
}

.update-tab.is-active {
  background: var(--floatBgColor);
  color: var(--editorColor);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
}

.update-tab.is-active.is-ad {
  color: color-mix(in srgb, #607edd 55%, var(--editorColor));
}

.update-tab-version {
  flex: none;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--themeColor10);
  color: var(--themeColor);
  font-size: 11px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.update-tab-panel {
  display: flex;
  flex-direction: column;
  min-height: 224px;
}

@media (max-height: 580px) {
  .update-tab-panel {
    min-height: 0;
  }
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
  .update-tab { transition: none; }
}
</style>
