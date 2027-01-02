<template>
  <Teleport
    to="body"
    :disabled="!fullscreen"
  >
    <section
      v-show="visible || fullscreen"
      ref="readerRef"
      class="image-reader"
      :class="{
        'is-fullscreen': fullscreen,
        'image-inactive': !active && !fullscreen
      }"
      :role="fullscreen ? 'dialog' : 'region'"
      :aria-modal="fullscreen ? 'true' : undefined"
      :aria-label="file.filename"
      :aria-busy="loading"
      @pointermove="onReaderPointerMove"
    >
      <div
        class="iv-toolbar"
        :class="{ 'is-hidden': fullscreen && toolbarHidden }"
        role="toolbar"
        :aria-label="t('imageViewer.toolbar')"
      >
        <div class="iv-cluster iv-navigation">
          <el-tooltip
            :content="`${t('imageViewer.previous')}  ←`"
            v-bind="tooltipProps"
          >
            <button
              type="button"
              class="iv-button iv-prev"
              :disabled="!canNavigate || navigating"
              :aria-label="t('imageViewer.previous')"
              @click="navigateBy(-1)"
            >
              <ArrowLeft />
            </button>
          </el-tooltip>
          <span
            class="iv-index"
            aria-live="polite"
          >{{ positionLabel }}</span>
          <el-tooltip
            :content="`${t('imageViewer.next')}  →`"
            v-bind="tooltipProps"
          >
            <button
              type="button"
              class="iv-button iv-next"
              :disabled="!canNavigate || navigating"
              :aria-label="t('imageViewer.next')"
              @click="navigateBy(1)"
            >
              <ArrowRight />
            </button>
          </el-tooltip>
        </div>

        <div class="iv-cluster iv-transform">
          <el-tooltip
            :content="`${t('editor.mediaViewer.zoomOut')}  −`"
            v-bind="tooltipProps"
          >
            <button
              type="button"
              class="iv-button iv-smaller"
              :disabled="!ready || viewport.scale <= minScale + 1e-4"
              :aria-label="t('editor.mediaViewer.zoomOut')"
              @click="stepZoom(-1)"
            >
              <ZoomOut />
            </button>
          </el-tooltip>
          <el-tooltip
            :content="`${t('editor.mediaViewer.actualSize')}  1`"
            v-bind="tooltipProps"
          >
            <button
              type="button"
              class="iv-button iv-percent"
              :disabled="!ready"
              :aria-label="t('editor.mediaViewer.actualSize')"
              @click="setActualSize()"
            >
              {{ zoomLabel }}
            </button>
          </el-tooltip>
          <el-tooltip
            :content="`${t('editor.mediaViewer.zoomIn')}  +`"
            v-bind="tooltipProps"
          >
            <button
              type="button"
              class="iv-button iv-larger"
              :disabled="!ready || viewport.scale >= IMAGE_MAX_SCALE - 1e-4"
              :aria-label="t('editor.mediaViewer.zoomIn')"
              @click="stepZoom(1)"
            >
              <ZoomIn />
            </button>
          </el-tooltip>
          <span
            class="iv-divider"
            aria-hidden="true"
          />
          <el-tooltip
            :content="`${t('editor.mediaViewer.actualSize')}  1`"
            v-bind="tooltipProps"
          >
            <button
              type="button"
              class="iv-button iv-ratio"
              :disabled="!ready"
              :aria-pressed="ready && !viewport.fit && actualSizeActive"
              :aria-label="t('editor.mediaViewer.actualSize')"
              @click="setActualSize()"
            >
              1:1
            </button>
          </el-tooltip>
          <el-tooltip
            :content="`${t('imageViewer.fitWindow')}  0`"
            v-bind="tooltipProps"
          >
            <button
              type="button"
              class="iv-button iv-fit"
              :disabled="!ready"
              :aria-pressed="ready && viewport.fit"
              :aria-label="t('imageViewer.fitWindow')"
              @click="resetFit()"
            >
              <FullScreen />
              <span>{{ t('imageViewer.fitWindow') }}</span>
            </button>
          </el-tooltip>
          <span
            class="iv-divider"
            aria-hidden="true"
          />
          <el-tooltip
            :content="`${t('imageViewer.rotateClockwise')}  R`"
            v-bind="tooltipProps"
          >
            <button
              type="button"
              class="iv-button iv-rotate"
              :disabled="!ready"
              :aria-label="t('imageViewer.rotateClockwise')"
              @click="rotate()"
            >
              <RefreshRight />
            </button>
          </el-tooltip>
        </div>

        <div class="iv-cluster iv-utils">
          <el-tooltip
            :content="copied ? t('editor.mediaViewer.copied') : `${t('editor.mediaViewer.copyImage')}  ${copyShortcut}`"
            v-bind="tooltipProps"
          >
            <button
              type="button"
              class="iv-button iv-copy"
              :class="{ 'is-done': copied }"
              :disabled="!ready || copying"
              :aria-label="copied ? t('editor.mediaViewer.copied') : t('editor.mediaViewer.copyImage')"
              @click="copyOriginalImage()"
            >
              <Check v-if="copied" />
              <DocumentCopy v-else />
              <span>{{ copied ? t('imageViewer.copied') : t('editor.mediaViewer.copyImage') }}</span>
            </button>
          </el-tooltip>
          <span
            class="iv-divider"
            aria-hidden="true"
          />
          <el-tooltip
            :content="fullscreen ? `${t('imageViewer.exitFullscreen')}  Esc` : `${t('imageViewer.fullscreen')}  F`"
            v-bind="tooltipProps"
          >
            <button
              type="button"
              class="iv-button iv-full"
              :aria-pressed="fullscreen"
              :aria-label="fullscreen ? t('imageViewer.exitFullscreen') : t('imageViewer.fullscreen')"
              @click="setFullscreen(!fullscreen)"
            >
              <svg
                v-if="fullscreen"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M9 4v5H4m16 0h-5V4M4 15h5v5m6 0v-5h5M4 4l5 5m6 0 5-5M4 20l5-5m6 0 5 5" />
              </svg>
              <svg
                v-else
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M8.5 3.5h-5v5m12-5h5v5m0 7v5h-5m-7 0h-5v-5" />
                <path d="m4 4 5.2 5.2M20 4l-5.2 5.2M20 20l-5.2-5.2M4 20l5.2-5.2" />
              </svg>
            </button>
          </el-tooltip>
        </div>
      </div>

      <div
        ref="stageRef"
        class="iv-stage"
        tabindex="0"
        :aria-label="t('imageViewer.stageHint')"
        @wheel.prevent="onWheel"
        @contextmenu="showContextMenu"
      >
        <img
          v-if="imageUrl && !error"
          ref="photoRef"
          :src="imageUrl"
          :alt="file.filename"
          class="iv-photo"
          :class="{
            checker: transparent && ready,
            pan: ready && canPan,
            moving: dragging,
            original: ready && actualSizeActive && !viewport.fit,
            'is-ready': ready
          }"
          :style="photoStyle"
          draggable="false"
          @load="onImageLoad"
          @error="onImageError"
          @dblclick="onDoubleClick"
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
          @pointercancel="onPointerUp"
          @lostpointercapture="onPointerUp"
        >

        <div
          v-if="error || showLoadingState"
          class="iv-state"
          role="status"
        >
          <div class="iv-message">
            <image-icon />
            <strong>{{ file.filename }}</strong>
            <p>{{ error ? t('imageViewer.' + error) : t('imageViewer.opening') }}</p>
            <div
              v-if="error"
              class="iv-actions"
            >
              <button
                type="button"
                @click="reload()"
              >
                {{ t('largeFile.retry') }}
              </button>
              <button
                type="button"
                @click="revealInFolder()"
              >
                {{ t('contextMenu.tabs.showInFolder') }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <span
        class="visually-hidden"
        role="status"
        aria-live="polite"
      >{{ copied ? t('editor.mediaViewer.copied') : '' }}</span>
    </section>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  DocumentCopy,
  FullScreen,
  RefreshRight,
  ZoomIn,
  ZoomOut
} from '@element-plus/icons-vue'
import type { IFileState } from '@shared/types/files'
import {
  imageFormatLabel,
  isTransparentImagePath,
  type ImageMetadata
} from '@shared/imageViewer'
import ImageIcon from '../imageIcon.vue'
import {
  IMAGE_MAX_SCALE,
  IMAGE_ZOOM_STEP,
  clampPanOffset,
  createInitialImageViewport,
  doubleClickZoomTarget,
  formatZoomPercent,
  isActualSizeScale,
  resolveImageViewport,
  rotateClockwise,
  wheelDeltaToZoomFactor,
  zoomImageAtPoint,
  type ImageDimensions,
  type ImageViewportState
} from './imageViewerTransform'
import { copyImageToClipboard, rasterizeImage } from '@/util/clipboard'
import { popupContextMenu } from '@/contextMenu/popupMenu'
import notice from '@/services/notification'
import bus from '@/bus'
import { isMac } from '@/util'

