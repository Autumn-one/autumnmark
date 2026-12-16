<template>
  <section
    class="update-notes"
    :class="{ 'update-notes--embedded': embedded }"
    :aria-label="t('updates.releaseNotesTab')"
    @click="openLink"
    @auxclick="openLink"
  >
    <div class="notes-heading">
      <h3>{{ t('updates.releaseNotesTitle', { version: `v${notes.version}` }) }}</h3>
      <a
        v-if="notes.releaseUrl"
        :href="notes.releaseUrl"
        :title="notes.releaseUrl"
      >
        {{ t('updates.fullChangelog') }}
        <el-icon><TopRight /></el-icon>
      </a>
    </div>
    <!-- eslint-disable vue/no-v-html -- renderReleaseNotes strips raw HTML and remote images before insertion. -->
    <div
      class="notes-body"
      tabindex="0"
      v-html="notes.html"
    />
    <!-- eslint-enable vue/no-v-html -->
  </section>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { TopRight } from '@element-plus/icons-vue'
import { webLink } from '@/util/updateAdvertisement'
import type { ReleaseNotesView } from '@/util/updateReleaseNotes'

withDefaults(defineProps<{
  notes: ReleaseNotesView
  embedded?: boolean
}>(), {
  embedded: false
})

const { t } = useI18n()

function openLink(event: MouseEvent): void {
  if (!(event.target instanceof Element)) return
  const anchor = event.target.closest('a')
  if (!anchor) return
  event.preventDefault()
  if (event.type === 'auxclick' && event.button !== 1) return
  const href = webLink(anchor.href)
  if (href) void window.electron.shell.openExternal(href)
}
</script>

<style scoped>
.update-notes {
  margin-top: 20px;
  padding: 15px 18px 14px;
  border: 1px solid var(--floatBorderColor);
  border-radius: 12px;
  background: var(--editorColor04);
  color: var(--editorColor80);
  overflow-wrap: anywhere;
  text-autospace: normal;
}

.update-notes--embedded {
  margin-top: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
}

.notes-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--editorColor10);
}

.notes-heading h3 {
  margin: 0;
  color: var(--editorColor);
  font-size: 14.5px;
  font-weight: 600;
  line-height: 1.4;
}

.notes-heading a {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  flex: none;
  color: var(--themeColor);
  font-size: 12px;
  font-weight: 500;
  text-decoration: none;
}

.notes-heading a:hover {
  text-decoration: underline;
}

.notes-body {
  margin-top: 10px;
  max-height: min(32vh, 224px);
  overflow: auto;
  scrollbar-width: thin;
  scrollbar-color: var(--editorColor30) transparent;
  font-size: 13.5px;
  line-height: 1.65;
  text-wrap: pretty;
}

.notes-body :deep(:is(p, ul, ol, pre, blockquote, table, h1, h2, h3, h4, h5, h6)) {
  margin: 0 0 8px;
}

.notes-body :deep(:last-child) { margin-bottom: 0; }
.notes-body :deep(:is(h1, h2, h3, h4, h5, h6)) {
  font-size: 14px;
  font-weight: 600;
  color: var(--editorColor);
}
.notes-body :deep(ul) { padding-inline-start: 18px; }
.notes-body :deep(ol) { padding-inline-start: 24px; }
.notes-body :deep(li + li) { margin-top: 6px; }
.notes-body :deep(li::marker) { color: var(--themeColor); }
.notes-body :deep(a) { color: var(--themeColor); text-decoration: underline; }
.notes-body :deep(blockquote) {
  border-inline-start: 3px solid var(--themeColor);
  padding-inline-start: 10px;
  color: var(--editorColor60);
}
.notes-body :deep(code) {
  background: var(--editorColor10);
  border-radius: 4px;
  padding: 1px 5px;
  font-size: 0.92em;
}
.notes-body :deep(pre) {
  overflow: auto;
  padding: 8px 10px;
  border-radius: 6px;
  background: var(--floatBgColor);
}
.notes-body :deep(table) { display: block; overflow: auto; border-collapse: collapse; }
.notes-body :deep(:is(td, th)) { border: 1px solid var(--editorColor30); padding: 3px 6px; }

@media (max-height: 580px) {
  .notes-body { max-height: max(48px, calc(100vh - 410px)); }
}
</style>
