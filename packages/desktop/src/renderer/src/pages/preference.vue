<template>
  <div
    class="pref-container"
    :lang="locale"
    :class="{ 'is-mac': isMac, 'is-narrow': narrow }"
    @dragover.prevent
    @drop.prevent
    @keydown.esc="closeSidebar"
  >
    <title-bar v-if="showCustomTitleBar" />
    <button
      v-if="narrow"
      ref="menu"
      type="button"
      class="plain-button preference-menu"
      aria-controls="preference-sidebar"
      :aria-expanded="sidebarOpen"
      :aria-label="t('preferences.title')"
      @click="openSidebar"
    >
      <expand />
    </button>
    <div
      v-if="sidebarOpen"
      class="sidebar-backdrop"
      @click="closeSidebar"
    />
    <side-bar
      v-show="!narrow || sidebarOpen"
      id="preference-sidebar"
      ref="sidebar"
      @navigate="closeSidebar"
    />
    <div
      class="pref-content"
      :class="{ frameless: titleBarStyle === 'custom' || isMac || narrow }"
      :inert="sidebarOpen"
    >
      <div
        v-if="isMac"
        class="title-bar"
      />
      <router-view
        v-if="settingsActivated || $route.name === 'general'"
        class="pref-setting"
      />
    </div>
    <stargazer-dialog />
    <donor-celebration-overlay
      v-if="licenseCelebration && licenseState.granted"
      :major="licenseState.majorVersion"
      :manual="licenseCelebration === 'replay'"
      @close="licenseCelebration = null"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import { Expand } from '@element-plus/icons-vue'
import { useI18n } from 'vue-i18n'
import { usePreferencesStore } from '@/store/preferences'
import { provideMotionPreferences } from '@/themeMotion/preferences'
import { storeToRefs } from 'pinia'
import TitleBar from '@/prefComponents/common/titlebar.vue'
import SideBar from '@/prefComponents/sideBar/index.vue'
import StargazerDialog from '@/components/stargazer/stargazerDialog.vue'
import { licenseCelebration, licenseState } from '@/services/license'
import { applySettingsTheme } from '@/util/settingsTheme'
import { settingsActivated } from '@/prefComponents/panels'
import { provideGlassColors } from '@/util/glass'
import { glassTheme } from 'common/theme'
import { useSettingLocation } from '@/prefComponents/settingLocation'
import { isMac } from '@/util'

useSettingLocation()
const DonorCelebrationOverlay = defineAsyncComponent(() => import('@/components/license/donorCelebrationOverlay.vue'))
const { t, locale } = useI18n()
const sidebar = useTemplateRef<InstanceType<typeof SideBar>>('sidebar')
const menu = useTemplateRef<HTMLButtonElement>('menu')
const breakpoint = window.matchMedia('(width <= 660px)')
const narrow = ref(breakpoint.matches)
const sidebarOpen = ref(false)

function updateWidth(): void {
  narrow.value = breakpoint.matches
  sidebarOpen.value = false
}

async function openSidebar(): Promise<void> {
  sidebarOpen.value = true
  await nextTick()
  sidebar.value?.focusSearch()
}

function closeSidebar(): void {
  if (!sidebarOpen.value) return
  sidebarOpen.value = false
  menu.value?.focus()
}

breakpoint.addEventListener('change', updateWidth)
onUnmounted(() => breakpoint.removeEventListener('change', updateWidth))

const preferencesStore = usePreferencesStore()
provideMotionPreferences(() => preferencesStore)
provideGlassColors(() => preferencesStore)

const { theme } = storeToRefs(preferencesStore)
const titleBarStyle = computed(() => window.marktext?.env?.titleBarStyle ?? preferencesStore.titleBarStyle)

const showCustomTitleBar = computed(() => !isMac && titleBarStyle.value === 'custom')

const glassBackground = computed(() => glassTheme(theme.value, preferencesStore)?.background)
watch([theme, () => preferencesStore.localThemes, glassBackground, settingsActivated], ([id, library, , active]) => {
  return applySettingsTheme(id, library, preferencesStore, active)
}, { immediate: true })
</script>

