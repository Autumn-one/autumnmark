<template>
  <section aria-labelledby="all-themes-title">
    <h6
      id="all-themes-title"
      class="effects-heading"
    >
      {{ t('experience.allThemes') }}
    </h6>
    <div
      id="setting-themeMotion"
      class="effects-card"
    >
      <div class="effects-row">
        <Document
          class="effects-icon"
          aria-hidden="true"
        />
        <div class="effects-label">
          <strong id="motion-title">{{ preferenceLabel('themeMotion') }}</strong>
          <p id="motion-hint">
            {{ t('preferences.theme.' + hints[store.themeMotion]) }}
          </p>
        </div>
        <div
          class="motion-modes"
          role="group"
          aria-labelledby="motion-title"
          aria-describedby="motion-hint"
        >
          <button
            v-for="(label, level) in levels"
            :key="level"
            type="button"
            :aria-pressed="store.themeMotion === level"
            :disabled="changing"
            @click="emit('change', { themeMotion: level })"
          >
            {{ t('preferences.theme.' + label) }}
          </button>
        </div>
      </div>
      <details
        class="motion-rules"
        open
      >
        <summary>
          {{ t('experience.rules') }}
          <span>{{ count ? t('experience.enabledCount', { count }) : t('experience.none') }}</span>
          <ArrowDown aria-hidden="true" />
        </summary>
        <div class="effects-options">
          <label
            v-for="key in rules"
            :id="`setting-${key}`"
            :key="key"
          >
            <input
              type="checkbox"
              :checked="store[key]"
              :disabled="changing"
              @change="emit('change', { [key]: !store[key] })"
            >
            <span>
              {{ preferenceLabel(key) }}
              <small v-if="key === 'themeMotionPauseTyping'">{{ t('experience.resume') }}</small>
              <small v-if="key === 'themeMotionPauseBackground'">{{ t('experience.backgroundHint') }}</small>
            </span>
          </label>
        </div>
      </details>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ArrowDown, Document } from '@element-plus/icons-vue'
import { usePreferencesStore } from '@/store/preferences'
import type { UserPreferencesPatch } from '@shared/types/preferences'
import { preferenceLabel } from '../registry'

defineProps<{ changing: boolean }>()
const emit = defineEmits<{ change: [patch: UserPreferencesPatch] }>()
const { t } = useI18n()
const store = usePreferencesStore()
const levels = { off: 'motionOff', gentle: 'motionGentle', full: 'motionFull' } as const
const hints = { off: 'stillHint', gentle: 'headingHint', full: 'motionHint' } as const
const rules = ['themeMotionPauseTyping', 'themeMotionPauseBackground', 'themeMotionDisableLargeFiles', 'themeMotionReduce'] as const
const count = computed(() => rules.filter(key => store[key]).length)
</script>

<style scoped>
.motion-modes {
  display: flex;
  padding: 3px;
  background: var(--editorColor04);
  border-radius: 9px;
  gap: 2px;
  max-width: 100%;
}
.motion-modes button {
  flex: auto;
  border: none;
  border-radius: 6px;
  font: inherit;
  font-size: 13px;
  color: inherit;
  padding: 6px 12px;
  background: transparent;
  cursor: pointer;
}
.motion-modes button:hover { background: var(--themeColor10); }
.motion-modes button[aria-pressed=true] {
  font-weight: 600;
  color: var(--buttonPrimaryFontColor);
  background: var(--buttonPrimaryBgColor);
}
.motion-rules { border-top: 1px solid var(--editorColor10); padding-inline-start: var(--effects-indent); }
@container (max-width: 520px) {
  .motion-modes { width: 100%; }
  .motion-rules { padding-inline-start: 0; }
}
</style>
