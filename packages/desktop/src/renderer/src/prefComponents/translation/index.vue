<template>
  <section>
    <Bool
      id="setting-translationEnabled"
      :description="t('translation.enabled')"
      :bool="prefs.translationEnabled"
      :on-change="value => prefs.SET_SINGLE_PREFERENCE({ type: 'translationEnabled', value })"
    />
    <Bool
      id="setting-translationButton"
      :description="t('translation.button')"
      :bool="prefs.translationButton"
      :on-change="value => prefs.SET_SINGLE_PREFERENCE({ type: 'translationButton', value })"
    />
    <label id="setting-translationLanguage">
      {{ t('translation.target') }}
      <select v-model="language">
        <option value="auto">{{ t('translation.smart') }}</option>
        <option
          v-for="(name, key) in translationLanguages"
          :key="key"
          :value="key"
        >{{ name }}</option>
      </select>
    </label>
    <label id="setting-translationService">
      {{ t('translation.service') }}
      <select v-model="service">
        <option value="ai">{{ t('translation.model') }}</option>
        <option value="memory">MyMemory</option>
        <option value="system">{{ t('translation.system') }}</option>
      </select>
    </label>
    <p v-if="service !== 'ai'">
      {{ t(service === 'memory' ? 'translation.privacy' : 'translation.download') }}
    </p>
    <template v-if="service === 'ai'">
      <label id="setting-translationModel">
        {{ t('translation.model') }}
        <select v-model="model">
          <option value="">{{ t('translation.first') }}</option>
          <option
            v-for="item in models"
            :key="item.id"
            :value="item.id"
          >{{ item.displayName || item.model }}</option>
        </select>
      </label>
      <router-link to="/preference/ai">{{ t('translation.settings') }} · Ollama / OpenAI</router-link>
      <label id="setting-translationPrompt">
        {{ t('translation.prompt') }}
        <textarea
          v-model="prompt"
          :maxlength="promptLimit"
          rows="3"
        />
      </label>
    </template>
    <router-link to="/preference/keybindings">{{ t('preferences.categories.keybindings') }} · {{ t('translation.title') }} {{ shortcut }}</router-link>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { AiModelProfile } from '@shared/aiModel'
import { promptLimit, translationLanguages } from '@shared/selectionTranslation'
import { usePreferencesStore } from '@/store/preferences'
import { useKeybindingsStore } from '@/store/keybindings'
import { isMac } from '@/util'
import { acceleratorToLabel } from '@/util/accelerator'
import Bool from '../common/bool/index.vue'

const { t } = useI18n()
const prefs = usePreferencesStore()
const keys = useKeybindingsStore()
const models = shallowRef<AiModelProfile[]>([])
const shortcut = computed(() => acceleratorToLabel(keys.commands.find(item => item.id === 'edit.translate-selection')?.accelerator ?? '', isMac))

function setting(type: 'translationLanguage' | 'translationService' | 'translationModel' | 'translationPrompt') {
  return computed({
    get: () => prefs[type],
    set: (value: string) => prefs.SET_SINGLE_PREFERENCE({ type, value })
  })
}

const language = setting('translationLanguage')
const service = setting('translationService')
const model = setting('translationModel')
const prompt = setting('translationPrompt')
onMounted(async() => {
  void keys.ensureLoaded()
  models.value = await window.electron.ipcRenderer.invoke('mt::ai::list').catch(() => [])
})
</script>

<style scoped>
label { display: flex; justify-content: space-between; align-items: center; margin: 18px 0; gap: 16px; }
select, textarea {
  font: inherit;
  color: inherit;
  background: var(--editorBgColor);
  border: 1px solid var(--editorColor20);
  padding: 7px 10px;
  border-radius: 6px;
  width: 56%;
  box-sizing: border-box;
}
textarea { resize: vertical; }
a { color: var(--themeColor); }
p { line-height: 1.6; }
</style>