const TOOLBAR_HIDE_DELAY_MS = 2400
const COPIED_FEEDBACK_MS = 2400
const LOADING_STATE_DELAY_MS = 140

const props = defineProps<{
  file: IFileState
  active: boolean
  visible: boolean
}>()

const emit = defineEmits<{
  metadata: [id: string, meta: ImageMetadata]
}>()

const { t } = useI18n()
const ipc = window.electron.ipcRenderer

const readerRef = ref<HTMLElement | null>(null)
const stageRef = ref<HTMLElement | null>(null)
const photoRef = ref<HTMLImageElement | null>(null)

const imageUrl = ref('')
const error = ref<'missing' | 'invalid'>()
const loading = ref(false)
const showLoadingState = ref(false)
const ready = ref(false)
const naturalWidth = ref(0)
const naturalHeight = ref(0)
const stageWidth = ref(0)
const stageHeight = ref(0)
const sizeBytes = ref<number | null>(null)
const format = ref('')

const siblings = shallowRef<string[]>([])
const siblingIndex = ref(-1)
const navigating = ref(false)

const viewport = ref<ImageViewportState>(createInitialImageViewport())
const minScale = ref(0.05)
const canPan = ref(false)
const dragging = ref(false)
const fullscreen = ref(false)
const toolbarHidden = ref(false)
const copying = ref(false)
const copied = ref(false)

