<template>
  <div
    class="pref-category"
    :class="`pref-${category}`"
  >
    <h4 v-if="category !== 'theme'">
      {{ t(`preferences.categories.${category}`) }}
    </h4>
    <translation-settings v-if="category === 'translation'" />
    <ai-models v-if="category === 'ai'" />
    <theme-settings v-if="category === 'theme'" />
    <general-settings
      v-if="generalGroups[category]"
      :key="`general-${category}`"
      :groups="generalGroups[category]"
      embedded
    />
    <editor-settings
      v-if="editorGroups[category]"
      :key="`editor-${category}`"
      :groups="editorGroups[category]"
      embedded
    >
      <template #before-hints>
        <spellchecker-settings
          v-if="category === 'editor'"
          embedded
        />
      </template>
    </editor-settings>
    <image-settings
      v-if="category === 'images'"
      embedded
    />
    <compound v-if="category === 'images'">
      <template #head>
        <h6 class="title">
          {{ t('preferences.categories.video') }}
        </h6>
      </template>
      <template #children>
        <Bool
          id="setting-embedVideos"
          :description="t('video.embed')"
          :notes="t('video.note')"
          :bool="preferenceStore.embedVideos"
          :on-change="value => preferenceStore.SET_SINGLE_PREFERENCE({ type: 'embedVideos', value })"
        />
      </template>
    </compound>
    <compound v-if="category === 'general' && isWindows">
      <template #head>
        <h6 class="title">
          {{ t('preferences.categories.integration') }}
        </h6>
      </template>
      <template #children>
        <integration-settings />
      </template>
    </compound>
  </div>
</template>

<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { generalGroups, editorGroups, type PreferenceCategoryId } from './categories'
import { isWindows } from '@/util'
import Compound from './common/compound/index.vue'
import GeneralSettings from './general/index.vue'
import Bool from './common/bool/index.vue'
import { usePreferencesStore } from '@/store/preferences'

const EditorSettings = defineAsyncComponent(() => import('./editor/index.vue'))
const IntegrationSettings = defineAsyncComponent(() => import('./integration/index.vue'))
const TranslationSettings = defineAsyncComponent(() => import('./translation/index.vue'))
const AiModels = defineAsyncComponent(() => import('./ai/index.vue'))
const ThemeSettings = defineAsyncComponent(() => import('./theme/index.vue'))
const SpellcheckerSettings = defineAsyncComponent(() => import('./spellchecker/index.vue'))
const ImageSettings = defineAsyncComponent(() => import('./image/index.vue'))

defineProps<{ category: PreferenceCategoryId }>()
const { t } = useI18n()
const preferenceStore = usePreferencesStore()
</script>
