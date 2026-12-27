<template>
  <button
    v-tooltip
    class="covers-trigger"
    type="button"
    :aria-label="t('covers.document')"
    :aria-expanded="opened && !current"
    aria-haspopup="dialog"
    @mousedown.prevent
    @click="open($event)"
  >
    <Picture aria-hidden="true" />
    <span>{{ t('covers.label') }}</span>
  </button>
  <Teleport to="body">
    <button
      v-if="hover"
      ref="swap"
      type="button"
      class="covers-change"
      :style="placement"
      :aria-label="t('covers.change')"
      aria-haspopup="dialog"
      @mousedown.prevent
      @mouseleave="leave"
      @click="open($event, hover)"
    >
      <Picture aria-hidden="true" />
      {{ t('covers.change') }}
    </button>
    <div
      ref="menu"
      class="covers-menu"
      popover="auto"
      role="dialog"
      :aria-label="t('covers.document')"
      @toggle="onToggle"
      @keydown.stop
    >
      <header>
        <select
          v-model="target"
          :aria-label="t('covers.scope')"
        >
          <option :value="null">
            {{ t('covers.document') }}
          </option>
          <option
            v-for="(item, index) in headings"
            :key="item.key"
            :value="item.key"
          >
            {{ index + 1 }} · {{ item.title || t('covers.empty') }}
          </option>
        </select>
        <button
          type="button"
          :aria-label="t('dialog.close')"
          @click="menu?.hidePopover()"
        >
          <Close aria-hidden="true" />
        </button>
      </header>
      <p>{{ t(current ? 'covers.singleHint' : 'covers.orderHint') }}</p>
      <div class="covers-list">
        <button
          v-for="slot of choices"
          :key="slot"
          type="button"
          :data-cover="slot"
          :aria-pressed="isSelected(slot)"
          :disabled="!current && plan.order.length === 1 && isSelected(slot)"
          @click="choose(slot)"
        >
          <span
            class="thumbnail"
            :style="{ backgroundImage: 'var(--am-art-' + slot + ')' }"
          />
          <span
            v-if="isSelected(slot)"
            class="number"
            aria-hidden="true"
          >
            <Check v-if="current" />
            <template v-else>{{ plan.order.indexOf(slot) + 1 }}</template>
          </span>
          {{ t('covers.' + base + '.' + slot) }}
        </button>
      </div>
      <label
        v-if="base === 'haku'"
        class="wind-only"
      >
        <input
          v-model="plan.windOnly"
          type="checkbox"
          @change="persist"
        >
        {{ t('covers.windOnly') }}
      </label>
      <label
        v-if="base === 'tempest'"
        class="wind-only"
      >
        <input
          v-model="plan.lightPaper"
          type="checkbox"
          @change="persist"
        >
        {{ t('covers.lightPaper') }}
      </label>
      <footer>
        <button
          v-if="base === 'bijuu'"
          type="button"
          class="compare-trigger"
          @click="showBijuu(true)"
        >
          {{ t('experience.bijuu.compare') }}
        </button>
        <button
          v-if="galleryBase || base === 'bijuu'"
          type="button"
          class="effects-trigger"
          @click="showEffects"
        >
          {{ t('covers.gallery') }}
        </button>
        <button
          type="button"
          :disabled="!!current && !plan.pins[current.key]"
          @click="reset"
        >
          <RefreshLeft aria-hidden="true" />
          {{ t(current ? 'covers.follow' : 'covers.reset') }}
        </button>
        <button
          type="button"
          class="done"
          @click="menu?.hidePopover()"
        >
          {{ t('covers.done') }}
        </button>
      </footer>
    </div>
    <BijuuGallery
      v-if="base === 'bijuu'"
      ref="bijuuGallery"
    />
    <EffectGallery
      v-if="galleryBase && requestedGallery === galleryBase"
      :key="base"
      ref="gallery"
      :base="galleryBase"
    />
  </Teleport>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { Check, Close, Picture, RefreshLeft } from '@element-plus/icons-vue'
import { useI18n } from 'vue-i18n'
import BijuuGallery from './bijuuGallery.vue'
import { chapterSlot } from '../themeInteraction/bijuu'
import { useLayoutStore } from '@/store/layout'
import {
  availableSlots, coverHeading, coverRules, coverSelector, headingsIn, loadPlan, movedPins, planKey,
  readPlan, savePlan, titleLayoutRules, touchesHeading, type CoverTheme
} from './library'

const EffectGallery = defineAsyncComponent(() => import('./effectGallery.vue'))

