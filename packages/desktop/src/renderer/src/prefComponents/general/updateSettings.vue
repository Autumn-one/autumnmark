<template>
  <compound class="update-settings">
    <template #head>
      <h6 class="title">
        {{ t('updates.title') }}
      </h6>
    </template>
    <template #children>
      <bool
        id="setting-automaticUpdates"
        :description="t('updates.automatic')"
        :notes="automaticNote"
        :bool="supported && automaticUpdates"
        :disable="!supported || busy"
        :on-change="changeAutomaticUpdates"
      />
      <p
        v-if="saveError"
        class="notes update-settings-error"
        role="alert"
      >
        {{ t('updates.saveFailed') }}
      </p>
      <setting-row
        compact
        :description="t('updates.currentVersion', { version: appVersion })"
      >
        <el-button
          :disabled="!supported"
          @click="updates.retry"
        >
          {{ t('menu.help.checkUpdates') }}
        </el-button>
      </setting-row>
    </template>
  </compound>

  <el-dialog
    v-model="confirming"
    :title="t('updates.turnOff')"
    class="update-dialog"
    width="min(420px, calc(100vw - 32px))"
    align-center
    append-to-body
  >
    <template #header="{ titleId }">
      <update-dialog-header
        :title-id="titleId"
        :title="t('updates.turnOff')"
      >
        <SwitchButton />
      </update-dialog-header>
    </template>
    <p class="turn-off-description">
      {{ t('updates.turnOffDetail') }}
    </p>
    <p
      v-if="activity"
      class="turn-off-note"
    >
      {{ t(activityNotes[activity]) }}
    </p>
    <template #footer>
      <el-button @click="confirming = false">
        {{ t('common.cancel') }}
      </el-button>
      <el-button
        type="primary"
        @click="confirmDisable"
      >
        {{ t('updates.turnOffAction') }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import { SwitchButton } from '@element-plus/icons-vue'
import type { UpdateActivity } from '@shared/types/ipc'
import UpdateDialogHeader from '@/components/updateDialogHeader.vue'
import { useMainStore } from '@/store'
import { useAutoUpdatesStore } from '@/store/autoUpdates'
import { usePreferencesStore } from '@/store/preferences'
import Bool from '../common/bool/index.vue'
import Compound from '../common/compound/index.vue'
import SettingRow from '../common/settingRow.vue'

const { t } = useI18n()
const { automaticUpdates } = storeToRefs(usePreferencesStore())
const { appVersion } = storeToRefs(useMainStore())
const updates = useAutoUpdatesStore()
const { ipcRenderer: ipc, isUpdatable: supported } = window.electron
const busy = ref(false)
const confirming = ref(false)
const saveError = ref(false)
const activity = ref<UpdateActivity>(null)
const activityNotes = {
  checking: 'updates.turnOffChecking',
  downloading: 'updates.turnOffDownloading',
  ready: 'updates.turnOffReady'
} as const
const automaticNote = computed(() => {
  if (!supported) return t('updates.unsupported')
  return t(automaticUpdates.value ? 'updates.automaticOn' : 'updates.automaticOff')
})

async function saveAutomaticUpdates(enabled: boolean): Promise<void> {
  busy.value = true
  saveError.value = false
  try {
    const result = await ipc.invoke('mt::preferences::update', { automaticUpdates: enabled })
    saveError.value = result.status !== 'persisted'
  } catch {
    saveError.value = true
  } finally {
    busy.value = false
  }
}

async function changeAutomaticUpdates(enabled: boolean): Promise<void> {
  if (busy.value || enabled === automaticUpdates.value) return
  if (enabled) {
    await saveAutomaticUpdates(true)
    return
  }
  busy.value = true
  saveError.value = false
  try {
    activity.value = await ipc.invoke('mt::update-activity')
  } catch {
    activity.value = null
  } finally {
    busy.value = false
  }
  confirming.value = true
}

function confirmDisable(): void {
  confirming.value = false
  void saveAutomaticUpdates(false)
}
</script>

<style scoped>
.update-settings {
  border-block: 1px solid var(--editorColor10);
  padding-block: 12px 4px;
}

.update-settings .update-settings-error {
  color: var(--deleteColor);
}

.update-settings :deep(.pref-switch-item.ag-underdevelop) {
  opacity: 1;
}

.turn-off-description {
  margin: 0;
}

.turn-off-note {
  margin: 8px 0 0;
  color: var(--editorColor60);
  font-size: 12px;
}
</style>
