<template>
  <div
    class="donor-card"
    :class="{ compact }"
  >
    <canvas
      ref="card"
      class="keepsake"
      role="img"
      :aria-label="cardDescription"
    />
    <div class="caption">
      <strong v-if="compact">{{ t('license.celebration.card') }}</strong>
      <div
        v-else
        class="unlocked"
      >
        <span><circle-check aria-hidden="true" />{{ t('license.celebration.unlockedSync') }}</span>
        <span><circle-check aria-hidden="true" />{{ t('license.celebration.unlockedStudy') }}</span>
      </div>
      <div class="card-actions">
        <button
          v-tooltip
          type="button"
          class="replay"
          :aria-label="t('license.celebration.replay')"
          @click="emit('replay')"
        >
          <refresh-right aria-hidden="true" />
          <span v-if="compact">{{ t('license.celebration.replay') }}</span>
        </button>
        <button
          type="button"
          class="copy"
          :disabled="!print || copying"
          :aria-busy="copying"
          :aria-label="copyLabel"
          @click="copyScreenshot"
        >
          <check
            v-if="feedback === 'copied'"
            aria-hidden="true"
          />
          <camera
            v-else
            aria-hidden="true"
          />
          <span role="status">{{ copyLabel }}</span>
        </button>
        <button
          v-if="!compact"
          type="button"
          class="continue"
          @click="emit('close')"
        >
          {{ t('license.celebration.startUsing') }}
          <right aria-hidden="true" />
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { Camera, Check, CircleCheck, RefreshRight, Right } from '@element-plus/icons-vue'
import { useI18n } from 'vue-i18n'
import { APP_NAME } from '@shared/brand'
import { copyImageToClipboard } from '@/util/clipboard'
import illustrationUrl from '@/assets/images/donor-ginkgo.webp'
import { drawDonorCard } from './donorCard'

const props = defineProps<{ major: number; compact?: boolean }>()
const emit = defineEmits<{ ready: [canvas: HTMLCanvasElement]; replay: []; close: [] }>()
const { t } = useI18n()
const card = useTemplateRef<HTMLCanvasElement>('card')
const illustration = shallowRef<HTMLImageElement | null>()
const print = shallowRef<HTMLCanvasElement>()
const copying = ref(false)
const feedback = ref<'copied' | 'failed' | null>(null)
let resetTimer: number | undefined

const inscription = computed(() => ({
  title: t('license.celebration.title'),
  subtitle: t('license.celebration.subtitle'),
  kicker: t('license.celebration.kicker', { major: props.major })
}))
const cardDescription = computed(() => [APP_NAME, ...Object.values(inscription.value)].join(' · '))
const copyLabel = computed(() => {
  if (feedback.value === 'failed') return t('pngExport.copyFailed')
  return feedback.value === 'copied' ? t('license.celebration.copied') : t('license.celebration.copy')
})

onMounted(async() => {
  const image = new Image()
  image.src = illustrationUrl
  try {
    await image.decode()
    illustration.value = image
  } catch {
    // The inscription remains shareable even if the bundled artwork cannot be decoded.
    illustration.value = null
  }
})

watch([card, illustration, inscription], ([canvas, image, text]) => {
  if (!canvas || image === undefined) return
  const original = props.compact ? document.createElement('canvas') : canvas
  drawDonorCard(original, image, text)
  print.value = original
  if (props.compact) {
    // Downsample the small preview with a high-quality filter, keeping the full print for copying.
    canvas.width = 390
    canvas.height = 260
    const preview = canvas.getContext('2d')
    if (!preview) return
    preview.imageSmoothingQuality = 'high'
    preview.drawImage(original, 0, 0, canvas.width, canvas.height)
  } else {
    emit('ready', original)
  }
})

async function copyScreenshot(): Promise<void> {
  const canvas = print.value
  if (!canvas || copying.value) return
  window.clearTimeout(resetTimer)
  copying.value = true
  feedback.value = null
  try {
    const copied = await copyImageToClipboard(async() => {
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
      if (!blob) throw new Error('Could not encode donor card')
      return new Uint8Array(await blob.arrayBuffer())
    }, undefined, () => Boolean(card.value?.isConnected) && print.value === canvas)
    feedback.value = copied ? 'copied' : 'failed'
  } catch {
    feedback.value = 'failed'
  } finally {
    copying.value = false
    if (card.value?.isConnected) {
      resetTimer = window.setTimeout(() => { feedback.value = null }, 2400)
    }
  }
}

onBeforeUnmount(() => window.clearTimeout(resetTimer))
</script>

<style scoped>
.donor-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 17px;
  text-align: center;
  color: #ffedcb;
}

.keepsake {
  width: min(800px, 82vw, calc(150vh - 228px));
  height: auto;
  aspect-ratio: 3 / 2;
  border-radius: 13px;
  box-shadow: 0 0 0 1px #ffe5ab80, 0 18px 70px #0008, 0 0 80px #f7bb511f;
}

@property --donor-reveal {
  syntax: '<percentage>';
  inherits: false;
  initial-value: 125%;
}

.donor-card:not(.compact) .keepsake {
  mask-image: radial-gradient(circle at 70% 73%, black calc(var(--donor-reveal) - 22%), transparent var(--donor-reveal));
}

.caption {
  position: relative;
  z-index: 1;
  display: grid;
  gap: 18px;
}

.unlocked, .unlocked span, .card-actions, button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.unlocked {
  gap: 5px 24px;
  flex-wrap: wrap;
  font-size: 13px;
  color: #f8e3bc;
}

svg {
  width: 17px;
  height: 17px;
  flex: none;
}

.unlocked svg {
  color: #f5c86f;
}

.card-actions {
  flex-wrap: wrap;
  gap: 10px;
}

button {
  box-sizing: border-box;
  min-height: 40px;
  padding: 8px 18px;
  border: 1px solid #ffe2a870;
  border-radius: 24px;
  background: #ffeac20a;
  color: inherit;
  font: inherit;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
}

button:hover {
  background: #ffeac225;
}

button:focus-visible {
  outline: 2px solid #ffe5a2;
  outline-offset: 3px;
}

button:disabled {
  opacity: .68;
  cursor: progress;
}

.copy {
  font-weight: 600;
  color: #352306;
  background: linear-gradient(110deg, #eeb453, #ffe6a3, #f4c578);
  box-shadow: 0 3px 20px #efae4926;
}

.copy:hover {
  background: #ffdf99;
}

.donor-card:not(.compact) .replay {
  padding: 0;
  width: 40px;
}

.compact {
  flex-direction: row;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px 22px;
  border-radius: 12px;
  background: linear-gradient(115deg, #062230, #113c44);
  margin-bottom: 16px;
  padding: 14px 18px;
}

.compact .keepsake {
  width: 156px;
  border-radius: 6px;
  box-shadow: 0 4px 14px #0004;
}

.compact .caption {
  flex: 1 1 250px;
  gap: 12px;
}

.compact strong {
  font-size: 16px;
  letter-spacing: .06em;
  font-weight: 500;
}

.compact button {
  padding: 6px 13px;
  min-height: 34px;
  font-size: 13px;
}

@media (height <= 480px) {
  .donor-card:not(.compact), .caption { gap: 10px; }
  .donor-card:not(.compact) .keepsake { width: min(82vw, calc(150vh - 190px)); }
}
</style>