const props = defineProps<{
  body: HTMLElement
  split: boolean
  theme: string
  base: CoverTheme
  fileId: string
  pathname: string
}>()
const { t } = useI18n()
const layout = useLayoutStore()
const key = computed(() => planKey(props.theme, props.fileId, props.pathname))
const choices = computed(() => availableSlots(props.base))
const plan = ref(loadPlan(key.value, props.base))
const headings = shallowRef<ReturnType<typeof headingsIn>>([])
const target = ref<string | null>(null)
const current = computed(() => headings.value.find(item => item.key === target.value))
const hover = shallowRef<HTMLElement>()
const placement = shallowRef({ top: '', right: '' })
const swap = ref<HTMLButtonElement>()
const menu = ref<HTMLElement>()
const galleryBase = computed(() => {
  const { base } = props
  return base === 'gear-fourth' || base === 'seven-gods' || base === 'xianni-moon' || base === 'dorothy' || base === 'monv' || base === 'youji' || base === 'six-paths' || base === 'madara' || base === 'tempest' || base === 'sand-bone' || base === 'twin-shi' || base === 'shi-yi' || base === 'huo-linger' || base === 'double-pupils' || base === 'huang-tiandi' || base === 'willow-god' || base === 'xianni-danxin' || base === 'berserk' ? base : null
})
const gallery = ref<InstanceType<typeof EffectGallery>>()
const requestedGallery = ref<typeof galleryBase.value>()
watch(galleryBase, () => { requestedGallery.value = undefined })
watch(gallery, dialog => dialog?.open(), { flush: 'post' })
const opened = ref(false)
const sheet = document.createElement('style')
const events = new AbortController()

const bijuuGallery = ref<InstanceType<typeof BijuuGallery>>()

function showBijuu(compare: boolean): void {
  const slot = current.value
    ? Number(getComputedStyle(current.value.element).getPropertyValue('--am-slot')) || 1
    : chapterSlot(props.body)
  menu.value?.hidePopover()
  bijuuGallery.value?.open(slot, compare)
}

function showEffects(): void {
  if (props.base === 'bijuu') {
    showBijuu(false)
    return
  }
  menu.value?.hidePopover()
  if (gallery.value) gallery.value.open()
  else requestedGallery.value = galleryBase.value
}

function persist(): void {
  savePlan(key.value, plan.value, !!props.pathname)
}

function isSelected(slot: number): boolean {
  const item = current.value
  if (!item) return plan.value.order.includes(slot)
  const { pins, order } = plan.value
  return slot === (pins[item.key] ?? order[headings.value.indexOf(item) % order.length])
}

function choose(slot: number): void {
  const { order, pins } = plan.value
  if (current.value) {
    pins[current.value.key] = slot
  } else if (!order.includes(slot)) {
    order.push(slot)
  } else if (order.length > 1) {
    order.splice(order.indexOf(slot), 1)
  }
  persist()
}

function reset(): void {
  if (current.value) delete plan.value.pins[current.value.key]
  else plan.value.order = readPlan(null, props.base).order
  persist()
}

function open(event: MouseEvent, element?: HTMLElement): void {
  const source = event.currentTarget
  if (!menu.value || !(source instanceof HTMLElement)) return
  if (opened.value) {
    menu.value.hidePopover()
    return
  }
  scan()
  target.value = headings.value.find(item => item.element === element)?.key ?? null
  const box = source.getBoundingClientRect()
  menu.value.style.right = Math.max(8, Math.min(window.innerWidth - box.right, window.innerWidth - 464)) + 'px'
  menu.value.showPopover({ source })
  const height = menu.value.offsetHeight
  const top = box.bottom + height + 14 <= window.innerHeight ? box.bottom + 6 : box.top - height - 6
  menu.value.style.top = Math.max(8, top) + 'px'
}

function onToggle(event: ToggleEvent): void {
  opened.value = event.newState === 'open'
  if (opened.value) menu.value?.querySelector('select')?.focus({ preventScroll: true })
  else hover.value = undefined
}

function leave(event: MouseEvent): void {
  if (event.relatedTarget instanceof Node && hover.value?.contains(event.relatedTarget)) return
  hover.value = undefined
}

function point(event: PointerEvent): void {
  if (opened.value || event.buttons || !(event.target instanceof Element) || swap.value?.contains(event.target)) return
  const item = event.target.closest<HTMLElement>(coverSelector)
  if (item === hover.value) return
  if (!item || !props.body.contains(item)) {
    hover.value = undefined
    return
  }
  const box = item.getBoundingClientRect()
  placement.value = { top: box.top + 7 + 'px', right: window.innerWidth - box.right + 7 + 'px' }
  hover.value = item
}

function scan(): void {
  const host = props.body.querySelector(props.split ? '.split-preview-pane' : '.editor-wrapper')
  const next = host ? headingsIn(host) : []
  const migrated = movedPins(headings.value, next, plan.value.pins)
  if (migrated) {
    plan.value.pins = migrated
    persist()
  }
  headings.value = next
  if (target.value && !current.value) menu.value?.hidePopover()
}

const observer = new MutationObserver(records => {
  if (records.some(touchesHeading)) scan()
})

watch(() => props.base === 'haku' && !!plan.value.windOnly, enabled => {
  props.body.toggleAttribute('data-haku-wind-only', enabled)
}, { immediate: true })
watch(key, persist)
watch(() => props.split, scan, { flush: 'post' })
const rules = computed(() => coverRules(plan.value, headings.value, props.base) + titleLayoutRules(props.base, headings.value))
defineExpose({ rules })
watch(rules, css => {
  sheet.textContent = `@scope (#${CSS.escape(props.body.id)}) { ${css} }`
}, { immediate: true })

