<template>
  <teleport to="body">
    <dialog
      ref="dialog"
      data-testid="donor-celebration"
      class="donor-celebration"
      :aria-label="t('license.celebration.title')"
      @close="emit('close')"
    >
      <span
        class="stars"
        :style="{ boxShadow: stars }"
        aria-hidden="true"
      />
      <donor-card
        :major="major"
        @ready="play($event, manual)"
        @replay="play(card, true)"
        @close="dialog?.close()"
      />
      <canvas
        ref="stage"
        class="effects"
        aria-hidden="true"
      />
      <button
        type="button"
        class="exit"
        :aria-label="t('titleBar.close')"
        @click="dialog?.close()"
      >
        <close aria-hidden="true" />
      </button>
    </dialog>
  </teleport>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { Close } from '@element-plus/icons-vue'
import { useI18n } from 'vue-i18n'
import DonorCard from './donorCard.vue'
import { playCelebration } from './celebration'

defineProps<{ major: number; manual: boolean }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const stage = useTemplateRef<HTMLCanvasElement>('stage')
const stars = Array.from({ length: 160 }, () =>
  `${Math.random() * 100}vw ${Math.random() * 100}vh ${Math.random() * 2}px ${Math.random() * .7}px`
).join(',')
let card: HTMLCanvasElement | undefined
let stop: (() => void) | undefined

function play(canvas: HTMLCanvasElement | undefined, manual: boolean): void {
  if (!stage.value || !canvas) return
  card = canvas
  stop?.()
  stop = playCelebration(stage.value, canvas, manual)
}

onMounted(() => dialog.value?.showModal())
onBeforeUnmount(() => stop?.())
</script>

<style scoped>
.donor-celebration {
  inset: 0;
  margin: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  padding: 28px 12px 16px;
  box-sizing: border-box;
  border: 0;
  -webkit-app-region: no-drag;
  background:
    radial-gradient(ellipse at 75% 40%, #12424d, transparent 57%),
    radial-gradient(ellipse at 22% 75%, #0a333f, transparent 62%),
    #03141f;
}

.donor-celebration[open] {
  display: grid;
  place-items: center;
}

.donor-celebration::backdrop {
  background: #03141f;
}

.stars {
  position: fixed;
  top: 0;
  left: 0;
  width: 1px;
  height: 1px;
  border-radius: 50%;
  color: #ffe4ab99;
  pointer-events: none;
}

.donor-card {
  position: relative;
}

.effects {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  mask-image: linear-gradient(black calc(100% - 144px), transparent calc(100% - 93px));
}

.exit {
  position: absolute;
  top: 12px;
  right: 12px;
  width: 34px;
  height: 34px;
  padding: 7px;
  color: #fff2d8;
  border-radius: 50%;
  border: 0;
  cursor: pointer;
  background: transparent;
}

.exit:hover {
  background: #ffffff1a;
}
</style>
