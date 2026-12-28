<template>
  <el-popover
    v-if="visible"
    :width="240"
    :placement="sidebar === 'left' ? 'top-start' : 'top-end'"
    :show-after="180"
    :show-arrow="false"
    :offset="7"
    popper-class="star-float"
  >
    <template #reference>
      <button
        type="button"
        class="plain-button stargazer-trigger"
        :aria-label="t('stargazer.tooltip', { login: stargazer.snapshot.verified?.login })"
        @click.stop="stargazer.openDialog()"
      >
        <stargazer-emblem :size="19" interactive />
      </button>
    </template>
    <stargazer-entry-card variant="sidebar" />
  </el-popover>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { isMac } from '@/util'
import { useLayoutStore } from '@/store/layout'
import { usePreferencesStore } from '@/store/preferences'
import { useStargazerStore } from '@/store/stargazer'
import StargazerEmblem from './stargazerEmblem.vue'
import StargazerEntryCard from './stargazerEntryCard.vue'

const props = defineProps<{ sidebar?: 'left' | 'right' }>()
const { t } = useI18n()
const stargazer = useStargazerStore()
const layout = useLayoutStore()
const prefs = usePreferencesStore()
const visible = computed(() => {
  const native = (window.marktext?.env?.titleBarStyle ?? prefs.titleBarStyle) === 'native'
  const side = layout.effectiveLeftVisible ? 'left' : layout.effectiveRightVisible ? 'right' : undefined
  const target = !isMac && native ? side : undefined
  return stargazer.isVerified && prefs.showStargazerBadge && target === props.sidebar
})
</script>

<style scoped>
.stargazer-trigger { display: grid; place-items: center; width: 28px; height: 27px; padding: 0; border-radius: 6px; }
.stargazer-trigger:is(:hover, :focus-visible, [aria-expanded=true]) { background: #e3a43920; }
:global(.el-popover.el-popper.star-float) {
  padding: 0;
  border: 0;
  border-radius: 10px;
  background: var(--floatBgColor);
  box-shadow: 0 6px 23px #391e0b26;
}
</style>
