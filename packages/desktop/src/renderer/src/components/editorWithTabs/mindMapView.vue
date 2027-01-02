<template>
  <div
    ref="view"
    class="mind-map-view"
    :class="{ corners: preferences.editorBottomBarStyle === 'corner' || preferences.editorBottomBarStyle === 'leftOnly' }"
    role="region"
    :aria-label="t('menu.view.mindMap')"
    tabindex="-1"
    @wheel.prevent="wheel"
    @pointerdown="startPan"
    @pointermove="pan"
    @lostpointercapture="drag = undefined"
    @keydown="onKeydown"
  >
    <div
      v-if="message"
      class="map-message"
      role="status"
    >
      {{ message }}
    </div>
    <div
      v-else
      class="map-stage"
      :style="{ transform: `translate(${x}px,${y}px) scale(${zoom})` }"
    >
      <svg
        class="edges"
        aria-hidden="true"
      >
        <path
          v-for="pos of visible.edges"
          :key="pos.node.id"
          :d="curve(pos)"
          :stroke="color(pos)"
          :stroke-width="pos.depth === 1 ? 2.5 : 1.5"
        />
      </svg>
      <div
        v-for="pos of visible.nodes"
        :key="pos.node.id"
        class="map-node"
        :class="{
          root: !pos.depth, branch: pos.depth === 1, leaf: pos.depth > 1,
          left: pos.side < 0, selected: selected === pos.node.id
        }"
        :style="{ left: pos.x + 'px', top: pos.y + 'px', width: pos.width + 'px', '--branch': color(pos) }"
      >
        <button
          v-tooltip="pos.node.label"
          type="button"
          class="node-label"
          :disabled="!pos.node.destination"
          dir="auto"
          @click="emit('close', pos.node.destination)"
        >
          <span v-if="pos.node.checked !== undefined">{{ pos.node.checked ? '☑' : '☐' }}</span>
          <span>{{ pos.node.label }}</span>
        </button>
        <button
          v-if="pos.depth && pos.node.children.length"
          class="fold-node"
          type="button"
          :aria-expanded="!collapsed.has(pos.node.id)"
          :aria-label="foldLabel(pos.node)"
          @click="toggleBranch(pos.node)"
        >
          {{ collapsed.has(pos.node.id) ? '+' : '−' }}
        </button>
      </div>
    </div>
    <button
      v-if="preferences.editorBottomBarStyle === 'hidden'"
      v-tooltip
      class="back"
      type="button"
      :aria-label="t('mindMap.back') + ' (Esc)'"
      @click="emit('close')"
    >
      <el-icon><Back /></el-icon>
    </button>
    <div
      v-if="tree?.count || tree?.hasLists"
      class="map-tools"
    >
      <button
        v-if="tree.hasLists"
        v-tooltip
        type="button"
        :aria-label="t('mindMap.lists')"
        :aria-pressed="includeLists"
        @click="includeLists = !includeLists"
      >
        <el-icon><List /></el-icon>
      </button>
      <button
        v-if="canCollapse"
        v-tooltip
        type="button"
        :aria-label="t(collapsed.size ? 'sideBar.toc.expandAll' : 'sideBar.toc.collapseAll')"
        @click="toggleAll"
      >
        <el-icon><Expand v-if="collapsed.size" /><Fold v-else /></el-icon>
        <span>{{ t(collapsed.size ? 'sideBar.toc.expandAll' : 'sideBar.toc.collapseAll') }}</span>
      </button>
      <template v-if="tree.count">
        <i />
        <button
          v-tooltip
          type="button"
          :aria-label="t('editor.mediaViewer.zoomOut')"
          :disabled="zoom <= minZoom"
          @click="zoomBy(1 / 1.2)"
        >
          <el-icon><Minus /></el-icon>
        </button>
        <button
          type="button"
          class="zoom"
          @click="zoomBy(1 / zoom)"
        >
          {{ Math.round(zoom * 100) }}%
        </button>
        <button
          v-tooltip
          type="button"
          :aria-label="t('editor.mediaViewer.zoomIn')"
          :disabled="zoom >= 3"
          @click="zoomBy(1.2)"
        >
          <el-icon><Plus /></el-icon>
        </button>
        <i />
        <button
          v-tooltip
          type="button"
          :aria-label="t('editor.mediaViewer.fit')"
          @click="fit(true)"
        >
          <el-icon><FullScreen /></el-icon>
        </button>
      </template>
    </div>
    <div
      v-if="tree?.count"
      class="map-status"
    >
      {{ headingsOnly ? t('mindMap.buffered') : t('mindMap.nodes', { count: tree.count }) }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { Back, Expand, Fold, FullScreen, List, Minus, Plus } from '@element-plus/icons-vue'
import { useI18n } from 'vue-i18n'
import bus from '@/bus'
import { useEditorStore } from '@/store/editor'
import { usePreferencesStore } from '@/store/preferences'
import { buildMindMap, layoutMindMap, type MapDestination, type MapNode, type MapPosition, type MindMapDocument } from './mindMap'

const props = defineProps<{ document: MindMapDocument; filename: string }>()
const emit = defineEmits<{ close: [destination?: MapDestination] }>()
const { t } = useI18n()
const store = useEditorStore()
const preferences = usePreferencesStore()
const view = ref<HTMLElement>()
const width = ref(0)
const height = ref(0)
const x = ref(0)
const y = ref(0)
const zoom = ref(1)
const includeLists = ref(true)
const collapsed = shallowRef(new Set<number>())
const selected = ref<number>()
const headingsOnly = computed(() => props.document.kind === 'buffered' && props.document.markdown === undefined)
const outline = computed(() => store.bufferedOutline?.fileId === store.currentFile?.id ? store.bufferedOutline : undefined)
const tree = computed(() => {
  let doc = props.document
  if (doc.kind === 'buffered') {
    const status = outline.value
    if (!status || status.failed || status.scannedPages < status.pageCount) return
    const headings = status.liveTitles
      ? status.items.map(item => ({ ...item, ...status.liveTitles?.get(item.slug) })) : status.items
    doc = { ...doc, headings }
  }
  return buildMindMap(doc, props.filename, preferences, includeLists.value)
})
const message = computed(() => {
  if (!tree.value) return t(outline.value?.failed ? 'sideBar.toc.unavailable' : 'commandPalette.loadingHeadings')
  if (!tree.value.count) return t(headingsOnly.value || tree.value.hasLists ? 'sideBar.toc.empty' : 'mindMap.empty')
  return ''
})
const canCollapse = computed(() => tree.value?.root.children.some(child => child.children.length))
const layout = computed(() => tree.value ? layoutMindMap(tree.value.root, collapsed.value, width.value < 700) : undefined)
const usableHeight = computed(() => Math.max(1, height.value - 68))
const minZoom = 0.15

function fitScale(): number {
  const size = layout.value
  if (!size) return 1
  return Math.min(1, Math.max(1, width.value - 48) / size.width, Math.max(1, usableHeight.value - 32) / size.height)
}

function fit(full = false): void {
  zoom.value = Math.max(full ? minZoom : 0.75, fitScale())
  x.value = width.value / 2 - (layout.value?.centerX ?? 0) * zoom.value
  y.value = usableHeight.value / 2
}

function zoomBy(factor: number, cx = width.value / 2, cy = usableHeight.value / 2): void {
  const next = Math.min(3, Math.max(minZoom, zoom.value * factor))
  x.value = cx + (x.value - cx) * next / zoom.value
  y.value = cy + (y.value - cy) * next / zoom.value
  zoom.value = next
}

function wheel(event: WheelEvent): void {
  if (event.ctrlKey || event.metaKey) {
    if (!view.value) return
    const bounds = view.value.getBoundingClientRect()
    zoomBy(Math.exp(-event.deltaY * 0.003), event.clientX - bounds.left, event.clientY - bounds.top)
  } else {
    x.value -= event.deltaX
    y.value -= event.deltaY
  }
}

let drag: { x: number; y: number } | undefined
function startPan(event: PointerEvent): void {
  if (event.button !== 0 || (event.target as Element).closest('button, .map-tools')) return
  view.value?.focus({ preventScroll: true })
  view.value?.setPointerCapture(event.pointerId)
  drag = { x: event.clientX - x.value, y: event.clientY - y.value }
}

function pan(event: PointerEvent): void {
  if (!drag) return
  x.value = event.clientX - drag.x
  y.value = event.clientY - drag.y
}

function onKeydown(event: KeyboardEvent): void {
  const moves: Record<string, [number, number]> = {
    ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60]
  }
  const step = moves[event.key]
  if (!step) return
  event.preventDefault()
  x.value += step[0]
  y.value += step[1]
}

