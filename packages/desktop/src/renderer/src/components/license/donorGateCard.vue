<template>
  <section
    class="donor-gate"
    :class="{ compact }"
    data-testid="donor-gate-card"
  >
    <div class="donor-info">
      <Lock aria-hidden="true" />
      <h3>{{ feature === 'sync' ? t('license.gate.syncTitle') : t('license.gate.studyTitle') }}</h3>
    </div>
    <button
      type="button"
      class="primary"
      @click="openLicenseSettings"
    >
      {{ licenseState.hasStoredToken ? t('license.actions.openSettings') : t('license.actions.goToActivation') }}
      <ArrowRight aria-hidden="true" />
    </button>
  </section>
</template>

<script setup lang="ts">
import { ArrowRight, Lock } from '@element-plus/icons-vue'
import { useI18n } from 'vue-i18n'
import { licenseState } from '@/services/license'

defineProps<{
  feature: 'sync' | 'study'
  compact?: boolean
}>()

const { t } = useI18n()

function openLicenseSettings(): void {
  window.electron.ipcRenderer.send('mt::open-setting-window', 'license')
}
</script>

<style scoped>
.donor-gate {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 20px;
  border: 1px solid var(--floatBorderColor);
  border-radius: 12px;
  background: var(--floatBgColor);
}

.donor-gate.compact {
  padding: 14px;
}

.donor-info {
  display: flex;
  align-items: center;
  gap: 10px;
}

.donor-info h3 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--editorColor);
}

.donor-info svg {
  flex: none;
  width: 20px;
  color: var(--themeColor);
}

.donor-gate button.primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 14px;
  border: 0;
  border-radius: 8px;
  background: var(--buttonPrimaryBgColor);
  color: var(--buttonPrimaryFontColor);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.donor-gate button.primary:hover {
  background: var(--buttonPrimaryBgColorHover);
  color: var(--buttonPrimaryFontColorHover);
}

.donor-gate button svg {
  width: 13px;
}
</style>
