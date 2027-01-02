<template>
  <div class="translation-settings">
    <section class="translation-panel">
      <div
        id="setting-translationEnabled"
        class="translation-hero"
      >
        <img
          :src="illustration"
          alt=""
          draggable="false"
          width="145"
          height="99"
        >
        <div class="hero-copy">
          <label for="translation-enabled">{{ t('translation.enabled') }}</label>
          <translation-shortcut />
        </div>
        <el-switch
          id="translation-enabled"
          v-model="enabled"
          :aria-label="t('translation.enabled')"
        />
      </div>
      <div
        id="setting-translationButton"
        class="translation-row button-row"
      >
        <label for="translation-button">{{ t('translation.button') }}</label>
        <el-switch
          id="translation-button"
          v-model="showButton"
          :disabled="!enabled"
          :aria-label="t('translation.button')"
        />
      </div>
      <div
        id="setting-translationLanguage"
        class="translation-row select-row"
      >
        <div>
          <label for="translation-language">{{ t('translation.target') }}</label>
          <p id="translation-language-note">
            {{ languageNote }}
          </p>
        </div>
        <el-select
          id="translation-language"
          v-model="language"
          :show-arrow="false"
          popper-class="pref-dropdown"
          :aria-label="t('translation.target')"
          aria-describedby="translation-language-note"
        >
          <template #prefix>
            <globe />
          </template>
          <el-option
            value="auto"
            :label="t('translation.autoTarget')"
          />
          <el-option
            v-for="(name, code) in translationLanguages"
            :key="code"
            :value="code"
            :label="name"
          />
        </el-select>
      </div>
    </section>

    <section
      id="setting-translationService"
      class="translation-panel service-panel"
    >
      <header>
        <h5 id="translation-service-label">
          {{ t('translation.service') }}
        </h5>
        <router-link
          v-if="service === 'ai'"
          v-tooltip="t('translation.settings') + ' · Ollama / OpenAI'"
          to="/preference/ai"
        >
          {{ t('translation.manageModels') }}
          <arrow-up-right />
        </router-link>
      </header>
      <div
        class="service-options"
        role="radiogroup"
        aria-labelledby="translation-service-label"
      >
        <label
          v-for="option in serviceOptions"
          :key="option.value"
          class="service-option"
        >
          <input
            v-model="service"
            type="radio"
            name="translation-service"
            :value="option.value"
          >
          <component :is="option.icon" />
          <span>{{ option.label }}</span>
          <checkmark
            v-if="service === option.value"
            class="check"
          />
        </label>
      </div>
      <template v-if="service === 'ai'">
        <div
          id="setting-translationModel"
          class="translation-row select-row model-row"
        >
          <label for="translation-model">{{ t('translation.modelLabel') }}</label>
          <el-select
            id="translation-model"
            v-model="model"
            :show-arrow="false"
            :empty-values="[null, undefined]"
            popper-class="pref-dropdown"
            :aria-label="t('translation.modelLabel')"
          >
            <template #prefix>
              <chip />
            </template>
            <el-option
              value=""
              :label="t('translation.first')"
            />
            <el-option
              v-for="profile in models"
              :key="profile.id"
              :value="profile.id"
              :label="profile.displayName || profile.model"
            />
          </el-select>
        </div>
        <div id="setting-translationPrompt">
          <div class="prompt-label">
            <label for="translation-prompt">{{ t('translation.prompt') }}</label>
            <small>{{ t('translation.optional') }}</small>
            <output
              for="translation-prompt"
              aria-live="off"
            >{{ prompt.length }} / {{ promptLimit }}</output>
          </div>
          <textarea
            id="translation-prompt"
            v-model="prompt"
            :maxlength="promptLimit"
            :placeholder="t('translation.promptExample')"
            rows="3"
          />
        </div>
      </template>
      <p
        v-else
        class="service-notice"
        role="status"
      >
        <info-filled aria-hidden="true" />
        {{ t(service === 'memory' ? 'translation.privacy' : 'translation.download') }}
      </p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { InfoFilled } from '@element-plus/icons-vue'
import type { AiModelProfile } from '@shared/aiModel'
import { promptLimit, translationLanguages } from '@shared/selectionTranslation'
import { usePreferencesStore } from '@/store/preferences'
import { ArrowUpRight, Checkmark, Chip, Globe, Layers, Monitor, Sparkles } from '../icons'
import TranslationShortcut from './translationShortcut.vue'
import illustration from './selection.svg?url'