let openGeneration = 0
let siblingGeneration = 0
let copyRequest = 0
let activePointer: { id: number; originX: number; originY: number } | null = null
let hideToolbarTimer: ReturnType<typeof setTimeout> | undefined
let copiedTimer: ReturnType<typeof setTimeout> | undefined
let loadingTimer: ReturnType<typeof setTimeout> | undefined
let stageObserver: ResizeObserver | null = null
let restoreFocusTo: HTMLElement | null = null

const tooltipProps = {
  effect: 'dark',
  placement: 'bottom',
  zIndex: 13005,
  showAfter: 250,
  hideAfter: 0
} as const

const copyShortcut = isMac ? '⌘C' : 'Ctrl+C'
const transparent = computed(() => isTransparentImagePath(props.file.pathname))
const actualSizeActive = computed(() => isActualSizeScale(viewport.value.scale))
const zoomLabel = computed(() => (ready.value ? formatZoomPercent(viewport.value.scale) : '—'))

const canNavigate = computed(() => {
  if (siblings.value.length > 1) return true
  return siblings.value.length === 1 && siblingIndex.value === -1
})

const positionLabel = computed(() => {
  const total = siblings.value.length
  if (total === 0) return '1 / 1'
  if (siblingIndex.value >= 0) return `${siblingIndex.value + 1} / ${total}`
  return `— / ${total}`
})

const photoStyle = computed(() => {
  if (!ready.value || naturalWidth.value <= 0 || naturalHeight.value <= 0) {
    return { visibility: 'hidden' as const }
  }
  const { scale, tx, ty, angle } = viewport.value
  return {
    width: `${naturalWidth.value * scale}px`,
    height: `${naturalHeight.value * scale}px`,
    transform: `translate(-50%, -50%) translate(${tx}px, ${ty}px) rotate(${angle}deg)`
  }
})

function currentDims(): ImageDimensions {
  return {
    naturalWidth: naturalWidth.value,
    naturalHeight: naturalHeight.value,
    stageWidth: stageWidth.value,
    stageHeight: stageHeight.value,
    fullscreen: fullscreen.value
  }
}

function publishMetadata(): void {
  emit('metadata', props.file.id, {
    format: format.value || imageFormatLabel(props.file.pathname),
    width: ready.value && naturalWidth.value > 0 ? naturalWidth.value : null,
    height: ready.value && naturalHeight.value > 0 ? naturalHeight.value : null,
    sizeBytes: sizeBytes.value
  })
}

function syncLayout(): void {
  if (!ready.value || stageWidth.value <= 0 || stageHeight.value <= 0) return
  const resolved = resolveImageViewport(viewport.value, currentDims())
  viewport.value = resolved.state
  minScale.value = resolved.minScale
  canPan.value = resolved.canPan
}

function measureStage(): void {
  const stage = stageRef.value
  if (!stage) return
  const width = stage.clientWidth
  const height = stage.clientHeight
  // Hidden tabs report 0×0; keep the saved zoom and pan intact until visible again.
  if (width <= 0 || height <= 0) return
  if (width !== stageWidth.value || height !== stageHeight.value) {
    stageWidth.value = width
    stageHeight.value = height
    syncLayout()
  }
}

function scheduleToolbarHide(): void {
  clearTimeout(hideToolbarTimer)
  toolbarHidden.value = false
  if (fullscreen.value) {
    hideToolbarTimer = setTimeout(() => {
      toolbarHidden.value = true
    }, TOOLBAR_HIDE_DELAY_MS)
  }
}

function onReaderPointerMove(): void {
  if (fullscreen.value) scheduleToolbarHide()
}