function escape(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || event.repeat) return
  if ((event.target as Element)?.closest?.('[role="dialog"], [role="menu"], input, textarea')) return
  event.preventDefault()
  emit('close')
}

function foldLabel(node: MapNode): string {
  return t(collapsed.value.has(node.id) ? 'sideBar.toc.expandAll' : 'sideBar.toc.collapseAll') + ' ' + node.label
}

function toggleBranch(node: MapNode): void {
  const next = new Set(collapsed.value)
  if (next.has(node.id)) next.delete(node.id)
  else next.add(node.id)
  const before = layout.value?.nodes.find(pos => pos.node === node)
  collapsed.value = next
  const after = layout.value?.nodes.find(pos => pos.node === node)
  if (before && after) {
    x.value += (before.x - after.x) * zoom.value
    y.value += (before.y - after.y) * zoom.value
  }
}

function foldedBranches(): Set<number> {
  const branches = tree.value?.root.children ?? []
  return new Set(branches.filter(child => child.children.length).map(child => child.id))
}

function toggleAll(): void {
  collapsed.value = collapsed.value.size ? new Set() : foldedBranches()
  fit()
}

watch(tree, next => {
  collapsed.value = next && next.count > 100 ? foldedBranches() : new Set()
  selected.value = undefined
  fit()
}, { immediate: true })