const { t, locale } = useI18n()
const prefs = usePreferencesStore()
const models = shallowRef<AiModelProfile[]>([])
const serviceOptions = computed(() => [
  { value: 'ai', label: t('translation.model'), icon: Sparkles },
  { value: 'memory', label: 'MyMemory', icon: Layers },
  { value: 'system', label: t('translation.system'), icon: Monitor }
])

function setting<K extends 'translationEnabled' | 'translationButton' | 'translationLanguage' | 'translationService' | 'translationPrompt'>(type: K) {
  return computed({
    get: () => prefs[type],
    set: (value: typeof prefs[K]) => prefs.SET_SINGLE_PREFERENCE({ type, value })
  })
}

const enabled = setting('translationEnabled')
const showButton = setting('translationButton')
const language = setting('translationLanguage')
const languageNote = computed(() => {
  const target = language.value
  if (target === 'auto') return t('translation.smart')
  const code = target === 'zh-CN' ? 'zh-Hans' : target === 'zh-TW' ? 'zh-Hant' : target
  const names = new Intl.DisplayNames(locale.value, { type: 'language' })
  return t('translation.fixedTarget', { language: names.of(code) ?? translationLanguages[target] })
})
const service = setting('translationService')
const prompt = setting('translationPrompt')
const model = computed({
  get: () => models.value.some(profile => profile.id === prefs.translationModel) ? prefs.translationModel : '',
  set: (value: string) => prefs.SET_SINGLE_PREFERENCE({ type: 'translationModel', value })
})

const ipc = window.electron.ipcRenderer
const unsubscribe = ipc.on('mt::ai::changed', (_event, list) => { models.value = list })
onUnmounted(unsubscribe)
onMounted(async() => {
  models.value = await ipc.invoke('mt::ai::list').catch(() => [])
})
</script>

