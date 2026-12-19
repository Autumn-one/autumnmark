<template>
  <div
    class="integration"
    :aria-busy="busy"
  >
    <p>{{ t('integration.open') }}</p>
    <p class="notes">
      {{ t('integration.hint') }}
    </p>
    <p
      v-if="status && !status.states"
      class="notes"
    >
      {{ t('integration.packaged') }}
    </p>
    <div
      v-if="failed"
      role="alert"
    >
      {{ t('integration.error') }}
      <el-button
        :disabled="busy"
        @click="refresh"
      >
        {{ t('largeFile.retry') }}
      </el-button>
    </div>
    <section
      v-for="id in integrationGroups"
      :id="`setting-integration-${id}`"
      :key="id"
    >
      <Bool
        :description="t(`integration.${id}`)"
        :notes="t(id === 'folders' ? 'integration.add' : 'integration.tabs')"
        :detailed-description="id === 'folders' ? '' : status?.extensions[id].map(ext => '.' + ext).join(', ')"
        :bool="!!status?.states && status.states[id] !== 'off'"
        :disable="busy || !status?.states"
        :on-change="value => update(id, value)"
      />
      <div
        v-if="status?.states?.[id] === 'stale'"
        class="repair"
      >
        <span>{{ t('integration.stale') }}</span>
        <el-button
          :disabled="busy"
          @click="update(id, true)"
        >
          {{ t('integration.repair') }}
        </el-button>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { integrationGroups, type IntegrationGroup, type IntegrationStatus } from '@shared/types/systemIntegration'
import Bool from '../common/bool/index.vue'

const { t, locale } = useI18n()
const ipc = window.electron.ipcRenderer
const status = ref<IntegrationStatus>()
const pending = ref(0)
const busy = computed(() => pending.value > 0)
const failed = ref(false)
let latest = 0

async function request(change?: { id: IntegrationGroup; enabled: boolean }) {
  const version = ++latest
  pending.value++
  failed.value = false
  try {
    const result = change
      ? await ipc.invoke('mt::integration::set', change.id, change.enabled)
      : await ipc.invoke('mt::integration::status')
    if (version === latest) status.value = result
  } catch {
    if (version !== latest) return
    failed.value = true
    status.value = undefined
    if (change) {
      try {
        const actual = await ipc.invoke('mt::integration::status')
        if (version === latest) status.value = actual
      } catch {
        // Keep controls disabled until a retry can confirm the registry state.
      }
    }
  } finally {
    pending.value--
  }
}

function refresh() {
  void request()
}

function update(id: IntegrationGroup, enabled: boolean) {
  if (busy.value) return
  void request({ id, enabled })
}

watch(locale, refresh, { immediate: true })
</script>

<style scoped>
.integration section {
  border-top: 1px solid var(--editorColor10);
}
.repair,
[role="alert"] {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin: 0 0 16px;
  font-size: 13px;
  line-height: 1.5;
}
</style>