function reveal(slug: unknown): void {
  if (typeof slug !== 'string') return
  const node = tree.value?.headings.get(slug)
  if (!node) return
  const visible = layout.value?.nodes.some(pos => pos.node === node)
  if (!visible) collapsed.value = new Set()
  const pos = layout.value?.nodes.find(pos => pos.node === node)
  if (!pos) return
  selected.value = node.id
  x.value = width.value / 2 - pos.x * zoom.value
  y.value = usableHeight.value / 2 - pos.y * zoom.value
  view.value?.focus({ preventScroll: true })
}

// A flat list can have thousands of edges sharing one visible parent. Cull at the child's row.
const visible = computed(() => {
  const nodes: MapPosition[] = []
  const edges: MapPosition[] = []
  const left = -x.value / zoom.value - 150
  const top = -y.value / zoom.value - 40
  const right = left + width.value / zoom.value + 300
  const bottom = top + height.value / zoom.value + 80
  for (const pos of layout.value?.nodes ?? []) {
    const parent = pos.parent
    if (pos.y < top || pos.y > bottom) continue
    if (pos.x >= left && pos.x <= right) nodes.push(pos)
    if (parent && Math.min(pos.x, parent.x) <= right && Math.max(pos.x, parent.x) >= left) edges.push(pos)
  }
  return { nodes, edges }
})

function curve(pos: MapPosition): string {
  const parent = pos.parent
  if (!parent) return ''
  const from = parent.x + pos.side * parent.width / 2
  const to = pos.x - pos.side * pos.width / 2
  const mid = (from + to) / 2
  const end = pos.y + (pos.depth > 1 ? 17 : 0)
  return `M ${from} ${parent.y} C ${mid} ${parent.y}, ${mid} ${end}, ${to} ${end}`
}

const palette = ['#378765', '#4886a5', '#ba793f', '#9c739a', '#7a80b9', '#928846']
function color(pos: MapPosition): string {
  return palette[pos.branch % palette.length]
}

const observer = new ResizeObserver(([entry]) => {
  width.value = entry.contentRect.width
  height.value = entry.contentRect.height
  fit()
})
onMounted(() => {
  if (!view.value) return
  observer.observe(view.value)
  view.value.focus({ preventScroll: true })
  bus.on('scroll-to-header', reveal)
  document.addEventListener('keydown', escape)
})
onBeforeUnmount(() => {
  observer.disconnect()
  bus.off('scroll-to-header', reveal)
  document.removeEventListener('keydown', escape)
})
</script>