<style scoped>
.translation-settings {
  --panel-inset: clamp(15px, 3.5cqi, 23px);
  --panel-rule: color-mix(in srgb, var(--editorColor) 10%, transparent);
  --control-border: color-mix(in srgb, var(--editorColor) 18%, transparent);
  --control-bg: var(--pref-surface);
  --hint: color-mix(in srgb, var(--editorColor) 76%, var(--pref-surface));
  display: grid;
  gap: 16px;
  max-width: var(--translation-width);
  margin-inline: auto;
  font-size: 14.5px;
  line-height: 23px;
  color: var(--editorColor);
  overflow-wrap: anywhere;
}
.translation-panel {
  min-width: 0;
  border: 1px solid var(--pref-edge);
  border-radius: 15px;
  background: var(--pref-surface);
  box-shadow: 0 2px 5px rgb(25 45 31 / 4%);
}
.translation-hero,
.translation-row,
.service-panel header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}
.translation-hero {
  min-height: 96px;
  padding: 0 var(--panel-inset) 0 15px;
  gap: clamp(12px, 2.6cqi, 18px);
  background: linear-gradient(115deg, var(--themeColor10), color-mix(in srgb, var(--themeColor) 5%, transparent));
  border-radius: 14px 14px 0 0;
  border-bottom: 1px solid var(--pref-edge);
}
.translation-hero img {
  flex: none;
  width: clamp(100px, 20.5cqi, 145px);
  height: auto;
  pointer-events: none;
}
.hero-copy {
  flex: 1;
  min-width: 0;
  padding-block: 13px;
}
.hero-copy label,
.service-panel h5 {
  display: block;
  font-size: 17px;
  font-weight: 600;
  line-height: 25px;
  margin: 0;
}
.translation-row {
  padding: 11px 0;
  margin: 0 var(--panel-inset);
}
.button-row {
  min-height: 53px;
  box-sizing: border-box;
  border-bottom: 1px solid var(--panel-rule);
  &:has(.is-disabled) label { color: var(--hint); }
}
.translation-hero label, .button-row label { cursor: pointer; }
.translation-settings :deep(.el-switch) {
  flex: none;
  height: 24px;
}
.translation-settings :deep(.el-switch__core) {
  height: 23px;
  min-width: 39px;
  border: 0;
  border-radius: 14px;
  background: color-mix(in srgb, var(--editorColor) 32%, var(--pref-surface));
}
.translation-settings :deep(.el-switch__action) {
  left: 3px;
  width: 17px;
  height: 17px;
  background: white;
  box-shadow: 0 1px 3px rgb(12 35 22 / 18%);
}
.translation-settings :deep(.el-switch.is-checked .el-switch__core) { background: var(--themeColor); }
.translation-settings :deep(.el-switch.is-checked .el-switch__action) { left: calc(100% - 20px); }
.translation-settings :deep(.el-switch:has(:focus-visible) .el-switch__core) {
  outline: 2px solid var(--pref-accent);
  outline-offset: 2px;
}
.select-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) min(42%, 253px);
  min-height: 70px;
  padding-block: 7px;
  box-sizing: border-box;
}
.select-row p {
  margin: 3px 0 0;
  font-size: 12.5px;
  line-height: 18px;
  color: var(--hint);
}
.select-row :deep(.el-select) {
  --el-fill-color-blank: var(--control-bg);
  --el-border-color: var(--control-border);
  --el-border-color-hover: var(--themeColor);
  --el-text-color-regular: var(--editorColor);
  --el-text-color-placeholder: var(--hint);
  --el-color-primary: var(--themeColor);
  min-width: 0;
}
.select-row :deep(.el-select__wrapper) {
  min-height: 37px;
  border-radius: 8px;
  font-size: 13.5px;
}
.select-row :deep(.el-select__prefix) { font-size: 16px; color: var(--hint); }
.service-panel { padding: 16px var(--panel-inset) 18px; }
.service-panel header { min-height: 26px; }
.service-panel a {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: var(--pref-accent);
  text-decoration: none;
  &:hover, &:focus-visible { text-decoration: underline; text-underline-offset: 3px; }
  & svg { width: 15px; height: 15px; flex: none; }
}
.service-options {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(7px, 1.8cqi, 12px);
  margin-top: 12px;
}
.service-option {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  box-sizing: border-box;
  position: relative;
  padding: 7px 22px;
  border: 1px solid var(--control-border);
  border-radius: 9px;
  font-size: 14px;
  line-height: 20px;
  cursor: pointer;
  & input {
    position: absolute;
    inset: 0;
    margin: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: pointer;
  }
  & svg { flex: none; font-size: 18px; color: var(--hint); }
  & span { min-width: 0; }
  &:hover, &:has(:checked) { border-color: var(--themeColor); }
  &:has(:focus-visible) { outline: 2px solid var(--pref-accent); outline-offset: 2px; }
  &:has(:checked) {
    color: var(--pref-accent);
    background: color-mix(in srgb, var(--themeColor) 7%, transparent);
    box-shadow: inset 0 0 0 .4px var(--themeColor);
    font-weight: 600;
    & svg:first-of-type { color: inherit; }
  }
  & .check {
    position: absolute;
    right: 10px;
    width: 15px;
    height: 15px;
    border-radius: 50%;
    background: var(--pref-accent);
    stroke-width: 2.8;
    color: var(--pref-surface);
    pointer-events: none;
  }
}
.model-row {
  margin: 0;
  padding: 16px 0;
  border-bottom: 1px solid var(--panel-rule);
}
.prompt-label {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 7px;
  margin: 13px 0 8px;
  & small, & output { color: var(--hint); font-size: 12px; line-height: 18px; }
  & output { margin-left: auto; font-variant-numeric: tabular-nums; }
}
.translation-settings textarea {
  display: block;
  width: 100%;
  box-sizing: border-box;
  resize: vertical;
  min-height: 83px;
  padding: 9px 13px 6px;
  font: inherit;
  font-size: 13.5px;
  line-height: 22px;
  color: var(--editorColor);
  background: var(--control-bg);
  border: 1px solid var(--control-border);
  border-radius: 9px;
  box-shadow: inset 0 1px 2px rgb(25 45 31 / 4%);
  &::placeholder { color: var(--hint); }
  &:hover, &:focus { border-color: var(--themeColor); }
  &:focus { box-shadow: 0 0 0 3px var(--themeColor10); }
}
.service-notice {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  margin: 16px 0 0;
  font-size: 13.5px;
  & svg { flex: none; width: 17px; height: 17px; color: var(--pref-accent); margin-top: 3px; }
}
@container (width < 560px) {
  .service-option {
    padding-inline: 6px;
    font-size: 13px;
    gap: 5px;
    & .check { top: 4px; right: 4px; width: 12px; height: 12px; }
  }
  .select-row { grid-template-columns: minmax(0, 1fr) minmax(182px, 43%); }
}
@container (width < 445px) {
  .translation-hero { padding-inline: var(--panel-inset); }
  .translation-hero img { display: none; }
  .select-row { grid-template-columns: minmax(0, 1fr); gap: 8px; }
  .service-option { flex-direction: column; font-size: 12px; padding-inline: 2px; }
}
</style>
