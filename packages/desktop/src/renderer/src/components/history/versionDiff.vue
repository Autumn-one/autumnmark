<template>
  <div class="comparison">
    <div
      class="summary"
      role="status"
    >
      <span v-if="!diff">{{ t('versions.fallback') }}</span>
      <span v-else-if="!diff.groups.length">{{ t('versions.identical') }}</span>
      <template v-else>
        <span>{{ legend ?? t(previous ? 'versions.previousLegend' : 'versions.legend') }}</span>
        <strong>+{{ diff.added }} −{{ diff.removed }}</strong>
        <template v-if="count > 1">
          <button
            type="button"
            :aria-label="t('versions.back')"
            @click="jump(-1)"
          >
            ↑
          </button>
          {{ active + 1 }} / {{ count }}
          <button
            type="button"
            :aria-label="t('versions.forward')"
            @click="jump(1)"
          >
            ↓
          </button>
        </template>
      </template>
    </div>
    <pre v-if="!diff">{{ text }}</pre>
    <div
      v-else
      ref="body"
      class="lines"
      tabindex="0"
    >
      <div
        v-for="(group, index) in diff.groups"
        :key="index"
        :class="{ hunk: !group.folded }"
      >
        <button
          v-if="group.folded && !expanded.has(index)"
          type="button"
          class="fold"
          @click="expanded.add(index)"
        >
          {{ t('versions.expand', { count: group.rows.length }) }}
        </button>
        <template v-else>
          <div
            v-for="(row, n) in group.rows"
            :key="n"
            class="line"
            :class="row.kind"
          >
            <span aria-hidden="true">{{ row.old }}</span>
            <span aria-hidden="true">{{ row.next }}</span>
            <span>{{ row.kind === 'add' ? '+' : row.kind === 'remove' ? '−' : '' }}</span>
            <span
              v-if="row.parts"
              class="content"
            >{{ row.parts[0] }}<mark>{{ row.parts[1] }}</mark>{{ row.parts[2] }}</span>
            <span
              v-else
              class="content"
            >{{ row.text }}</span>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { lineComparison } from './versionActions'

const props = defineProps<{ base: string; text: string; previous: boolean; legend?: string }>()
const { t } = useI18n()
const diff = computed(() => lineComparison(props.base, props.text))
const count = computed(() => diff.value?.groups.filter(group => !group.folded).length ?? 0)
const body = ref<HTMLElement>()
const expanded = ref(new Set<number>())
const active = ref(0)

watch(diff, () => {
  expanded.value.clear()
  active.value = 0
  body.value?.scrollTo(0, 0)
})

function jump(step: number) {
  active.value = (active.value + count.value + step) % count.value
  body.value?.querySelectorAll('.hunk')[active.value]?.scrollIntoView({ block: 'start' })
}
</script>

<style scoped>
.comparison { display: flex; flex-direction: column; min-height: 140px; flex: 1; }
.summary { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; padding: 4px 14px 8px; color: var(--studio-muted); font-size: 12px; }
.summary strong { margin-inline-end: auto; color: var(--editorColor); }
button { color: inherit; background: transparent; border: 1px solid var(--studio-outline); border-radius: 4px; cursor: pointer; font: inherit; }
button:hover { background: var(--studio-hover); }
button:focus-visible { outline: 2px solid var(--themeColor); }
.lines, pre { margin: 0; overflow: auto; font: 13px/1.65 monospace; user-select: text; }
pre { padding: 8px 14px; }
.fold { display: block; width: 100%; padding: 4px; background: var(--studio-toolbar); color: var(--studio-muted); border: none; }
.line { display: grid; grid-template-columns: 5ch 5ch 3ch minmax(0, 1fr); padding-inline-end: 10px; }
.line > span:not(.content) { text-align: end; padding-inline-end: 1ch; color: var(--studio-muted); user-select: none; }
.content, pre { white-space: pre-wrap; overflow-wrap: anywhere; color: inherit; }
.add { --change: #24a35a; }
.remove { --change: var(--deleteColor, #d64e54); }
.add, .remove { background: color-mix(in srgb, var(--change) 14%, transparent); }
mark { background: color-mix(in srgb, var(--change) 30%, transparent); color: inherit; }
</style>
