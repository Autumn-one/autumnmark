<template>
  <button
    type="button"
    class="plain-button stargazer-entry"
    :class="[`is-${variant}`, { 'is-lit': stargazer.isVerified }]"
    @click="stargazer.openDialog()"
  >
    <span
      class="entry-emblem"
      aria-hidden="true"
    >
      <stargazer-emblem
        :size="variant === 'sidebar' ? 18 : 22"
        :lit="stargazer.isVerified"
      />
    </span>
    <span class="entry-copy">
      <strong class="entry-title">{{ titleText }}</strong>
      <span class="entry-subtitle">{{ subtitleText }}</span>
    </span>
    <span
      v-if="variant !== 'sidebar'"
      class="entry-cta"
    >
      {{ ctaText }}
    </span>
  </button>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useStargazerStore } from '@/store/stargazer'
import StargazerEmblem from './stargazerEmblem.vue'

withDefaults(defineProps<{
  variant?: 'about' | 'announcement' | 'sidebar'
}>(), {
  variant: 'about'
})

const { t } = useI18n()
const stargazer = useStargazerStore()

onMounted(() => {
  stargazer.ensureInitialized()
})

const titleText = computed(() => {
  const verified = stargazer.snapshot.verified
  if (verified) return `@${verified.login}`
  return t('stargazer.entry.titleUnlit')
})

const subtitleText = computed(() => {
  const verified = stargazer.snapshot.verified
  if (verified) {
    return `${t('stargazer.badgeTitle')} · ${t(`stargazer.editions.${stargazer.edition.id}`)}`
  }
  return t('stargazer.entry.subtitleUnlit')
})

const ctaText = computed(() =>
  stargazer.isVerified ? t('stargazer.entry.viewBookplate') : t('stargazer.entry.verifyCta')
)
</script>

<style scoped>
.stargazer-entry {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  box-sizing: border-box;
  text-align: left;
  border-radius: 10px;
  border: 1px solid var(--floatBorderColor);
  background: var(--editorColor04);
  color: var(--editorColor);
  transition: background-color 160ms ease, border-color 160ms ease;
}

.stargazer-entry:hover {
  border-color: color-mix(in srgb, #d49630 48%, var(--floatBorderColor));
  background: color-mix(in srgb, #d49630 8%, var(--floatBgColor));
}

.stargazer-entry.is-lit {
  border-color: color-mix(in srgb, #d49630 38%, var(--floatBorderColor));
  background: color-mix(in srgb, #d49630 7%, var(--floatBgColor));
}

.stargazer-entry.is-about {
  margin: 10px 0 14px;
  padding: 10px 12px;
}

.stargazer-entry.is-announcement {
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 8px;
  padding: 12px;
  border-color: color-mix(in srgb, #ca7848 27%, var(--floatBgColor));
  background: color-mix(in srgb, #ca7848 7%, var(--floatBgColor));
}

.stargazer-entry.is-announcement:hover {
  border-color: color-mix(in srgb, #ca7848 50%, var(--floatBgColor));
  background: color-mix(in srgb, #ca7848 12%, var(--floatBgColor));
}

.stargazer-entry.is-sidebar {
  padding: 9px 10px;
  border-radius: 9px;
  background: color-mix(in srgb, var(--editorBgColor) 52%, transparent);
}

.entry-emblem {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  flex: none;
  border-radius: 8px;
  background: color-mix(in srgb, #d49630 12%, transparent);
}

.stargazer-entry.is-sidebar .entry-emblem {
  width: 26px;
  height: 26px;
}

.entry-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  min-width: 0;
}

.is-lit .entry-emblem {
  border-radius: 50%;
  background: linear-gradient(140deg, #fffbed, #ffe7ac);
  box-shadow: 0 0 0 1px #d9b369, inset 0 0 0 2px #fff9e7;
}
.stargazer-entry.is-lit {
  background: linear-gradient(115deg, color-mix(in srgb, #e1a63b 15%, var(--floatBgColor)), var(--floatBgColor));
  border-color: color-mix(in srgb, #d29a36 54%, var(--floatBorderColor));
}
.entry-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  font-weight: 600;
  color: var(--editorColor80);
}

.entry-subtitle {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11.5px;
  color: var(--floatFontColor);
  line-height: 1.35;
}

.stargazer-entry:is(.is-announcement, .is-sidebar) .entry-subtitle {
  white-space: normal;
  overflow-wrap: anywhere;
}

.entry-cta {
  flex: none;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  color: #9a5d10;
  background: #fff3d6;
  border: 1px solid rgba(197, 139, 48, 0.28);
}

:global(body.dark .stargazer-entry .entry-cta) {
  color: #ffe09a;
  background: #43331e;
  border-color: rgba(242, 193, 98, 0.28);
}
</style>
