<template>
  <p
    v-if="errorMessage"
    class="license-error"
    role="alert"
  >
    {{ errorMessage }}
  </p>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { licenseState } from '@/services/license'

const { t } = useI18n()
const errorMessage = computed(() => {
  const s = licenseState.value
  if (!s.errorCode) return ''
  return t(`license.errors.${s.errorCode}`, {
    currentMajor: s.majorVersion,
    licensedMajor: s.licensedMajor ?? '?',
    active: s.activeDevices ?? 0,
    max: s.maxDevices ?? 0
  })
})
</script>

<style scoped>
.license-error {
  margin: 0 0 12px;
  padding: 9px 12px;
  border-radius: 8px;
  font-size: 12.5px;
  color: var(--editorColor);
  background: color-mix(in srgb, #d9534f 14%, var(--floatBgColor));
  border: 1px solid color-mix(in srgb, #d9534f 36%, transparent);
}
</style>
