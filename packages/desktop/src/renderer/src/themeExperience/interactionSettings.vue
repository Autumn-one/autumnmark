<template>
  <div class="effects-row">
    <Pointer
      class="effects-icon"
      aria-hidden="true"
    />
    <div class="effects-label">
      <strong id="interaction-title">{{ t('experience.interaction') }}</strong>
      <p>{{ t(enabled ? 'experience.interactionHint' : 'experience.inactiveHint') }}</p>
    </div>
    <div
      id="setting-themeEffect-strength"
      class="levels"
      role="radiogroup"
      aria-labelledby="strength-title"
    >
      <span id="strength-title">{{ t('experience.strength') }}</span>
      <label
        v-for="level in levels"
        :key="level"
        v-tooltip="t('experience.' + level + 'Hint')"
      >
        <input
          type="radio"
          name="interaction-strength"
          :value="level"
          :checked="strength === level"
          @change="setStrength(level)"
        >
        {{ t('experience.' + level) }}
      </label>
    </div>
    <button
      class="effects-toggle"
      type="button"
      role="switch"
      aria-labelledby="interaction-title"
      :aria-checked="enabled"
      @click="toggle"
    >
      <span />
    </button>
  </div>
  <div
    id="interaction-settings"
    class="effects-drawer"
  >
    <div class="effects-options triggers">
      <label
        v-for="key in interactions"
        :id="`setting-themeEffect-${key}`"
        :key="key"
        :class="{ selection: key === 'selection' }"
      >
        <input
          type="checkbox"
          :aria-label="t('experience.' + key)"
          :checked="options[key]"
          @change="emit('change', { [key]: !options[key] })"
        >
        <span>
          {{ t('experience.' + key) }}
          <small>{{ key === 'scene' ? hint : t('experience.' + key + 'Hint') }}</small>
        </span>
      </label>
    </div>
    <details
      class="pointer-gestures"
      open
    >
      <summary>
        {{ t('experience.gestures') }}
        <span>{{ t('experience.enabledCount', { count }) }}</span>
        <ArrowDown aria-hidden="true" />
      </summary>
      <div class="effects-row gesture-hint">
        <p>{{ t('experience.gestureHint') }}</p>
        <button
          type="button"
          class="effects-link"
          @click="toggleGestures"
        >
          {{ t(count ? 'experience.disableAll' : 'experience.enableAll') }}
        </button>
      </div>
      <div class="effects-options">
        <label
          v-for="key in gestures"
          :id="`setting-themeEffect-${key}`"
          :key="key"
        >
          <input
            type="checkbox"
            :checked="options[key]"
            @change="emit('change', { [key]: !options[key] })"
          >
          {{ t('experience.' + key) }}
        </label>
      </div>
    </details>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { ArrowDown, Pointer } from '@element-plus/icons-vue'
import { useI18n } from 'vue-i18n'
import { gestureKeys, type ExperienceOptions } from '@shared/themeExperience'
import { pluginLabels } from '@shared/themePlugin'
import { useSession } from './controller'

const emit = defineEmits<{ change: [value: Partial<ExperienceOptions>] }>()
const { t, locale } = useI18n()
const { options, scene } = useSession()
const levels = ['gentle', 'full'] as const
const interactions = ['click', 'hover', 'selection', 'scene', 'writing'] as const
const gestures = gestureKeys.filter(key => key !== 'selection')
const enabled = computed(() => options.value.level !== 'off')
const strength = computed(() => {
  const { level, lastLevel } = options.value
  return level === 'off' ? lastLevel ?? 'gentle' : level
})
const hint = computed(() => pluginLabels(scene.value, locale.value)?.hint ?? t('experience.hint'))
const count = computed(() => gestures.filter(key => options.value[key]).length)

function toggle() {
  if (enabled.value) emit('change', { level: 'off', lastLevel: strength.value })
  else emit('change', { level: strength.value })
}

function setStrength(level: typeof levels[number]) {
  emit('change', enabled.value ? { level } : { lastLevel: level })
}

function toggleGestures() {
  const changes: Partial<ExperienceOptions> = {}
  for (const key of gestures) changes[key] = count.value === 0
  emit('change', changes)
}
</script>

<style scoped>
.levels, .levels label { display: flex; align-items: center; gap: 6px; }
.levels { gap: 12px; flex-wrap: wrap; }
.levels span { color: var(--editorColor80); font-size: 12px; }
.triggers { border-bottom: 1px solid var(--editorColor10); }
.triggers label.selection { grid-column: 1 / -1; }
.gesture-hint p { flex: 1 1 165px; }
.pointer-gestures .effects-options { grid-template-columns: repeat(auto-fit, minmax(min(120px,100%),1fr)); }
@container (max-width: 540px) {
  .levels { order: 1; flex-basis: 100%; margin-inline-start: var(--effects-indent); }
}
@container (max-width: 380px) {
  .levels { grid-column: 1 / -1; }
}
</style>
