<template>
  <section class="recent-files-projects" :aria-label="t('recent.noTabsOpen')">
    <img :src="AppLogo" alt="" width="48" height="48" draggable="false" />
    <h1><span lang="zh-CN">秋笺</span> {{ APP_NAME }}</h1>
    <button
      v-if="stargazer.isVerified && stargazer.snapshot.verified"
      type="button"
      class="plain-button stargazer-welcome-pill stargazer-trigger"
      @click="stargazer.openDialog()"
    >
      <stargazer-emblem
        :size="14"
        interactive
      />
      <span>{{ t('stargazer.welcomeSignature', { login: stargazer.snapshot.verified.login }) }}</span>
      <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true">
        <path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.5" />
      </svg>
    </button>
    <EmptyStateButton
      class="new-file"
      :label="t('recent.newFile')"
      @click="newFile"
    />
    <EmptyStateButton
      :label="t('drawing.new')"
      @click="bus.emit('drawing::new')"
    />
  </section>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import AppLogo from '@/assets/images/logo.png'
import EmptyStateButton from '@/components/emptyStateButton.vue'
import StargazerEmblem from '@/components/stargazer/stargazerEmblem.vue'
import { useEditorStore } from '@/store/editor'
import { useStargazerStore } from '@/store/stargazer'
import { APP_NAME } from '@shared/brand'
import { t } from '../../i18n'
import bus from '@/bus'

const editorStore = useEditorStore()
const stargazer = useStargazerStore()

onMounted(() => {
  stargazer.ensureInitialized()
})

const newFile = () => {
  editorStore.NEW_UNTITLED_TAB({})
}
</script>

<style scoped>
.recent-files-projects {
  background: var(--editorBgColor);
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 16px;
  text-align: center;
  color: var(--editorColor);
}

h1 {
  margin: 0;
  font-size: 19px;
  line-height: 1.5;
  font-weight: 600;
}

.new-file {
  margin-top: 5px;
}

.stargazer-welcome-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 11px;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, #c88d2c 32%, transparent);
  background: color-mix(in srgb, #e3a73b 9%, transparent);
  color: var(--editorColor80);
  font-size: 12px;
  line-height: 1.4;
  transition: background-color 160ms ease, border-color 160ms ease, transform 160ms ease;
}

.stargazer-welcome-pill:is(:hover, :focus-visible) {
  border-color: color-mix(in srgb, #c88d2c 56%, transparent);
  background: color-mix(in srgb, #e3a73b 15%, transparent);
  transform: translateY(-1px);
}
</style>