function applyZoom(targetScale: number, anchor?: { clientX: number; clientY: number }): void {
  if (!ready.value) return
  measureStage()
  let anchorX = 0
  let anchorY = 0
  if (anchor && stageRef.value) {
    const rect = stageRef.value.getBoundingClientRect()
    anchorX = anchor.clientX - rect.left - rect.width / 2
    anchorY = anchor.clientY - rect.top - rect.height / 2
  }
  viewport.value = zoomImageAtPoint(viewport.value, targetScale, anchorX, anchorY, currentDims())
  syncLayout()
}

function stepZoom(direction: 1 | -1): void {
  if (!ready.value) return
  const factor = direction > 0 ? IMAGE_ZOOM_STEP : 1 / IMAGE_ZOOM_STEP
  applyZoom(viewport.value.scale * factor)
  if (fullscreen.value) scheduleToolbarHide()
}

function resetFit(): void {
  if (!ready.value) return
  viewport.value = { ...viewport.value, fit: true, tx: 0, ty: 0 }
  syncLayout()
  if (fullscreen.value) scheduleToolbarHide()
}

function setActualSize(anchor?: { clientX: number; clientY: number }): void {
  if (!ready.value) return
  if (!anchor) {
    viewport.value = { ...viewport.value, tx: 0, ty: 0 }
  }
  applyZoom(1, anchor)
  if (fullscreen.value) scheduleToolbarHide()
}

function rotate(): void {
  if (!ready.value) return
  viewport.value = {
    ...viewport.value,
    angle: rotateClockwise(viewport.value.angle),
    tx: 0,
    ty: 0
  }
  syncLayout()
  if (fullscreen.value) scheduleToolbarHide()
}

function setFullscreen(next: boolean): void {
  if (fullscreen.value === next) return
  if (next) {
    restoreFocusTo = document.activeElement instanceof HTMLElement ? document.activeElement : null
  }
  fullscreen.value = next
  clearTimeout(hideToolbarTimer)
  toolbarHidden.value = false
  void nextTick(() => {
    measureStage()
    syncLayout()
    if (next) {
      scheduleToolbarHide()
      stageRef.value?.focus({ preventScroll: true })
    } else if (restoreFocusTo?.isConnected) {
      restoreFocusTo.focus({ preventScroll: true })
      restoreFocusTo = null
    }
  })
}

function onWheel(event: WheelEvent): void {
  if (!ready.value || !event.deltaY) return
  const factor = wheelDeltaToZoomFactor(event.deltaY, event.deltaMode, event.ctrlKey)
  applyZoom(viewport.value.scale * factor, event)
}

function onDoubleClick(event: MouseEvent): void {
  if (!ready.value) return
  const target = doubleClickZoomTarget(viewport.value)
  if (target === 'fit') resetFit()
  else applyZoom(target, event)
}

function onPointerDown(event: PointerEvent): void {
  if (event.button !== 0 || !ready.value || !canPan.value) return
  const el = photoRef.value
  if (!el) return
  event.preventDefault()
  activePointer = {
    id: event.pointerId,
    originX: event.clientX - viewport.value.tx,
    originY: event.clientY - viewport.value.ty
  }
  dragging.value = true
  el.setPointerCapture(event.pointerId)
}

function onPointerMove(event: PointerEvent): void {
  if (!activePointer || activePointer.id !== event.pointerId) return
  const clamped = clampPanOffset(
    event.clientX - activePointer.originX,
    event.clientY - activePointer.originY,
    viewport.value.scale,
    viewport.value.angle,
    currentDims()
  )
  viewport.value = {
    ...viewport.value,
    tx: clamped.tx,
    ty: clamped.ty
  }
}

function onPointerUp(event: PointerEvent): void {
  if (!activePointer || activePointer.id !== event.pointerId) return
  activePointer = null
  dragging.value = false
}

async function loadSiblings(): Promise<void> {
  const request = ++siblingGeneration
  const pathname = props.file.pathname
  if (!pathname) {
    siblings.value = []
    siblingIndex.value = -1
    return
  }
  try {
    const result = await ipc.invoke('mt::image::siblings', props.file.id)
    if (request !== siblingGeneration || props.file.pathname !== pathname) return
    siblings.value = result.files
    siblingIndex.value = result.index
  } catch {
    if (request === siblingGeneration) {
      siblings.value = []
      siblingIndex.value = -1
    }
  }
}

function findCachedSiblingIndex(pathname: string): number {
  const name = window.path.basename(pathname)
  const exact = siblings.value.indexOf(name)
  if (exact !== -1) return exact
  const lower = name.toLowerCase()
  return siblings.value.findIndex(item => item.toLowerCase() === lower)
}