<style scoped>
.mind-map-view {
  position: absolute;
  inset: 0;
  z-index: 1;
  overflow: hidden;
  touch-action: none;
  user-select: none;
  container-type: inline-size;
  cursor: grab;
  color: var(--editorColor);
  background: radial-gradient(circle, var(--editorColor10) 1px, transparent 1.1px) center / 19px 19px var(--editorBgColor);
}
.mind-map-view:active { cursor: grabbing; }
.mind-map-view:focus { outline: none; }
button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  padding: 0;
  color: inherit;
  font: inherit;
  background: transparent;
  cursor: pointer;
}
button:disabled { cursor: default; }
button:focus-visible { outline: 2px solid var(--themeColor); outline-offset: 2px; }
.map-stage, .edges { position: absolute; width: 1px; height: 1px; overflow: visible; transform-origin: 0 0; }
.edges { fill: none; pointer-events: none; opacity: 0.84; }
.map-node {
  position: absolute;
  transform: translate(-50%, -50%);
  --tint: color-mix(in srgb, var(--branch) 14%, var(--editorBgColor));
  --stroke: color-mix(in srgb, var(--branch) 56%, var(--editorBgColor));
}
.node-label {
  width: 100%;
  height: 34px;
  gap: 5px;
  padding: 0 12px;
  box-sizing: border-box;
  border-bottom: 1.5px solid var(--branch);
  background: var(--editorBgColor);
  font-size: 14px;
}
.node-label span:last-child { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.branch .node-label {
  border: 1px solid var(--stroke);
  border-radius: 8px;
  background: var(--tint);
  color: color-mix(in srgb, var(--branch) 52%, var(--editorColor));
  font-size: 15px;
  font-weight: 600;
  height: 38px;
}
.root .node-label {
  height: 52px;
  background: color-mix(in srgb, var(--themeColor) 70%, #132c28);
  color: white;
  border-radius: 11px;
  box-shadow: 0 4px 12px #0002;
  font-size: 18px;
  font-weight: 600;
}
.node-label:enabled:hover { filter: brightness(0.94); }
.selected .node-label { outline: 2px solid var(--branch); outline-offset: 2px; }
.fold-node {
  position: absolute;
  top: 50%;
  right: 0;
  transform: translate(50%, -50%);
  border: 1px solid var(--stroke);
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--editorBgColor);
  color: color-mix(in srgb, var(--branch), var(--editorColor));
  font-size: 14px;
}
.fold-node::after { content: ''; position: absolute; inset: -4px; }
.fold-node:hover { background: var(--tint); }
.left .fold-node { left: 0; right: auto; transform: translate(-50%, -50%); }
.map-message, .map-tools { position: absolute; left: 50%; transform: translateX(-50%); }
.map-message { top: 43%; width: 80%; text-align: center; font-size: 14px; color: var(--editorColor70); }
.map-tools, .back {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 4px;
  border-radius: 10px;
  border: 1px solid var(--editorColor10);
  background: var(--floatBgColor);
  box-shadow: 0 3px 12px #0001;
  font-size: 12px;
  white-space: nowrap;
  cursor: default;
}
.map-tools { bottom: 20px; }
.map-tools button, .back { min-width: 30px; height: 30px; border-radius: 6px; }
.map-tools button { padding: 0 6px; gap: 5px; }
.map-tools button:enabled:hover, .map-tools button[aria-pressed="true"], .back:hover { background: var(--floatHoverColor); color: var(--themeColor); }
.map-tools button:disabled { opacity: 0.4; }
.map-tools .zoom { min-width: 46px; font-variant-numeric: tabular-nums; }
.map-tools > i { height: 15px; width: 1px; background: var(--editorColor10); margin: 0 4px; }
.el-icon { font-size: 16px; }
.back { position: absolute; top: 14px; left: 14px; cursor: pointer; }
.map-status { position: absolute; right: 16px; top: 14px; color: var(--editorColor60); font-size: 12px; pointer-events: none; }
@container (max-width: 540px) {
  .map-tools button span { display: none; }
  .corners .map-tools { bottom: 52px; }
  .map-status { display: none; }
}
</style>