<style>
.pref-container {
  --prefSideBarWidth: clamp(180px, 24.5vw, 232px);
  --pref-surface: color-mix(in srgb, var(--floatBgColor) 94%, var(--editorBgColor));
  --pref-edge: color-mix(in srgb, var(--editorColor) 14%, transparent);
  --pref-accent: color-mix(in srgb, var(--themeColor) 65%, var(--editorColor));

  width: 100vw;
  height: 100vh;
  max-width: 100vw;
  max-height: 100vh;
  position: fixed;
  top: 0;
  left: 0;
  display: flex;
  background: var(--editorBgColor);

  &:lang(zh) { --prefSideBarWidth: clamp(172px, 21vw, 232px); }
  &.is-mac .pref-sidebar {
    padding-top: var(--titleBarHeight);
  }

  &.is-narrow {
    --prefSideBarWidth: 0px;
    & .pref-content { max-width: 100%; }
    & .pref-sidebar {
      position: absolute;
      left: 0;
      top: 0;
      z-index: 5;
      width: 226px;
      box-shadow: 6px 0 20px rgb(15 35 28 / 10%);
    }
    & .sidebar-backdrop {
      position: absolute;
      inset: 0;
      z-index: 4;
      background: rgb(20 44 34 / 30%);
    }
    & .preference-menu {
      position: absolute;
      z-index: 3;
      top: 0;
      left: 8px;
      width: 34px;
      height: var(--titleBarHeight);
      color: var(--editorColor);
      -webkit-app-region: no-drag;
      & svg { width: 18px; height: 18px; }
    }
    &.is-mac .preference-menu { left: 88px; }
  }

  & h1,
  & h2,
  & h3,
  & h4,
  & h5,
  & h6 {
    color: var(--editorColor);
    font-weight: 500;
    line-height: 1.4;
  }

  & h4 {
    margin: 0;
    font-size: 18px;
  }

  & :is(.pref-study, .pref-license) > h4 {
    margin-block-end: 16px;
  }

  & h5 {
    font-size: 15px;
  }

  & h6 {
    font-size: 15px;
  }

  & .notes {
    display: block;
    margin: 8px 0 0;
    font-style: italic;
    font-size: 12px;
    color: var(--editorColor80);
    /* A Windows path is one unbreakable token, so without this it widens `.pref-content`. */
    overflow-wrap: anywhere;
  }

  & .pref-content {
    position: relative;
    flex: 1;
    display: flex;
    flex-direction: column;
    max-width: calc(100vw - var(--prefSideBarWidth));
    & .title-bar {
      width: 100%;
      height: var(--titleBarHeight);
      position: fixed;
      top: 0;
      right: 0;
      -webkit-app-region: drag;
    }
    & .pref-setting {
      container-type: inline-size;
      padding: 50px 40px;
      flex: 1;
      min-height: 0;
      overflow: auto;
    }
    & span,
    & div,
    & h1,
    & h2,
    & h3,
    & h4,
    & h5,
    & h6 {
      user-select: none;
    }
  }
  & .pref-content.frameless .pref-setting {
    /* Move the scrollbar below the titlebar */
    margin-top: var(--titleBarHeight);
    padding-top: 0;
    height: calc(100vh - var(--titleBarHeight));
  }
  & .pref-content .pref-setting.pref-translation {
    --translation-width: 880px;
    padding: 21px clamp(16px, 3.85vw, 48px) 20px;
    scrollbar-width: thin;
    scrollbar-color: var(--editorColor30) transparent;
    background: color-mix(in srgb, var(--editorBgColor) 62%, var(--pref-surface));
    & > h4 {
      font-size: 25px;
      font-weight: 600;
      line-height: 34px;
      max-width: var(--translation-width);
      margin: 0 auto 16px;
      letter-spacing: .6px;
    }
  }
  & .pref-content.frameless .pref-setting.pref-translation {
    padding-block: 0 14px;
    & > h4 { margin-bottom: 10px; }
  }
  @media (width < 820px) {
    & .pref-content .pref-setting.pref-translation { padding-inline: 17px; }
  }
}
</style>

<style>
.is-search-target {
  animation: preference-location 1.8s ease-out;
  outline-offset: 5px;
}
@keyframes preference-location {
  from { outline: 2px solid var(--themeColor); }
  to { outline: 2px solid transparent; }
}
@media (prefers-reduced-motion: reduce) {
  .is-search-target { animation-duration: 0.1s; }
}
</style>
