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
      <img
        v-if="variant === 'sidebar' && !stargazer.isVerified"
        :src="starLeaf"
        alt=""
        width="33"
        height="35"
      >
      <stargazer-emblem
        v-else
        :size="variant === 'sidebar' ? 18 : 22"
        :lit="stargazer.isVerified"
      />
    </span>
    <span class="entry-copy">
      <strong class="entry-title">{{ titleText }}</strong>
      <span class="entry-subtitle">{{ subtitleText }}</span>
    </span>
    <arrow-right
      v-if="variant === 'sidebar'"
      class="entry-arrow"
      aria-hidden="true"
    />
    <span
      v-else
      class="entry-cta"
    >
      {{ ctaText }}
    </span>
  </button>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { ArrowRight } from '@element-plus/icons-vue'
import { useStargazerStore } from '@/store/stargazer'
import StargazerEmblem from './stargazerEmblem.vue'
import starLeaf from './starLeaf.svg?url'

const props = withDefaults(defineProps<{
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
  return props.variant === 'sidebar' ? t('stargazer.entry.sidebarVerify') : t('stargazer.entry.subtitleUnlit')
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
  padding: 10px 8px;
  gap: 6px;
  border-radius: 11px;
  background: color-mix(in srgb, #ecb74d 9%, var(--pref-surface));
  border-color: color-mix(in srgb, #ce9432 24%, var(--pref-edge));
  &:hover { border-color: #d49630; }
  & .entry-title { color: color-mix(in srgb, #b0741a 28%, var(--editorColor)); }
  &:not(.is-lit) .entry-title { white-space: normal; overflow-wrap: anywhere; }
  &:not(:lang(zh)) .entry-arrow { display: none; }
  & .entry-subtitle { color: color-mix(in srgb, #c38a32 46%, var(--editorColor)); }
}
.entry-arrow {
  color: #bd8938;
  flex: none;
  width: 12px;
  height: 14px;
}
@media (width < 850px) {
  .entry-arrow { display: none; }
  .stargazer-entry.is-sidebar { padding-inline: 6px; }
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

.stargazer-entry.is-sidebar:not(.is-lit) .entry-emblem {
  width: 33px;
  height: 35px;
  background: none;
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
