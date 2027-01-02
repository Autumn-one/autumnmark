<template>
  <span
    class="theme-star"
    :class="{ 'is-locked': locked }"
    :title="locked ? t('stargazer.themeHint') : undefined"
  >
    <StarFilled aria-hidden="true" />
    <span>{{ t('stargazer.themeBadge') }}</span>
    <Lock
      v-if="locked"
      aria-hidden="true"
    />
  </span>
</template>

<script setup lang="ts">
import { Lock, StarFilled } from '@element-plus/icons-vue'
import { useI18n } from 'vue-i18n'

defineProps<{ locked?: boolean }>()
const { t } = useI18n()
</script>

<style scoped>
.theme-star {
  display: inline-flex;
  align-items: center;
  justify-self: start;
  gap: 3px;
  max-width: 100%;
  min-width: 0;
  padding: 1px 5px;
  border-radius: 5px;
  background: color-mix(in srgb, #d99417 14%, var(--editorBgColor));
  color: color-mix(in srgb, #ce8500 40%, var(--editorColor));
  font-size: 11px;
  font-weight: 600;
  line-height: 14px;
  white-space: nowrap;
}
.theme-star > span { overflow: hidden; text-overflow: ellipsis; }
.theme-star svg { flex: none; width: 13px; height: 13px; }
</style>