async function reload(preserveViewport = false): Promise<void> {
  const request = ++openGeneration
  clearTimeout(loadingTimer)
  loading.value = true
  showLoadingState.value = false
  error.value = undefined
  if (!preserveViewport) {
    imageUrl.value = ''
    ready.value = false
    naturalWidth.value = 0
    naturalHeight.value = 0
    viewport.value = createInitialImageViewport()
    canPan.value = false
  }
  sizeBytes.value = null
  format.value = imageFormatLabel(props.file.pathname)
  publishMetadata()
  loadingTimer = setTimeout(() => {
    if (request === openGeneration && loading.value && !ready.value && !error.value) {
      showLoadingState.value = true
    }
  }, LOADING_STATE_DELAY_MS)
  try {
    const result = await ipc.invoke('mt::image::open', props.file.id)
    if (request !== openGeneration) return
    if ('error' in result) {
      clearTimeout(loadingTimer)
      loading.value = false
      showLoadingState.value = false
      ready.value = false
      imageUrl.value = ''
      error.value = result.error
      publishMetadata()
      return
    }
    sizeBytes.value = result.sizeBytes
    format.value = result.format || imageFormatLabel(props.file.pathname)
    imageUrl.value = result.url
    publishMetadata()
  } catch {
    if (request === openGeneration) {
      clearTimeout(loadingTimer)
      loading.value = false
      showLoadingState.value = false
      ready.value = false
      imageUrl.value = ''
      error.value = 'invalid'
      publishMetadata()
    }
  }
}

function onImageLoad(event: Event): void {
  const img = event.target as HTMLImageElement | null
  if (!img || img !== photoRef.value) return
  clearTimeout(loadingTimer)
  loading.value = false
  showLoadingState.value = false
  error.value = undefined
  naturalWidth.value = img.naturalWidth || img.clientWidth || 300
  naturalHeight.value = img.naturalHeight || img.clientHeight || 150
  ready.value = true
  measureStage()
  syncLayout()
  publishMetadata()
}

function onImageError(event: Event): void {
  const img = event.target as HTMLImageElement | null
  if (!imageUrl.value || (img && img.getAttribute('src') !== imageUrl.value)) return
  clearTimeout(loadingTimer)
  loading.value = false
  showLoadingState.value = false
  ready.value = false
  naturalWidth.value = 0
  naturalHeight.value = 0
  error.value = 'invalid'
  publishMetadata()
}

async function navigateBy(delta: 1 | -1): Promise<void> {
  if (navigating.value) return
  if (siblings.value.length === 0) await loadSiblings()
  const files = siblings.value
  if (files.length === 0) return
  if (files.length === 1 && siblingIndex.value !== -1) return

  let targetIndex: number
  if (siblingIndex.value === -1) {
    targetIndex = delta > 0 ? 0 : files.length - 1
  } else {
    targetIndex = (siblingIndex.value + delta + files.length) % files.length
  }
  const targetName = files[targetIndex]
  if (!targetName) return

  navigating.value = true
  if (fullscreen.value) scheduleToolbarHide()
  try {
    const result = await ipc.invoke('mt::image::navigate', props.file.id, targetName)
    if (result.status === 'missing' || result.status === 'invalid') {
      await loadSiblings()
    } else if (result.status === 'switched' && fullscreen.value) {
      setFullscreen(false)
    }
  } finally {
    navigating.value = false
  }
}

function bytesToDataUrl(bytes: Uint8Array, mime: string): string {
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000))
  }
  return `data:${mime};base64,${btoa(binary)}`
}

async function decodeImageAsPng(bytes: Uint8Array, mime: string): Promise<Uint8Array> {
  if (mime === 'image/png') return bytes
  if (mime === 'image/svg+xml') {
    return rasterizeImage(bytesToDataUrl(bytes, mime), 'image/png')
  }
  const blob = new Blob([new Uint8Array(bytes)], { type: mime })
  try {
    return await rasterizeImage(blob, 'image/png')
  } catch {
    // Some decoders (e.g. ICO) are supported by HTMLImageElement even when createImageBitmap rejects them.
    return rasterizeImage(bytesToDataUrl(bytes, mime), 'image/png')
  }
}

async function copyOriginalImage(): Promise<void> {
  if (!ready.value || copying.value) return
  const request = ++copyRequest
  const documentId = props.file.id
  const isCurrent = () => request === copyRequest && props.file.id === documentId
  copying.value = true

  try {
    const written = await copyImageToClipboard(
      async() => {
        const result = await ipc.invoke('mt::image::read-bytes', documentId)
        if (!result.ok) throw new Error(result.error)
        return decodeImageAsPng(new Uint8Array(result.data), result.mime)
      },
      undefined,
      isCurrent
    )
    if (!isCurrent()) return
    if (!written) throw new Error('The clipboard rejected the image')

    copied.value = true
    clearTimeout(copiedTimer)
    copiedTimer = setTimeout(() => {
      copied.value = false
    }, COPIED_FEEDBACK_MS)
  } catch (err) {
    if (!isCurrent()) return
    const detail = err instanceof Error ? err.message : String(err)
    notice
      .notify({
        type: 'error',
        message: t('editor.mediaViewer.copyFailed', { error: detail })
      })
      .catch(() => {})
  } finally {
    if (isCurrent()) copying.value = false
  }
}

