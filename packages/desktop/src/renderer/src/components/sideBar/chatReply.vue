<template>
  <!-- eslint-disable vue/no-v-html -- Only inert formatting survives the allowlist below. -->
  <div
    v-if="html"
    class="chat-reply"
    v-html="html"
  />
  <!-- eslint-enable vue/no-v-html -->
  <p v-else>
    {{ text }}
  </p>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Marked } from 'marked'
import { escapeHTML } from '@muyajs/core'
import { sanitize } from '@/util/dompurify'

const props = defineProps<{ text: string }>()
const parser = new Marked({
  breaks: true,
  renderer: {
    html: ({ text }) => escapeHTML(text),
    image: ({ text }) => escapeHTML(text)
  }
})
const html = computed(() => {
  try {
    return sanitize(parser.parse(props.text, { async: false }), {
      ALLOWED_TAGS: [
        'p', 'br', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'em', 'strong', 'del',
        'blockquote', 'ul', 'ol', 'li', 'code', 'pre', 'table', 'thead', 'tbody', 'tr', 'th', 'td'
      ],
      ALLOWED_ATTR: ['start'],
      ALLOW_DATA_ATTR: false,
      ALLOW_ARIA_ATTR: false
    })
  } catch {
    return ''
  }
})
</script>

<style scoped>
.chat-reply { overflow-wrap: anywhere; min-width: 0; user-select: text; }
.chat-reply :deep(:is(p, blockquote, ul, ol, pre, h1, h2, h3, h4, h5, h6)) { margin: 0; }
.chat-reply :deep(> :not(:first-child)) { margin-top: .7em; }
.chat-reply :deep(:is(ul, ol)) { padding-inline-start: 1.5em; }
.chat-reply :deep(ul) { list-style: disc; }
.chat-reply :deep(ol) { list-style: decimal; }
.chat-reply :deep(blockquote) { border-inline-start: 3px solid var(--themeColor); padding-inline-start: .75em; color: var(--editorColor80); }
.chat-reply :deep(:is(h1, h2, h3, h4, h5, h6)) { font-size: 1.05em; }
.chat-reply :deep(pre), .chat-reply :deep(table) { display: block; overflow: auto; }
.chat-reply :deep(code) { font-size: .9em; background: var(--editorColor04); }
.chat-reply :deep(:is(th, td)) { padding: .2em .4em; border: 1px solid var(--editorColor20); }
</style>
