<template>
  <svg
    class="stargazer-emblem"
    :class="{ 'is-unlit': !lit, 'is-interactive': interactive }"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <defs>
      <linearGradient
        :id="leafGradientId"
        x1="14%"
        y1="10%"
        x2="78%"
        y2="96%"
      >
        <stop
          offset="0%"
          :stop-color="lit ? 'var(--sg-leaf-0, #9a6118)' : 'var(--sg-unlit-0, #6d7583)'"
        />
        <stop
          offset="28%"
          :stop-color="lit ? 'var(--sg-leaf-1, #de9e38)' : 'var(--sg-unlit-1, #9aa3b2)'"
        />
        <stop
          offset="54%"
          :stop-color="lit ? 'var(--sg-leaf-2, #f8d278)' : 'var(--sg-unlit-2, #b8c0cc)'"
        />
        <stop
          offset="82%"
          :stop-color="lit ? 'var(--sg-leaf-3, #cc8222)' : 'var(--sg-unlit-3, #808998)'"
        />
        <stop
          offset="100%"
          :stop-color="lit ? 'var(--sg-leaf-4, #844e14)' : 'var(--sg-unlit-4, #5c6472)'"
        />
      </linearGradient>

      <linearGradient
        :id="starGradientId"
        x1="15%"
        y1="10%"
        x2="85%"
        y2="90%"
      >
        <stop
          offset="0%"
          :stop-color="lit ? '#fffce4' : '#c6cdd8'"
        />
        <stop
          offset="52%"
          :stop-color="lit ? '#ffe28a' : '#96a0b0'"
        />
        <stop
          offset="100%"
          :stop-color="lit ? '#df9928' : '#6c7482'"
        />
      </linearGradient>

      <linearGradient
        :id="sheenGradientId"
        x1="0%"
        y1="0%"
        x2="100%"
        y2="100%"
      >
        <stop
          offset="0%"
          stop-color="#ffffff"
          stop-opacity="0"
        />
        <stop
          offset="46%"
          stop-color="#fff8d6"
          stop-opacity="0"
        />
        <stop
          offset="52%"
          stop-color="#fffdf0"
          stop-opacity="0.72"
        />
        <stop
          offset="58%"
          stop-color="#fff8d6"
          stop-opacity="0"
        />
        <stop
          offset="100%"
          stop-color="#ffffff"
          stop-opacity="0"
        />
      </linearGradient>

      <clipPath :id="leafClipId">
        <path d="M11.6 17.5C7.3 15.3 3.9 17.1 1.6 15.8c-1.2-.7-1.4-2.9-.1-4.5-.1-2.1 1.2-3.9 2.7-4.1.6-1.8 2.4-2.4 3.6-2.2l2.3 5.2-.6-5.7c2.1-1.3 4.5-.5 5.1.3 1.4-.3 3.2.8 3.5 1.9 1.7 1.2 2.1 3.4.7 4.5-2.1 1.4-5.2 2.2-7.2 6.3Z" />
      </clipPath>
    </defs>

    <path
      d="M11.2 15.6q.8 2.9 6.2 5.4"
      fill="none"
      :stroke="lit ? 'var(--sg-stem, #a87126)' : 'var(--sg-unlit-stroke, #6f7785)'"
      stroke-width="1.35"
      stroke-linecap="round"
    />

    <path
      d="M11.6 17.5C7.3 15.3 3.9 17.1 1.6 15.8c-1.2-.7-1.4-2.9-.1-4.5-.1-2.1 1.2-3.9 2.7-4.1.6-1.8 2.4-2.4 3.6-2.2l2.3 5.2-.6-5.7c2.1-1.3 4.5-.5 5.1.3 1.4-.3 3.2.8 3.5 1.9 1.7 1.2 2.1 3.4.7 4.5-2.1 1.4-5.2 2.2-7.2 6.3Z"
      :fill="`url(#${leafGradientId})`"
      :stroke="lit ? 'var(--sg-leaf-stroke, #966118)' : 'var(--sg-unlit-stroke, #68707e)'"
      stroke-width="0.68"
      stroke-linejoin="round"
    />

    <path
      d="M11.4 16.5Q9 11.7 3.6 10.3M11.4 15.9Q8.9 10 6.5 7.6M11.7 15.8Q11.6 10.1 12.8 6M12 15.9Q13 10.5 16.6 8.1"
      fill="none"
      :stroke="lit ? '#fff2bc' : '#d6dce6'"
      :stroke-opacity="lit ? '0.82' : '0.45'"
      stroke-width="0.82"
      stroke-linecap="round"
    />

    <rect
      v-if="lit && interactive"
      class="emblem-sheen"
      x="-12"
      y="-12"
      width="48"
      height="48"
      :fill="`url(#${sheenGradientId})`"
      :clip-path="`url(#${leafClipId})`"
    />

    <!-- Four-point starlight crest perched at the leaf crown -->
    <path
      class="emblem-star"
      d="M18.4 1.3c.35 2.05 1.15 2.85 3.2 3.2-2.05.35-2.85 1.15-3.2 3.2-.35-2.05-1.15-2.85-3.2-3.2 2.05-.35 2.85-1.15 3.2-3.2Z"
      :fill="lit ? `url(#${starGradientId})` : 'none'"
      :stroke="lit ? '#9d6214' : 'var(--sg-unlit-stroke, #6f7785)'"
      :stroke-width="lit ? '0.52' : '0.9'"
      stroke-linejoin="round"
    />
    <circle
      v-if="lit"
      cx="18.4"
      cy="4.5"
      r="0.72"
      fill="#ffffff"
      fill-opacity="0.92"
    />
  </svg>
</template>

<script setup lang="ts">
import { useId } from 'vue'

withDefaults(defineProps<{
  size?: number
  lit?: boolean
  interactive?: boolean
}>(), {
  size: 16,
  lit: true,
  interactive: false
})

const leafGradientId = useId()
const starGradientId = useId()
const sheenGradientId = useId()
const leafClipId = useId()
</script>

<style scoped>
.stargazer-emblem {
  display: block;
  flex: none;
  overflow: visible;
  filter: drop-shadow(0 0.5px 1px rgba(132, 78, 20, 0.2));
  transition: transform 180ms ease, filter 180ms ease;
}

:global(body.dark .stargazer-emblem) {
  --sg-leaf-0: #b27722;
  --sg-leaf-1: #eeb852;
  --sg-leaf-2: #fff0b6;
  --sg-leaf-3: #d89330;
  --sg-leaf-4: #965d18;
  --sg-leaf-stroke: #b97d26;
  --sg-stem: #d1963c;
  filter: drop-shadow(0 0 3px rgba(246, 202, 102, 0.24));
}

.stargazer-emblem.is-unlit {
  opacity: 0.7;
  filter: none;
}

.emblem-sheen {
  pointer-events: none;
  transform: translate(-18px, -18px);
  opacity: 0;
}

.stargazer-emblem.is-interactive:hover .emblem-sheen,
.stargazer-trigger:hover .stargazer-emblem.is-interactive .emblem-sheen {
  animation: stargazer-sheen 650ms ease-out 1;
}

@keyframes stargazer-sheen {
  0% {
    opacity: 0;
    transform: translate(-18px, -18px);
  }
  25% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translate(18px, 18px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .stargazer-emblem {
    transition: none;
  }
  .emblem-sheen {
    animation: none !important;
  }
}
</style>