function revealInFolder(): void {
  if (props.file.pathname) window.electron.shell.showItemInFolder(props.file.pathname)
}

function showContextMenu(event: MouseEvent): void {
  event.preventDefault()
  event.stopPropagation()
  popupContextMenu([
    {
      label: t('editor.mediaViewer.copyImage'),
      enabled: ready.value && !copying.value,
      click: () => { void copyOriginalImage() }
    },
    { type: 'separator' },
    {
      label: t('editor.mediaViewer.actualSize'),
      enabled: ready.value,
      click: () => setActualSize()
    },
    {
      label: t('imageViewer.fitWindow'),
      enabled: ready.value,
      click: () => resetFit()
    },
    {
      label: t('imageViewer.rotateClockwise'),
      enabled: ready.value,
      click: () => rotate()
    },
    {
      label: fullscreen.value ? t('imageViewer.exitFullscreen') : t('imageViewer.fullscreen'),
      click: () => setFullscreen(!fullscreen.value)
    },
    { type: 'separator' },
    {
      label: t('contextMenu.tabs.showInFolder'),
      enabled: !!props.file.pathname,
      click: revealInFolder
    }
  ], { x: event.clientX, y: event.clientY })
}

function hasCompetingOverlay(): boolean {
  const overlays = document.querySelectorAll(
    'dialog[open], [role="dialog"], [role="alertdialog"], [role="menu"], :popover-open:not([role="tooltip"]), ' +
    '.application-menubar [aria-expanded="true"], .search-bar:not(.search-bar-slide-leave-active)'
  )
  return Array.from(overlays).some(element => {
    if (element === readerRef.value || readerRef.value?.contains(element)) return false
    return element.checkVisibility({ visibilityProperty: true })
  })
}

function isCompetingFocusTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  if (target.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""]')) return true
  if (target.closest('.application-menubar, [role="menu"], [role="menubar"], [role="separator"], [role="scrollbar"]')) return true
  return false
}

function onKeydown(event: KeyboardEvent): void {
  if (!props.active && !fullscreen.value) return
  if (event.isComposing || event.keyCode === 229 || event.altKey) return
  if (hasCompetingOverlay()) return
  if (!fullscreen.value && isCompetingFocusTarget(event.target)) return

  const key = event.key.toLowerCase()
  const cmd = event.ctrlKey || event.metaKey

  if (key === 'escape') {
    if (fullscreen.value) {
      event.preventDefault()
      event.stopPropagation()
      setFullscreen(false)
    } else if (ready.value && !viewport.value.fit) {
      event.preventDefault()
      event.stopPropagation()
      resetFit()
    }
    return
  }

  if (cmd && key === 'c' && !event.shiftKey) {
    if (window.getSelection()?.toString()) return
    if (ready.value) {
      event.preventDefault()
      event.stopPropagation()
      void copyOriginalImage()
    }
    return
  }

  if (cmd && !['+', '=', '-', '0', '1'].includes(key)) return

  switch (key) {
    case 'arrowleft':
      event.preventDefault()
      event.stopPropagation()
      void navigateBy(-1)
      break
    case 'arrowright':
      event.preventDefault()
      event.stopPropagation()
      void navigateBy(1)
      break
    case '+':
    case '=':
      event.preventDefault()
      event.stopPropagation()
      stepZoom(1)
      break
    case '-':
      event.preventDefault()
      event.stopPropagation()
      stepZoom(-1)
      break
    case '0':
      event.preventDefault()
      event.stopPropagation()
      resetFit()
      break
    case '1':
      event.preventDefault()
      event.stopPropagation()
      setActualSize()
      break
    case 'r':
      if (!cmd) {
        event.preventDefault()
        event.stopPropagation()
        rotate()
      }
      break
    case 'f':
      if (!cmd) {
        event.preventDefault()
        event.stopPropagation()
        setFullscreen(!fullscreen.value)
      }
      break
    default:
      break
  }
}

function onBusCopy(): void {
  if (!props.active && !fullscreen.value) return
  if (window.getSelection()?.toString()) return
  if (ready.value) void copyOriginalImage()
}

watch(
  () => props.file.pathname,
  (pathname, previous) => {
    ++copyRequest
    clearTimeout(copiedTimer)
    copied.value = false
    copying.value = false
    const sameDir = !!pathname && !!previous && window.path.dirname(pathname) === window.path.dirname(previous)
    const cachedIndex = sameDir ? findCachedSiblingIndex(pathname) : -1
    if (cachedIndex !== -1) {
      siblingIndex.value = cachedIndex
    } else {
      void loadSiblings()
    }
    void reload(false)
  },
  { immediate: true }
)

