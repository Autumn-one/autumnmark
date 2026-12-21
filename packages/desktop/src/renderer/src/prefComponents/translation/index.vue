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
    <CurSelect
      id="setting-translationLanguage"
      :description="t('translation.target')"
      :value="language"
      :options="languageOptions"
      :on-change="value => language = String(value)"
    />
    <CurSelect
      id="setting-translationService"
      :description="t('translation.service')"
      :value="service"
      :options="serviceOptions"
      :on-change="value => service = String(value)"
    />
    <p v-if="service !== 'ai'">
      {{ t(service === 'memory' ? 'translation.privacy' : 'translation.download') }}
    </p>
    <template v-if="service === 'ai'">
      <CurSelect
        id="setting-translationModel"
        :description="t('translation.model')"
        :value="model || false"
        :options="modelOptions"
        :on-change="value => model = value === false ? '' : String(value)"
      />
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
import CurSelect from '../common/select/index.vue'
import Bool from '../common/bool/index.vue'

const { t } = useI18n()
const prefs = usePreferencesStore()
const keys = useKeybindingsStore()
const models = shallowRef<AiModelProfile[]>([])
const shortcut = computed(() => acceleratorToLabel(keys.commands.find(item => item.id === 'edit.translate-selection')?.accelerator ?? '', isMac))

const languageOptions = computed(() => [
  { value: 'auto', label: t('translation.smart') },
  ...Object.entries(translationLanguages).map(([value, label]) => ({ value, label }))
])
const serviceOptions = computed(() => [
  { value: 'ai', label: t('translation.model') },
  { value: 'memory', label: 'MyMemory' },
  { value: 'system', label: t('translation.system') }
])
const modelOptions = computed(() => [
  { value: false, label: t('translation.first') },
  ...models.value.map(item => ({ value: item.id, label: item.displayName || item.model }))
])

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
textarea {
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
