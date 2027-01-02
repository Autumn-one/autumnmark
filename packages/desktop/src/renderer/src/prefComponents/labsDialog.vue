<template>
  <el-dialog
    v-model="visible"
    class="labs-dialog"
    align-center
    append-to-body
    width="min(500px, calc(100vw - 32px))"
    @closed="emit('closed')"
  >
    <template #header="{ titleId }">
      <h2 :id="titleId">
        <ginkgo-leaf />
        {{ t('labs.title') }}
      </h2>
    </template>
    <p class="labs-note">
      {{ t('labs.note') }}
    </p>
    <p class="labs-empty">
      {{ t('labs.empty') }}
    </p>
    <div class="labs-options">
      <Bool
        :description="t('labs.showEntry')"
        :bool="experiments.showEntry"
        :disable="saving"
        :on-change="showEntry => save({ ...experiments, showEntry })"
      />
    </div>
    <p
      v-if="error"
      role="alert"
    >
      {{ t('labs.' + error) }}
    </p>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Experiments } from '@shared/types/experiments'
import { experiments } from '@/services/experiments'
import Bool from './common/bool/index.vue'
import GinkgoLeaf from './theme/ginkgoLeaf.vue'

const emit = defineEmits<{ closed: [] }>()
const { t } = useI18n()
const visible = ref(true)
const saving = ref(false)
const error = ref('')

async function save(next: Experiments): Promise<void> {
  if (saving.value) return
  saving.value = true
  error.value = ''
  try {
    const result = await window.electron.ipcRenderer.invoke('mt::experiments::update', next)
    if (result !== 'saved') error.value = result
  } catch {
    error.value = 'failed'
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
:global(.el-dialog.labs-dialog) {
  --el-dialog-padding-primary: 22px;
  max-height: calc(100vh - 32px);
  overflow-y: auto;
}
:global(.labs-dialog .el-dialog__header) { padding: 0 36px 12px 0; }
:global(.labs-dialog .el-dialog__headerbtn) { top: -8px; right: -8px; }
:global(.labs-dialog .el-switch) { --el-switch-on-color: var(--themeColor); }
.labs-note, .labs-empty {
  color: var(--editorColor80);
  font-size: 13px;
  line-height: 1.6;
}
h2 {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 18px;
  color: var(--editorColor);
}
.labs-note { margin: 0 0 10px; }
.labs-empty {
  margin: 0 0 14px;
  color: var(--editorColor60);
}
.labs-options { border-top: 1px solid var(--floatBorderColor); }
[role="alert"] { color: var(--el-color-danger); }
</style>