watch(
  () => props.file.imageRevision,
  (revision, previous) => {
    if (revision === previous) return
    void loadSiblings()
    void reload(ready.value)
  }
)

watch(
  () => props.active,
  active => {
    if (!active && fullscreen.value) setFullscreen(false)
    if (active) {
      publishMetadata()
      void nextTick(() => {
        measureStage()
        syncLayout()
      })
    }
  }
)

onMounted(() => {
  stageObserver = new ResizeObserver(measureStage)
  if (stageRef.value) stageObserver.observe(stageRef.value)
  document.addEventListener('keydown', onKeydown, true)
  bus.on('copy', onBusCopy)
  measureStage()
  publishMetadata()
})

onBeforeUnmount(() => {
  openGeneration++
  siblingGeneration++
  copyRequest++
  clearTimeout(hideToolbarTimer)
  clearTimeout(copiedTimer)
  clearTimeout(loadingTimer)
  stageObserver?.disconnect()
  stageObserver = null
  document.removeEventListener('keydown', onKeydown, true)
  bus.off('copy', onBusCopy)
  fullscreen.value = false
})
</script>

<style scoped>
.image-reader {
  --iv-ink: color-mix(in srgb, var(--editorColor) 86%, var(--editorBgColor));
  --iv-subtle: color-mix(in srgb, var(--editorColor) 76%, var(--editorBgColor));
  --iv-rule: color-mix(in srgb, var(--editorColor) 13%, transparent);
  --iv-edge: color-mix(in srgb, var(--editorColor) 9%, transparent);
  --iv-fill: color-mix(in srgb, var(--themeColor) 10%, transparent);
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
  isolation: isolate;
  color: var(--iv-ink);
  background: var(--editorBgColor);
  user-select: none;
  font-size: 13px;
  -webkit-app-region: no-drag;
  container-type: inline-size;
  container-name: photo-reader;
}

.iv-toolbar {
  height: 42px;
  flex: none;
  box-sizing: border-box;
  display: grid;
  grid-template-columns: minmax(max-content, 1fr) max-content minmax(max-content, 1fr);
  align-items: center;
  padding: 0 12px;
  gap: 6px;
  color: var(--iv-ink);
  position: relative;
  z-index: 3;
  background: var(--editorBgColor);
  border-bottom: 1px solid var(--iv-edge);
  font-variant-numeric: tabular-nums;
}

.iv-cluster {
  display: flex;
  gap: 3px;
  align-items: center;
}

.iv-navigation {
  justify-self: start;
}

.iv-transform {
  justify-self: center;
}

.iv-utils {
  justify-self: end;
}

.iv-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  gap: 5px;
  height: 29px;
  min-width: 30px;
  padding: 0 6px;
  border: 0;
  border-radius: 5px;
  box-sizing: border-box;
  color: inherit;
  cursor: pointer;
  background: transparent;
  font: inherit;
  line-height: 1;
  white-space: nowrap;
  outline: none;
}

.iv-button:focus-visible {
  outline: 1.5px solid var(--themeColor);
  outline-offset: -1px;
}

.iv-button > svg {
  width: 17px;
  height: 17px;
  flex: none;
}

.iv-navigation .iv-button > svg,
.iv-fit > svg,
.iv-full > svg,
.iv-copy > svg {
  width: 16px;
  height: 16px;
}

.iv-index {
  min-width: 43px;
  text-align: center;
  font-size: 12.5px;
  white-space: nowrap;
  font-weight: 500;
}

.iv-divider {
  display: block;
  width: 1px;
  height: 16px;
  background: var(--iv-rule);
  margin-inline: 6px;
}

.iv-button:not(:disabled):hover {
  background: var(--iv-fill);
  color: var(--themeColor);
}

.iv-button:not(:disabled):active {
  background: var(--themeColor20);
}

.iv-button[aria-pressed='true'],
.iv-button.is-done {
  background: var(--iv-fill);
  color: var(--themeColor);
}

.iv-button:disabled {
  opacity: 0.35;
  cursor: default;
}

.iv-percent {
  font-weight: 500;
  min-width: 45px;
  font-size: 13px;
  padding: 0 2px;
}

.iv-ratio {
  font-weight: 500;
  min-width: 33px;
  font-size: 13px;
}

.iv-fit,
.iv-copy {
  padding: 0 9px;
  font-size: 12.5px;
}

.iv-stage {
  position: relative;
  overflow: hidden;
  flex: 1;
  min-width: 0;
  min-height: 0;
  outline: 0;
  touch-action: none;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--editorBgColor);
}

