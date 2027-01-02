<template>
  <section
    class="theme-sample"
    :inert="!presented"
    :aria-hidden="!presented"
    :aria-label="sample.filename"
  >
    <header>
      <button
        v-if="original"
        v-tooltip="original"
        type="button"
        class="original"
        @click="emit('close')"
      >
        <Document aria-hidden="true" />
        <span>{{ original }}</span>
      </button>
      <div class="sample-tab">
        <Reading aria-hidden="true" />
        <span>{{ sample.filename }}</span>
        <small>{{ t('themePicker.readOnly') }}</small>
        <button
          v-tooltip
          type="button"
          :aria-label="gallery ? t('dialog.close') : t('themePicker.closeSample')"
          @click="emit('dismiss')"
        >
          <Close aria-hidden="true" />
        </button>
      </div>
    </header>
    <preview-frame
      v-model:presented="presented"
      class="sample-frame"
      :active="active"
      :theme="theme"
      :title="sample.filename"
      :markdown="sample.markdown"
      :gallery="!!gallery"
      filename=""
      sidebar=""
      :source="false"
      picker
      @dismiss="emit('dismiss')"
    />
    <footer>
      <Lock aria-hidden="true" />
      {{ t('themePicker.readOnly') }}
      <span>{{ themeName }}</span>
      <sound-controls />
    </footer>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Close, Document, Lock, Reading } from '@element-plus/icons-vue'
import type { LocalTheme } from '@shared/localTheme'
import SoundControls from '@/themeExperience/soundControls.vue'
import PreviewFrame from '@/prefComponents/theme/previewFrame.vue'
import { featuredSample } from '@/prefComponents/theme/featuredSamples'
import en from './sample.en.md?raw'
import zh from './sample.zh.md?raw'

const props = defineProps<{
  active: boolean
  theme: string | LocalTheme
  themeName?: string
  original?: string
  gallery?: string[]
}>()
const emit = defineEmits<{ close: []; dismiss: [] }>()
const presented = ref(false)
const { locale, t } = useI18n()
const sample = computed(() => {
  if (props.gallery) {
    return { filename: t('themePicker.allHeadings'), markdown: props.gallery.map(title => '# ' + title).join('\n\n') }
  }
  return featuredSample(props.theme, locale.value) ?? (locale.value.startsWith('zh')
    ? { filename: '秋岭观星志.md', markdown: zh }
    : { filename: 'Autumn Ridge Almanac.md', markdown: en })
})
</script>

<style scoped>
.theme-sample {
  position: absolute;
  inset: 0;
  z-index: 20;
  display: flex;
  flex-direction: column;
  color: var(--editorColor);
  background: var(--editorBgColor);
  font-size: 12px;
}
.theme-sample[aria-hidden="true"] { visibility: hidden; pointer-events: none; }
header, footer, button, .sample-tab { display: flex; align-items: center; gap: 6px; }
header {
  gap: 0;
  height: var(--file-tab-height, 36px);
  background: color-mix(in srgb, var(--editorBgColor) 96%, var(--editorColor));
  border-bottom: 1px solid var(--editorColor10);
}
svg { width: 15px; height: 15px; flex: none; }
button {
  cursor: pointer;
  background: transparent;
  color: inherit;
  font: inherit;
  border: none;
}
button:hover { background: var(--themeColor10); }
.original, .sample-tab {
  height: 100%;
  min-width: 0;
  padding-inline: 12px;
  border-right: 1px solid var(--editorColor10);
}
.original { max-width: 38%; color: var(--editorColor80); }
.sample-tab {
  background: var(--editorBgColor);
  box-shadow: inset 0 2px var(--themeColor);
  padding-right: 6px;
}
span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
small {
  background: var(--themeColor10);
  color: var(--themeColor);
  white-space: nowrap;
  padding: 1px 5px;
  border-radius: 4px;
  font-size: 11px;
}
.sample-tab button { padding: 4px; border-radius: 4px; }
.theme-sample .sample-frame { flex: 1; height: 0; min-height: 0; width: 100%; }
footer { padding: 6px 14px; border-top: 1px solid var(--editorColor10); }
footer span { margin-inline-start: auto; }
</style>
