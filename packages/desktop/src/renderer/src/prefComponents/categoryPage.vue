<template>
  <div
    class="pref-category"
    :class="`pref-${category}`"
  >
    <h4 v-if="category !== 'theme' && category !== 'sync'">
      {{ t(`preferences.categories.${category}`) }}
    </h4>
    <component
      :is="panelComponent('sync')"
      v-if="category === 'sync' && settingsActivated"
    />
    <component
      :is="panelComponent('license')"
      v-if="category === 'license' && settingsActivated"
    />
    <component
      :is="panelComponent('translation')"
      v-if="category === 'translation'"
    />
    <component
      :is="panelComponent('ai')"
      v-if="category === 'ai'"
    />
    <component
      :is="panelComponent('study')"
      v-if="category === 'study' && settingsActivated"
      standalone
    />
    <component
      :is="panelComponent('theme')"
      v-if="category === 'theme'"
    />
    <general-settings
      v-if="generalGroups[category]"
      :key="`general-${category}`"
      :groups="generalGroups[category]"
      embedded
    />
    <component
      :is="panelComponent('editor')"
      v-if="editorGroups[category]"
      :key="`editor-${category}`"
      :groups="editorGroups[category]"
      embedded
    >
      <template #before-hints>
        <component
          :is="panelComponent('spellchecker')"
          v-if="category === 'editor'"
          embedded
        />
      </template>
    </component>
    <component
      :is="panelComponent('images')"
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
    <compound v-if="category === 'general' && isWindows && settingsActivated">
      <template #head>
        <h6 class="title">
          {{ t('preferences.categories.integration') }}
        </h6>
      </template>
      <template #children>
        <component :is="panelComponent('integration')" />
      </template>
    </compound>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { generalGroups, editorGroups, type PreferenceCategoryId } from './categories'
import { isWindows } from '@/util'
import Compound from './common/compound/index.vue'
import GeneralSettings from './general/index.vue'
import Bool from './common/bool/index.vue'
import { usePreferencesStore } from '@/store/preferences'
import { panelComponent, settingsActivated } from './panels'

defineProps<{ category: PreferenceCategoryId }>()
const { t } = useI18n()
const preferenceStore = usePreferencesStore()
</script>
