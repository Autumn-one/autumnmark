<template>
  <article
    class="update-ad"
    :class="{ 'update-ad--embedded': embedded }"
    :aria-label="t('updates.advertisement')"
    @click="openLink"
    @auxclick="openLink"
  >
    <div class="ad-heading">
      <h3 v-if="ad.title">
        {{ ad.title }}
      </h3>
      <span>{{ t('updates.advertisement') }}</span>
    </div>
    <!-- eslint-disable vue/no-v-html -- renderAdvertisement removes raw HTML and only embeds cached raster images. -->
    <div
      v-if="ad.body"
      v-show="!collapsible || expanded"
      class="ad-body"
      tabindex="0"
      v-html="ad.body"
    />
    <!-- eslint-enable vue/no-v-html -->
    <div
      v-if="ad.link || (collapsible && ad.body)"
      class="ad-actions"
    >
      <a
        v-if="ad.link"
        :href="ad.link.href"
        :title="ad.link.href"
      >
        {{ ad.link.label }}
        <el-icon><TopRight /></el-icon>
      </a>
      <button
        v-if="collapsible && ad.body"
        type="button"
        :aria-expanded="expanded"
        @click="expanded = !expanded"
      >
        {{ t(expanded ? 'updates.collapseAd' : 'updates.expandAd') }}
        <el-icon><ArrowUp v-if="expanded" /><ArrowDown v-else /></el-icon>
      </button>
    </div>
  </article>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ArrowDown, ArrowUp, TopRight } from '@element-plus/icons-vue'
import { webLink, type AdvertisementView } from '@/util/updateAdvertisement'

withDefaults(defineProps<{
  ad: AdvertisementView
  embedded?: boolean
  collapsible?: boolean
}>(), {
  embedded: false,
  collapsible: true
})
const { t } = useI18n()
const expanded = ref(true)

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
.update-ad {
  --ad-ink: color-mix(in srgb, #607edd 46%, var(--editorColor80));
  --ad-dot: color-mix(in srgb, #7793e8 80%, var(--floatBgColor));
  margin-top: 20px;
  padding: 16px 18px 12px;
  border: 1px solid color-mix(in srgb, var(--ad-dot) 20%, transparent);
  border-radius: 12px;
  background: color-mix(in srgb, #7793e8 8%, var(--floatBgColor));
  color: var(--editorColor80);
  overflow-wrap: anywhere;
  text-autospace: normal;
}

.update-ad--embedded {
  margin-top: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
}

.update-ad--embedded .ad-actions {
  margin-top: auto;
  padding-top: 10px;
}

.ad-heading, .ad-actions, .ad-actions a, .ad-actions button {
  display: flex;
  align-items: center;
  gap: 4px;
}

.ad-heading {
  align-items: flex-start;
  gap: 8px;
}

.ad-heading h3 {
  display: -webkit-box;
  overflow: hidden;
  margin: 0;
  font-size: 16px;
  line-height: 1.5;
  font-weight: 600;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.ad-heading span {
  flex: none;
  margin: 2px 0 0 auto;
  padding: 0 5px;
  border-radius: 5px;
  border: 1px solid var(--editorColor30);
  color: var(--editorColor60);
  font-size: 11px;
  line-height: 17px;
}

.ad-body {
  margin-top: 10px;
  max-height: min(32vh, 240px);
  overflow: auto;
  scrollbar-width: thin;
  font-size: 14px;
  line-height: 1.7;
  text-wrap: pretty;
}

.ad-body :deep(:is(p, ul, ol, pre, blockquote, table, h1, h2, h3, h4, h5, h6)) {
  margin: 0 0 8px;
}

.ad-body :deep(:last-child) { margin-bottom: 0; }
.ad-body :deep(:is(h1, h2, h3, h4, h5, h6)) { font-size: 15px; }
.ad-body :deep(ul) { padding-inline-start: 16px; }
.ad-body :deep(ol) { padding-inline-start: 24px; }
.ad-body :deep(li + li) { margin-top: 7px; }
.ad-body :deep(li::marker) { color: var(--ad-dot); }
.ad-body :deep(a), .ad-actions a { color: var(--ad-ink); text-decoration: underline; }
.ad-body :deep(img) { max-width: 100%; max-height: 160px; border-radius: 6px; }
.ad-body :deep(blockquote) { border-inline-start: 3px solid var(--ad-dot); padding-inline-start: 10px; }
.ad-body :deep(code) { background: var(--editorColor10); border-radius: 4px; padding: 1px 4px; }
.ad-body :deep(pre) { overflow: auto; }
.ad-body :deep(table) { display: block; overflow: auto; border-collapse: collapse; }
.ad-body :deep(:is(td, th)) { border: 1px solid var(--editorColor30); padding: 3px 6px; }

.ad-actions {
  margin-top: 9px;
  min-height: 28px;
  gap: 10px;
}

.ad-actions a {
  min-width: 0;
  max-height: 3em;
  overflow: hidden;
  line-height: 1.5;
  font-size: 13px;
  font-weight: 600;
  text-decoration: none;
}

.ad-actions button {
  flex: none;
  margin-inline-start: auto;
  padding: 4px 0;
  border: 0;
  background: transparent;
  color: var(--editorColor60);
  font-size: 12px;
  cursor: pointer;
}

.ad-actions a:hover, .ad-actions button:hover { text-decoration: underline; }

@media (max-height: 580px) {
  .ad-body { max-height: max(42px, calc(100vh - 390px)); }
}
</style>