.iv-photo {
  position: absolute;
  left: 50%;
  top: 50%;
  max-height: none;
  max-width: none;
  display: block;
  opacity: 0;
  cursor: zoom-in;
  border-radius: 0;
  box-shadow: 0 0 0 1px var(--iv-edge), 0 3px 13px #1726200b;
  transform-origin: center center;
  -webkit-user-drag: none;
  user-select: none;
}

.iv-photo.is-ready {
  opacity: 1;
}

.iv-photo.checker {
  background-color: var(--editorBgColor);
  background-image: conic-gradient(
    var(--iv-edge) 25%,
    transparent 0 50%,
    var(--iv-edge) 0 75%,
    transparent 0
  );
  background-size: 20px 20px;
}

.iv-photo.pan {
  cursor: grab;
}

.iv-photo.moving {
  cursor: grabbing;
}

.iv-photo.original:not(.pan) {
  cursor: zoom-out;
}

.iv-state {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: var(--editorBgColor);
  overflow: auto;
}

.iv-message {
  width: min(340px, 86%);
  text-align: center;
  padding: 24px 0;
  font-size: 14px;
}

.iv-message :deep(.image-icon) {
  width: 44px;
  height: 44px;
  margin: 0 auto;
}

.iv-message strong {
  display: block;
  overflow-wrap: anywhere;
  margin: 12px 0 6px;
  font-weight: 600;
}

.iv-message p {
  margin: 0;
  font-size: 13px;
  color: var(--iv-subtle);
  line-height: 1.6;
}

.iv-actions {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 18px;
}

.iv-actions button {
  background: transparent;
  color: inherit;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font: inherit;
  font-size: 13px;
  padding: 7px 14px;
  cursor: pointer;
  border: 1px solid var(--editorColor10);
  border-radius: 5px;
}

.iv-actions button:hover {
  background: var(--floatHoverColor);
}

.iv-actions button:first-child {
  color: var(--themeColor);
  background: color-mix(in srgb, var(--themeColor) 10%, transparent);
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

/* Fullscreen in-window dark overlay matching the confirmed prototype */
.image-reader.is-fullscreen {
  position: fixed;
  inset: 0;
  z-index: 12000;
  background: #141516;
  color: #efefef;
  --iv-ink: #efefef;
  --iv-subtle: #c8c8c8;
  --iv-rule: #ffffff33;
  --iv-edge: #ffffff1f;
  --iv-fill: #ffffff24;
  --themeColor: #ffffff;
  --themeColor20: #ffffff33;
}

.image-reader.is-fullscreen .iv-stage {
  background: #141516;
}

.image-reader.is-fullscreen .iv-toolbar {
  position: absolute;
  left: 50%;
  top: 22px;
  transform: translateX(-50%);
  width: max-content;
  display: flex;
  height: 39px;
  gap: 8px;
  padding: 4px 6px;
  background: #0009;
  border: 1px solid #fff2;
  border-radius: 6px;
  color: #efefef;
  transition: opacity 0.15s;
}

.image-reader.is-fullscreen .iv-toolbar.is-hidden:not(:hover, :focus-visible, :focus-within) {
  opacity: 0;
  pointer-events: none;
}

.image-reader.is-fullscreen .iv-full[aria-pressed='true'] {
  background: transparent;
}

.image-reader.is-fullscreen .iv-copy > span,
.image-reader.is-fullscreen .iv-fit > span {
  display: none;
}

.image-reader.is-fullscreen .iv-button {
  font-size: 12px;
}

.image-reader.is-fullscreen .iv-button > svg {
  width: 16px;
  height: 16px;
}

.image-reader.is-fullscreen .iv-photo {
  box-shadow: none;
}

.image-reader.is-fullscreen .iv-photo.checker {
  background-color: #202224;
}

@container photo-reader (max-width: 800px) {
  .iv-toolbar {
    padding-inline: 6px;
  }
  .iv-copy > span,
  .iv-fit > span {
    display: none;
  }
  .iv-fit,
  .iv-copy {
    padding-inline: 6px;
  }
  .iv-divider {
    margin-inline: 3px;
  }
}

@container photo-reader (max-width: 610px) {
  .iv-toolbar {
    display: flex;
    justify-content: space-between;
    gap: 4px;
  }
  .iv-cluster {
    gap: 1px;
  }
  .iv-divider,
  .iv-ratio {
    display: none;
  }
  .iv-button {
    min-width: 27px;
    padding: 0 4px;
  }
  .iv-percent {
    min-width: 39px;
  }
  .iv-index {
    min-width: 36px;
  }
}

@container photo-reader (max-width: 420px) {
  .iv-toolbar {
    padding-inline: 3px;
    gap: 1px;
  }
  .iv-copy,
  .iv-rotate {
    display: none;
  }
  .iv-navigation .iv-button {
    min-width: 23px;
  }
}
</style>
