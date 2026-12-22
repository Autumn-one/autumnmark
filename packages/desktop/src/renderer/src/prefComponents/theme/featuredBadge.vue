<template>
  <span class="theme-featured">
    <StarFilled aria-hidden="true" />
    {{ t('preferences.theme.featured') }}
  </span>
</template>

<script setup lang="ts">
import { StarFilled } from '@element-plus/icons-vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<style scoped>
.theme-featured {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  flex: none;
  padding: 1px 6px;
  border: 1px solid #c58b303d;
  border-radius: 5px;
  background: #fff3d6;
  color: #835009;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.4;
  white-space: nowrap;
}
body.dark .theme-featured {
  background: #43331e;
  color: #ffdc92;
}
.theme-featured svg { width: 12px; height: 12px; }
</style>
