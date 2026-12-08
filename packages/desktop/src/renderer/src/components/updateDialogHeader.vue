<template>
  <div class="update-header">
    <el-icon
      class="update-icon"
      :size="22"
    >
      <slot />
    </el-icon>
    <h2 :id="titleId">
      {{ title }}
    </h2>
  </div>
</template>

<script setup lang="ts">
defineProps<{ title: string; titleId: string }>()
</script>

<style scoped>
:global(.el-dialog.update-dialog) {
  --el-dialog-padding-primary: 24px;
  border-radius: 16px;
}

.update-header {
  display: flex;
  align-items: center;
  gap: 12px;
}

.update-icon {
  flex: none;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  color: var(--themeColor);
  background: var(--themeColor10);
}

.update-header h2 {
  margin: 0;
  color: var(--editorColor);
  font-size: 18px;
  font-weight: 600;
}
</style>