// Chromium expands the embedded image URL for each heading and its pseudo-elements.
// Keep this screen-only optimization out of the exported cover rules and editable DOM.
watch([() => layout.themePickerOpen, headings], ([open, items], _, onCleanup) => {
  if (!open || items.length < 12) return
  const preview = document.createElement('style')
  preview.media = 'screen'
  const nearby = new Set<Element>()
  const update = () => {
    const visible = items.flatMap(({ element }, i) => nearby.has(element) ? [`:nth-child(${i + 1} of ${coverHeading})`] : [])
    const offscreen = visible.length ? `:not(${visible.join(',')})` : ''
    preview.textContent = `@scope (#${CSS.escape(props.body.id)}) { ${coverSelector}${offscreen} { --am-picture: none !important; } }`
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) nearby.add(entry.target)
      else nearby.delete(entry.target)
    }
    update()
  }, { rootMargin: '600px 0px' })
  update()
  sheet.after(preview)
  for (const { element } of items) observer.observe(element)
  onCleanup(() => {
    observer.disconnect()
    preview.remove()
  })
})

onMounted(() => {
  const { signal } = events
  document.head.append(sheet)
  scan()
  observer.observe(props.body, { childList: true, subtree: true, characterData: true })
  document.addEventListener('pointerover', point, { signal })
  document.addEventListener('scroll', () => { hover.value = undefined }, { capture: true, signal })
  window.addEventListener('storage', event => {
    if (event.key === key.value) plan.value = loadPlan(key.value, props.base)
  }, { signal })
})

onBeforeUnmount(() => {
  observer.disconnect()
  events.abort()
  props.body.removeAttribute('data-haku-wind-only')
  sheet.remove()
})
</script>

<style scoped>
.wind-only {
  display: flex;
  align-items: center;
  gap: 5px;
  margin: 10px 3px 0;
  cursor: pointer;
  accent-color: var(--themeColor);
}
button, select {
  font: inherit;
  color: inherit;
  background: transparent;
  border: none;
  border-radius: 5px;
  cursor: pointer;
  padding: 4px 7px;
}
button {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  gap: 5px;
}
button:enabled:hover, select:hover { background: var(--floatHoverColor); }
button:disabled { cursor: default; }
svg { width: 15px; height: 15px; }
.covers-trigger {
  font-size: 12px;
  color: var(--editorColor);
  opacity: var(--control-opacity, 0.75);
  pointer-events: auto;
}
.covers-trigger:hover, .covers-trigger[aria-expanded=true] { opacity: 1; }
@container (width < 580px) {
  .covers-trigger span { display: none; }
}
.covers-change {
  position: fixed;
  z-index: 100;
  font-size: 12px;
  background: #071328ba;
  color: #f5f9ff;
  border: 1px solid #ffffff40;
  backdrop-filter: blur(6px);
}
.covers-change:enabled:hover { background: #162b49; }
.covers-menu {
  position: fixed;
  inset: auto;
  margin: 0;
  width: min(448px, 100vw - 16px);
  max-height: calc(100vh - 16px);
  box-sizing: border-box;
  padding: 12px;
  border-radius: 12px;
  border: 1px solid var(--floatBorderColor);
  box-shadow: 0 12px 36px #0003;
  background: var(--floatBgColor);
  color: var(--editorColor);
  font-size: 13px;
  overflow: auto;
  overscroll-behavior: contain;
}
header, footer { display: flex; align-items: center; justify-content: space-between; }
footer:has(.compare-trigger) { flex-wrap: wrap; gap: 6px; }
.covers-list:has([data-cover="9"]) { grid-template-columns: repeat(3, minmax(0, 1fr)); }
select { max-width: 85%; font-weight: 600; text-overflow: ellipsis; }
option { background: var(--floatBgColor); color: var(--editorColor); }
p { margin: 6px 6px 10px; line-height: 1.55; opacity: 0.8; font-size: 12px; }
.covers-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; }
.covers-list button {
  position: relative;
  flex-direction: column;
  padding: 3px 3px 5px;
  border-radius: 7px;
  border: 1px solid var(--floatBorderColor);
  font-size: 12px;
}
.covers-list button[aria-pressed=true] {
  border-color: var(--themeColor);
  background: color-mix(in srgb, var(--themeColor) 10%, transparent);
}
.thumbnail {
  width: 100%;
  aspect-ratio: 3;
  border-radius: 4px;
  background-size: cover;
}
.number {
  position: absolute;
  top: 7px;
  right: 7px;
  width: 19px;
  height: 19px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: var(--editorBgColor);
  background: var(--themeColor);
  font-weight: 700;
}
footer { margin-top: 10px; }
footer button:disabled { opacity: 0.5; }
footer .done { padding: 5px 15px; background: var(--themeColor); color: var(--editorBgColor); }
footer .done:enabled:hover { background: color-mix(in srgb, var(--themeColor) 90%, var(--editorColor)); }
</style>
