<template>
  <div
    class="command-item"
    :tabindex="reason ? 0 : undefined"
    :role="reason ? 'group' : undefined"
    :aria-label="reason ? name : undefined"
    :aria-description="reason || undefined"
  >
    <icon-tooltip
      :content="tip"
      :disabled="hideTip"
    >
      <div
        class="command-trigger"
        role="group"
        :aria-label="tip"
      >
        <slot />
      </div>
    </icon-tooltip>
    <slot name="extras" />
  </div>
</template>

<script setup lang="ts">
import IconTooltip from '@/components/iconTooltip/index.vue'

defineProps<{
  name: string
  reason: string
  tip: string
  hideTip: boolean
}>()
</script>

<style scoped>
.command-item, .command-trigger {
  display: flex;
  flex: none;
  align-items: center;
  gap: 3px;
  width: max-content;
}
.command-item[tabindex] .command-trigger > :slotted(*) { pointer-events: none; }
.command-item:focus-visible { outline: 1px solid var(--themeColor); }
</style>
