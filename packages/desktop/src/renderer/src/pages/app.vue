<template>
  <div
    class="editor-container"
    :class="{ 'dropping-document': showImport || unknownFileDrag }"
  >
    <theme-captions />
    <title-bar
      :filename="filename"
      :active="windowActive"
      :previewing-theme="pickerPreview ? pickerPreview !== theme : !!activeThemePreview"
      :platform="platform"
      :is-saved="isSaved"
    />

    <div class="editor-workspace">
      <theme-picker
        v-if="init"
        ref="themePicker"
        v-model:preview="pickerPreview"
      />
      <side-bar
        v-if="init"
        ref="sideBar"
        :read-markdown="readMarkdown"
        :edit-markdown="editMarkdown"
        :chat-editor="chatEditor"
        :chat-document-loading="!!editorView?.bufferedOpening"
        @theme-preview="setThemePreview"
        @open-history="preferredHistoryType = 'document'"
      >
        <div class="editor-middle">
          <recent
            v-if="!hasCurrentFile && init"
            :inert="editorStore.themeSampleOpen"
          />
          <editor-workspace
            v-if="hasCurrentFile && init"
            ref="editorView"
            :inert="editorStore.themeSampleOpen"
            :split-source-position="editorLayout === 'split' ? splitSourcePosition : undefined"
            :show-tab-bar="showTabBar"
            :text-direction="textDirection"
            :platform="platform"
            :can-insert-drawing="id => !!noteForDrawing(id)"
            :insert-drawing="insertDrawing"
          >
            <template #document-actions>
              <button
                v-if="activeThemePreview && !pickerPreview"
                type="button"
                class="theme-preview-status"
                @click="openAiChat"
              >
                {{ t('themeAi.previewStatus') }}
              </button>
              <button
                v-else-if="preferencesStore.editorBottomBarStyle !== 'hidden' && preferencesStore.showsBottomButton('theme')"
                v-prewarm="layoutStore.themePickerOpen ? undefined : { prepare: prepareThemePicker, distance: 32 }"
                v-tooltip="themePicker?.displayName"
                type="button"
                class="theme-picker-trigger"
                :class="{ previewing: pickerPreview }"
                :aria-label="t('themePicker.title')"
                :aria-expanded="layoutStore.themePickerOpen"
                @mousedown.prevent
                @click="themePicker?.toggle()"
              >
                <Brush aria-hidden="true" />
                <span>{{ themePicker?.displayName }}</span>
              </button>
              <sound-controls v-if="preferencesStore.editorBottomBarStyle !== 'hidden' && preferencesStore.showsBottomButton('sound')" />
            </template>
          </editor-workspace>
          <sample-document
            v-if="layoutStore.themePickerOpen"
            :active="editorStore.themeSampleOpen"
            :original="filename"
            :theme="sampleTheme"
            :theme-name="themePicker?.displayName"
            :gallery="themePicker?.gallery"
            @dismiss="themePicker?.dismissSample()"
            @close="editorStore.themeSampleOpen = false"
          />
          <el-dialog
            v-if="drawingDialog"
            :model-value="true"
            :title="drawingDialog.title"
            :close-on-press-escape="false"
            :before-close="closeDrawingDialog"
            align-center
            append-to-body
            width="min(92vw, 1200px)"
          >
            <div class="drawing-dialog-canvas">
              <drawing-canvas
                :session="drawingDialog"
                :show-source="drawingDialog.embedded"
                :open-in-tab="promoteDrawingDialog"
                :inserted="() => drawingDialog = null"
              />
            </div>
          </el-dialog>
          <command-palette />
          <about-dialog />
          <stargazer-dialog />
          <export-setting-dialog />
          <application-history
            v-if="preferredHistoryType"
            :preferred-type="preferredHistoryType"
            :read="readMarkdown"
            :edit="editMarkdown"
            :target="currentFile ?? undefined"
            @conversation="openHistoryConversation"
            @close="preferredHistoryType = null"
          />
          <rename />
          <import-modal
            v-if="showImport"
            v-model="showImport"
          />
          <batch-media-dialog
            v-if="batchMediaTarget"
            :target="batchMediaTarget"
            :edit="editMarkdown"
            @close="batchMediaTarget = null"
          />
        </div>
      </side-bar>
      <window-zoom-bar />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, watch, nextTick, onMounted, onUnmounted, provide, ref, shallowReactive, shallowRef } from 'vue'
import ThemeCaptions from '@/themeExperience/captions.vue'
import SoundControls from '@/themeExperience/soundControls.vue'
import { plugins } from '@/themeExperience/pluginFrame'
import { displayedExperience, useAudioSession } from '@/themeExperience/controller'
import { displayedTheme, provideMotionPreferences } from '@/themeMotion/preferences'
import { glassTheme } from 'common/theme'
import { provideGlassColors } from '@/util/glass'
import log from 'electron-log/renderer'
import { useMainStore } from '@/store'
import { storeToRefs } from 'pinia'
import { addStyles, addThemeStyle, addCustomStyle } from '@/util/theme'
import { applyCodeBlockTheme } from '@/util/codeBlockTheme'
import Recent from '@/components/recent/index.vue'
import EditorWorkspace from '@/components/editorWithTabs/editorWorkspace.vue'
import { batchMediaTarget } from '@/contextMenu/batchMedia'
import { applyMarkdownEdits, type EditMarkdown } from '@shared/markdownEdits'
import type { DocumentChatEditor } from '@shared/documentChat'
import { t } from '@/i18n'
import TitleBar from '@/components/titleBar/index.vue'
import WindowZoomBar from '@/components/windowZoomBar.vue'
import SideBar from '@/components/sideBar/index.vue'
import { Brush } from '@element-plus/icons-vue'
import ThemePicker from '@/components/themePicker/index.vue'
import AboutDialog from '@/components/about/index.vue'
import StargazerDialog from '@/components/stargazer/stargazerDialog.vue'
import CommandPalette from '@/components/commandPalette/index.vue'
import ExportSettingDialog from '@/components/exportSettings/index.vue'
import Rename from '@/components/rename/index.vue'
import bus from '@/bus'
import { registerWindowSpellchecker } from '@/spellchecker/windowSpellchecker'
import { DEFAULT_STYLE } from '@/config'
import { prewarmSourceEditor } from '@/codeMirror'
import { useLayoutStore } from '@/store/layout'
import { useListenForMainStore } from '@/store/listenForMain'
import { usePreferencesStore } from '@/store/preferences'
import { getSessionActions, useEditorStore } from '@/store/editor'
import { useCommandCenterStore } from '@/store/commandCenter'
import { useProjectStore } from '@/store/project'
import { useNotificationStore } from '@/store/notification'
import { startWindowSession } from '@/services/windowSession'
import { serveSkillDocuments } from '@/services/skillDocuments'
import { appliedThemeRevisionInput } from '@shared/autumnmarkSkill'
import { videoMime } from '@shared/embeddedImage'
import { localThemeList, type LocalTheme } from '@shared/localTheme'
import { encodeInlineDrawing, findEmbeddedDrawings, imageToMarkdown, inlineDrawingToMarkdown, isImageFile, type IDrawingInsertion, type IUpdateEmbeddedDrawingParams, type TDrawingInsertTrace } from '@muyajs/core'
import { isCodePath, usesSourceView } from '@shared/sourceView'
import { isPdfPath } from '@shared/pdf'
import { isImageViewerPath } from '@shared/imageViewer'
import { drawingDestination, isDrawingPath } from '@/util/drawingPaths'
import notice from '@/services/notification'
import { blankDrawing } from '@shared/drawing'
import type { IFileState } from '@shared/types/files'
import { createDocumentState, getOptionsFromState } from '@/store/help'
import { drawingDialog, drawingEditorTabs, preserveDrawingFocus, type DrawingEditor } from '@/services/drawingEditors'
import { linkedDrawingPaths, recordLinkedDrawingFingerprint, renderSavedDrawingScene } from '@/services/drawingPreviews'
import type { DrawingScene } from '@/services/drawingScene'
import { loadHistory, loadThemeSample, prepareThemePicker } from '@/services/panelLoaders'
import { vPrewarm } from '@/services/intentPrewarm'

const DrawingCanvas = defineAsyncComponent(() => import('@/components/drawingCanvas.vue'))
const BatchMediaDialog = defineAsyncComponent(() => import('@/components/batchMediaDialog.vue'))
const ImportModal = defineAsyncComponent(() => import('@/components/import/index.vue'))
const ApplicationHistory = defineAsyncComponent(loadHistory)
const SampleDocument = defineAsyncComponent(loadThemeSample)

const mainStore = useMainStore()
const editorView = ref<InstanceType<typeof EditorWorkspace>>()
const readMarkdown = (id: string): string | undefined => editorView.value?.readMarkdown(id)
const chatEditor: DocumentChatEditor = {
  read: async(...args) => editorView.value?.chatEditor.read(...args),
  viewport: (...args) => editorView.value?.chatEditor.viewport(...args),
  async edit(id, before, after, section, isCurrent) {
    if (!editorView.value) throw new Error('Document unavailable')
    return editorView.value.chatEditor.edit(id, before, after, section, isCurrent)
  }
}
const editMarkdown: EditMarkdown = (id, prepare, options) => {
  if (!editorView.value) throw new Error(t('batchMedia.changed'))
  editorView.value.editMarkdown(id, prepare, options)
}
const editorStore = useEditorStore()
const preferencesStore = usePreferencesStore()
const layoutStore = useLayoutStore()
const projectStore = useProjectStore()
const listenForMainStore = useListenForMainStore()
const commandCenterStore = useCommandCenterStore()
const notificationStore = useNotificationStore()

const timer = ref<ReturnType<typeof setTimeout> | null>(null)
const showImport = ref(false)
const unknownFileDrag = ref(false)
const sideBar = ref<InstanceType<typeof SideBar>>()
const themePicker = ref<InstanceType<typeof ThemePicker>>()
const pickerPreview = ref<string>()
const preferredHistoryType = ref<'document' | 'theme' | null>(null)

const { windowActive, platform, init } = storeToRefs(mainStore)
const { showTabBar } = storeToRefs(layoutStore)
const { editorLayout, splitSourcePosition, theme, customCss, textDirection, zoom } = storeToRefs(preferencesStore)
const { currentFile } = storeToRefs(editorStore)
const sourceCode = computed(() => usesSourceView(currentFile.value, preferencesStore.isSourceMode))
const lastNote = ref('')
const currentPdf = computed(() => isPdfPath(currentFile.value?.pathname))
const currentImage = computed(() => isImageViewerPath(currentFile.value?.pathname))
const currentDrawing = computed(() => !!currentFile.value && isDrawingPath(currentFile.value.pathname || currentFile.value.filename))
function noteForDrawing(id: string) {
  const noteId = drawingEditorTabs.get(id)?.noteId ?? lastNote.value
  return editorStore.tabs.find(tab => tab.id === noteId && !isCodePath(tab.pathname) && !tab.readOnly && !tab.modeChanging && !tab.diskConflict)
}
watch(() => currentFile.value?.id, id => {
  if (id && !currentDrawing.value && !currentPdf.value && !currentImage.value) lastNote.value = id
}, { immediate: true, flush: 'sync' })
watch(() => editorStore.tabs.length > 1 || editorStore.paneCount > 1 || currentDrawing.value || currentPdf.value || currentImage.value, autoVisible => {
  layoutStore.SET_AUTO_TAB_BAR_VISIBLE(autoVisible)
}, { immediate: true })
let choosingDrawing = false
let creatingDrawing = false

function editDrawingNote(note: IFileState, prepare: Parameters<EditMarkdown>[1], viewportRevision?: number) {
  if (!editorStore.tabs.some(tab => tab.id === note.id) || isCodePath(note.pathname) || note.readOnly || note.modeChanging || note.diskConflict)
    throw new Error(t('drawing.documentUnavailable'))
  if (currentFile.value?.id === note.id) {
    preserveDrawingFocus(() => {
      editMarkdown(note.id, prepare, { preventScroll: true, preserveFocus: true, viewportRevision })
      editorStore.flushActiveEditor()
    })
    return
  }
  if (viewportRevision !== undefined) throw new Error(t('drawing.insertionChanged'))
  const markdown = applyMarkdownEdits(note.markdown, prepare(note.markdown))
  if (note.markdown === markdown) return
  note.blocks = undefined
  note.history = { stack: [], index: -1 }
  editorStore.LISTEN_FOR_CONTENT_CHANGE({ id: note.id, markdown })
}

function appendDrawing(note: IFileState, block: string) {
  editDrawingNote(note, markdown => {
    // An empty Muya draft has a placeholder paragraph even before the first keystroke.
    if (!note.pathname && markdown === '\n') return [{ start: 0, end: 1, text: block + '\n' }]
    return [{
      start: markdown.length,
      end: markdown.length,
      text: `${markdown && !markdown.endsWith('\n\n') ? markdown.endsWith('\n') ? '\n' : '\n\n' : ''}${block}\n`
    }]
  })
}

interface DrawingTarget extends IDrawingInsertion {
  viewportRevision?: number
}

function assertDrawingTarget(markdown: string | undefined, target: DrawingTarget, trace?: TDrawingInsertTrace) {
  if (markdown?.trimEnd() !== target.markdown.trimEnd()) {
    trace?.('target-markdown-changed')
    throw new Error(t('drawing.insertionChanged'))
  }
}

function insertNoteDrawing(note: IFileState, markup: string, target?: DrawingTarget, trace?: TDrawingInsertTrace) {
  if (!target) {
    appendDrawing(note, markup)
    return
  }
  editDrawingNote(note, markdown => {
    assertDrawingTarget(markdown, target, trace)
    return [{ start: 0, end: markdown.length, text: target.replace(markup) }]
  }, target.viewportRevision)
}

const embeddedMarkup = (content: string) => inlineDrawingToMarkdown(content, t('drawing.embedded'))
const comparableScene = (source: string) => source.split('\n').filter(line => line.trim()).join('\n').trim()

interface EmbeddedDrawingLocation {
  markdown: string
  source: string
  index?: number
}

function drawingMarkupLines(markdown: string, { start, end }: { start: number; end: number }) {
  const nextLine = markdown.indexOf('\n', end)
  return markdown.slice(markdown.lastIndexOf('\n', start - 1) + 1, nextLine < 0 ? markdown.length : nextLine)
}

function findDrawingTarget(markdown: string, drawings: ReturnType<typeof findEmbeddedDrawings>, location: EmbeddedDrawingLocation) {
  const expected = comparableScene(location.source)
  const matchesSource = ({ source }: (typeof drawings)[number]) => source !== undefined && comparableScene(source) === expected
  if (markdown.trimEnd() === location.markdown.trimEnd() && location.index !== undefined) {
    const target = drawings[location.index]
    if (target && matchesSource(target)) return target
  }
  const matches = drawings.filter(matchesSource)
  if (!matches.length) return
  const previous = findEmbeddedDrawings(location.markdown)
  const original = location.index === undefined ? undefined : previous[location.index]
  const previousMatches = previous.filter(matchesSource)
  if (matches.length !== previousMatches.length) return
  if (matches.length === 1) return matches[0]
  if (!original || !matchesSource(original)) return

  // An unchanged prefix or suffix can locate a repeated scene without relying on its ordinal.
  const anchored = matches.filter(({ markup }) =>
    markdown.slice(0, markup.end) === location.markdown.slice(0, original.markup.end) ||
    markdown.slice(markup.start) === location.markdown.slice(original.markup.start))
  if (anchored.length === 1) return anchored[0]
  if (anchored.length > 1) return

  const lines = drawingMarkupLines(location.markdown, original.markup)
  if (previousMatches.some(drawing => drawing !== original && drawingMarkupLines(location.markdown, drawing.markup) === lines)) return
  const inContext = matches.filter(drawing => drawingMarkupLines(markdown, drawing.markup) === lines)
  if (inContext.length === 1) return inContext[0]
}

async function saveDrawingNote(note: IFileState, trace?: TDrawingInsertTrace) {
  if (!note.pathname) {
    const checkpoint = await getSessionActions()?.checkpoint()
    trace?.('draft-checkpoint-result', {
      status: checkpoint?.status ?? 'unavailable',
      ...(checkpoint?.status === 'failed' && { reason: checkpoint.reason })
    })
    if (checkpoint?.status !== 'persisted') throw new Error(t('drawing.documentUnavailable'))
    return
  }
  const result = await getSessionActions()?.save(note.id)
  trace?.('note-save-result', { status: result?.status ?? 'unavailable' })
  if (result?.status !== 'saved') throw new Error(t('drawing.documentUnavailable'))
}

function isRenderedEmbeddedDrawing(markdown: string, drawing: ReturnType<typeof findEmbeddedDrawings>[number]): boolean {
  return drawing.kind === 'fence' || markdown.slice(drawing.markup.start, drawing.markup.end).startsWith('![')
}

function renderedEmbeddedIndex(
  markdown: string,
  drawings: ReturnType<typeof findEmbeddedDrawings>,
  target: ReturnType<typeof findEmbeddedDrawings>[number]
): number {
  if (!isRenderedEmbeddedDrawing(markdown, target)) return -1
  let count = 0
  for (const drawing of drawings) {
    if (drawing === target) return count
    if (isRenderedEmbeddedDrawing(markdown, drawing)) count += 1
  }
  return -1
}

function embeddedDrawingCommit(note: IFileState, source: string, drawing: DrawingEditor, trace?: TDrawingInsertTrace) {
  // The drawing index counts previews in the mounted editor, including when earlier pages are offscreen.
  const viewportRevision = editorView.value?.viewportRevision(note.id)
  const read = () => {
    const markdown = editorView.value?.readMarkdown(note.id, viewportRevision)
    if (viewportRevision !== undefined && (markdown === undefined || currentFile.value?.id !== note.id))
      throw new Error(t('drawing.embeddedChanged'))
    return markdown ?? note.markdown
  }
  let location: EmbeddedDrawingLocation = { markdown: read(), source, index: drawing.embeddedIndex }
  let staged: EmbeddedDrawingLocation | undefined
  return async(content: string, _filename?: string, scene?: DrawingScene) => {
    if (!drawing.draft && note.isSaved && note.largeFileEdits === '' && currentFile.value?.id === note.id) {
      try {
        await editorView.value?.refreshDrawingNote(note.id)
      } catch {
        throw new Error(t('drawing.embeddedChanged'))
      }
    }
    for (let attempt = 0; attempt < 2; attempt++) {
      const before = read()
      const pathname = note.pathname
      const wasSaved = note.isSaved
      const format = JSON.stringify(getOptionsFromState(note))
      const expected = staged?.markdown === before ? staged : location
      let index = expected.index
      if (expected.source !== content || before !== expected.markdown) {
        const isActiveWysiwyg = currentFile.value?.id === note.id && !sourceCode.value &&
          editorStore.tabs.some(tab => tab.id === note.id) &&
          !note.readOnly && !note.modeChanging && !note.diskConflict
        let updatedInPlace = false
        if (isActiveWysiwyg && editorView.value) {
          const drawings = findEmbeddedDrawings(before)
          const target = findDrawingTarget(before, drawings, expected) ??
            (staged && staged !== expected ? findDrawingTarget(before, drawings, staged) : undefined)
          if (!target) throw new Error(t('drawing.embeddedChanged'))
          const renderedIndex = renderedEmbeddedIndex(before, drawings, target)
          if (renderedIndex >= 0) {
            const params: IUpdateEmbeddedDrawingParams = {
              renderedIndex,
              expectedKind: target.kind,
              expectedSource: target.source ?? expected.source,
              expectedEncodedSrc: target.kind === 'inline' ? before.slice(target.start, target.end) : undefined,
              expectedMarkup: before.slice(target.markup.start, target.markup.end),
              nextSource: content,
              previewLoader: scene && attempt === 0
                ? () => renderSavedDrawingScene(scene)
                : undefined,
              preventScroll: true,
              preserveFocus: true
            }
            preserveDrawingFocus(() => {
              const applied = editorView.value?.updateEmbeddedDrawing(note.id, params) ?? false
              if (applied) {
                updatedInPlace = true
                editorStore.flushActiveEditor()
              }
            })
            if (updatedInPlace) index = drawings.indexOf(target)
          }
        }
        if (!updatedInPlace) {
          editDrawingNote(note, markdown => {
            const drawings = findEmbeddedDrawings(markdown)
            const target = findDrawingTarget(markdown, drawings, expected) ??
              (staged && staged !== expected ? findDrawingTarget(markdown, drawings, staged) : undefined)
            if (!target) throw new Error(t('drawing.embeddedChanged'))
            index = drawings.indexOf(target)
            return [{
              start: target.start,
              end: target.end,
              text: target.kind === 'inline' ? encodeInlineDrawing(content)
                : content.split('\n').map(line => target.prefix + line).join('\n') + '\n'
            }]
          }, viewportRevision)
        }
      }
      const next = { markdown: read(), source: content, index }
      staged = next
      if (!pathname || drawing.draft) {
        await saveDrawingNote(note, drawing.draft ? trace : undefined)
      } else {
        const result = await getSessionActions()?.save(note.id, false, true)
        if (result?.status === 'disk-changed') {
          // Only the drawing's provisional edit may be replaced by a silent reload.
          if (result.change && result.change.pathname === note.pathname && editorStore.tabs.includes(note)) {
            if (wasSaved && !note.readOnly && !note.modeChanging && read() === next.markdown &&
                JSON.stringify(getOptionsFromState(note)) === format) {
              editorStore.loadChange(result.change)
              staged = undefined
              if (attempt === 0) continue
            } else if (result.change.data.rawBaseline?.rawSha256 !== note.acceptedDiskSha256) {
              editorStore.notifyDiskConflict(note, result.change)
            }
          }
          throw new Error(t('drawing.embeddedChanged'))
        }
        if (result?.status !== 'saved') throw new Error(t('drawing.documentUnavailable'))
      }
      location = next
      staged = undefined
      drawing.embeddedIndex = index
      return true
    }
    return false
  }
}

const drawingTabForPath = (path: string) => editorStore.tabs.find(tab =>
  !drawingEditorTabs.has(tab.id) && tab.pathname && window.fileUtils.isSamePathSync(tab.pathname, path))

function linkedDrawingCommit(path: string, expected: string) {
  return async(content: string, _filename?: string, scene?: DrawingScene) => {
    const tab = drawingTabForPath(path)
    if (tab) {
      editorStore.flushActiveEditor()
      if (tab.readOnly || tab.diskConflict || (tab.markdown !== expected && tab.markdown !== content))
        throw new Error(t('drawing.changedOnDisk'))
      editorStore.UPDATE_DRAWING(tab.id, content)
      const saved = await getSessionActions()?.save(tab.id)
      if (saved?.status !== 'saved') throw new Error(t('drawing.changedOnDisk'))
    } else {
      const result = window.electron.ipcRenderer.invoke('mt::drawing::write', path, content, expected)
      await result
    }
    expected = content
    const previewLoader = scene
      ? async() => {
          const dataUrl = await renderSavedDrawingScene(scene)
          await recordLinkedDrawingFingerprint(path, scene)
          return dataUrl
        }
      : undefined
    bus.emit('drawing::preview-changed', { path, previewLoader })
    return true
  }
}

function openDrawingTab(drawing: DrawingEditor) {
  const filename = (title: string) => isDrawingPath(title) ? title : `${title}.excalidraw`
  const file = createDocumentState({ filename: filename(drawing.title), readOnly: drawing.readOnly, trimTrailingNewline: 0 })
  drawingEditorTabs.set(file.id, drawing)
  editorStore.UPDATE_CURRENT_FILE(file)
  const stop = watch(() => [drawingEditorTabs.has(file.id), drawing.title] as const, ([open, title]) => {
    if (!open) stop()
    const tab = editorStore.tabs.find(tab => tab.id === file.id)
    if (tab) tab.filename = filename(title)
  })
}

let closingDrawingDialog = false
async function closeDrawingDialog(done: () => void) {
  const drawing = drawingDialog.value
  if (!drawing || closingDrawingDialog) return
  closingDrawingDialog = true
  try {
    const close = await drawing.beforeClose?.()
    if (close === false || drawingDialog.value !== drawing) return
    done()
    drawingDialog.value = null
  } finally {
    closingDrawingDialog = false
  }
}

async function promoteDrawingDialog() {
  const drawing = drawingDialog.value
  if (!drawing) return
  if (drawing.noteId) openDrawingTab(drawing)
  else if (drawing.pathname) {
    window.electron.ipcRenderer.send('mt::open-file', drawing.pathname, { preview: false })
  } else {
    await getSessionActions()?.create(drawing.source, true, drawing.title)
  }
  drawingDialog.value = null
}

const drawingTitle = () => `${t('drawing.untitled')}.excalidraw`

async function closeDrawingTabForPreview(matches: (drawing: DrawingEditor) => boolean) {
  const existing = [...drawingEditorTabs].find(([, drawing]) => matches(drawing))
  if (!existing) return undefined
  const [id, drawing] = existing
  const close = await drawing.beforeClose?.()
  if (close === false) return false
  const tab = editorStore.tabs.find(tab => tab.id === id)
  if (tab) editorStore.FORCE_CLOSE_TAB(tab)
  drawingEditorTabs.delete(id)
  return drawing
}

async function openEmbeddedDrawing(request: unknown) {
  const { source, index } = request as { source: string; index: number }
  const note = currentFile.value
  if (!note || currentDrawing.value || drawingDialog.value || choosingDrawing) return
  choosingDrawing = true
  try {
    const closed = await closeDrawingTabForPreview(drawing => drawing.noteId === note.id &&
      drawing.embeddedIndex === index && comparableScene(drawing.source) === comparableScene(source))
    if (closed === false || currentFile.value?.id !== note.id) return
    const savedSource = closed?.source ?? source
    const drawing: DrawingEditor = shallowReactive({
      title: t('drawing.embedded'),
      pathname: note.pathname,
      source: savedSource,
      noteId: note.id,
      embedded: true,
      embeddedIndex: closed?.embeddedIndex ?? index,
      draft: false,
      get readOnly() { return note.readOnly },
      commit: (content, filename, scene) => commit(content, filename, scene)
    })
    const commit = embeddedDrawingCommit(note, savedSource, drawing)
    drawingDialog.value = drawing
  } finally {
    choosingDrawing = false
  }
}

async function openLinkedDrawing(request: unknown) {
  const { path, noteId } = request as { path: string; noteId: string }
  const note = currentFile.value
  if (!note || note.id !== noteId || drawingDialog.value || choosingDrawing) return
  choosingDrawing = true
  try {
    const closed = await closeDrawingTabForPreview(drawing => !!drawing.pathname &&
      isDrawingPath(drawing.pathname) && window.fileUtils.isSamePathSync(drawing.pathname, path))
    if (closed === false || currentFile.value?.id !== noteId) return
    editorStore.flushActiveEditor()
    const tab = drawingTabForPath(path)
    const source = tab?.markdown ?? await window.fileUtils.readFile(path, 'utf8')
    if (typeof source !== 'string' || currentFile.value?.id !== noteId) return
    drawingDialog.value = shallowReactive({
      title: window.path.basename(path),
      pathname: path,
      source,
      noteId,
      draft: false,
      get readOnly() { return note.readOnly || !!tab?.readOnly },
      commit: linkedDrawingCommit(path, source)
    })
  } catch (reason) {
    void notice.notify({ title: t('drawing.openFailed', { reason: String(reason) }), type: 'error' })
  } finally {
    choosingDrawing = false
  }
}

async function showDrawing(requestedPath?: unknown) {
  if (choosingDrawing) return
  choosingDrawing = true
  const note = currentFile.value
  try {
    const options = {
      title: t('drawing.open'),
      defaultPath: note?.pathname ? window.path.dirname(note.pathname) : undefined,
      filters: [{ name: 'Excalidraw', extensions: ['excalidraw'] }]
    }
    const path = typeof requestedPath === 'string' ? requestedPath : await window.electron.dialog.showOpenFile(options)
    if (!path) return
    if (!window.path.isAbsolute(path) || !isDrawingPath(path)) throw new Error(t('drawing.invalidFile'))
    window.electron.ipcRenderer.send('mt::open-file', path, { preview: false })
  } catch (reason) {
    void notice.notify({ title: t('drawing.openFailed', { reason: String(reason) }), type: 'error' })
  } finally {
    choosingDrawing = false
  }
}

function newNoteDrawing(note: IFileState, embed: boolean, insertion?: IDrawingInsertion, trace?: TDrawingInsertTrace): DrawingEditor {
  const target = insertion && { ...insertion, viewportRevision: editorView.value?.viewportRevision(note.id) }
  let saveAttached: ((content: string, filename?: string, scene?: DrawingScene) => Promise<boolean>) | undefined
  let linkedFile: { path: string; source: string; save: (content: string, filename?: string, scene?: DrawingScene) => Promise<boolean> } | undefined
  const drawing: DrawingEditor = shallowReactive({
    title: embed ? t('drawing.embedded') : drawingTitle(),
    pathname: note.pathname,
    source: blankDrawing,
    noteId: note.id,
    embedded: embed,
    draft: true,
    nameOnInsert: !embed,
    filename: '',
    insertionTrace: trace,
    get readOnly() { return note.readOnly },
    async commit(content, filename, scene) {
      const attached = editorStore.tabs.some(tab => tab.id === note.id)
      if (!attached || note.readOnly || note.modeChanging || note.diskConflict) {
        trace?.('commit-document-unavailable', {
          attached, readOnly: !!note.readOnly, modeChanging: !!note.modeChanging, diskConflict: !!note.diskConflict
        })
        throw new Error(t('drawing.documentUnavailable'))
      }
      if (!embed && (!note.pathname || note.isPendingCreation)) {
        const saved = await getSessionActions()?.save(note.id)
        trace?.('initial-note-save-result', { status: saved?.status ?? 'unavailable' })
        if (saved?.status !== 'saved') return false
      }
      if (!saveAttached) {
        if (embed) {
          insertNoteDrawing(note, embeddedMarkup(content), target, trace)
          trace?.('markdown-updated')
          drawing.embeddedIndex = target?.embeddedIndex ?? findEmbeddedDrawings(readMarkdown(note.id) ?? note.markdown).length - 1
          saveAttached = embeddedDrawingCommit(note, content, drawing, trace)
          drawing.pathname = note.pathname
        } else {
          if (!linkedFile) {
            if (target) assertDrawingTarget(editorView.value?.readMarkdown(note.id, target.viewportRevision), target, trace)
            trace?.('linked-file-create-started')
            const path = await window.electron.ipcRenderer.invoke('mt::drawing::create', note.id, content, filename?.trim() || undefined)
            trace?.('linked-file-created')
            linkedFile = { path, source: content, save: linkedDrawingCommit(path, content) }
          }
          const file = linkedFile
          const { path } = file
          drawing.pathname = path
          drawing.title = window.path.basename(path)
          const alt = window.path.basename(path, window.path.extname(path)).replace(/[[\]]/g, '\\$&')
          const src = drawingDestination(note.pathname, path)
          insertNoteDrawing(note, imageToMarkdown({ src, alt }), target, trace)
          trace?.('markdown-updated')
          saveAttached = async(next, _name, nextScene) => {
            if (next !== file.source) {
              await file.save(next, undefined, nextScene)
              file.source = next
            }
            if (drawing.draft) await saveDrawingNote(note, trace)
            return true
          }
        }
      }
      const saved = await saveAttached(content, filename, scene)
      if (saved) {
        drawing.draft = false
        drawing.dirtyDraft = false
      }
      return saved
    }
  })
  return drawing
}

function newStandaloneDrawing(title: string): DrawingEditor {
  let expected: string | undefined
  const drawing: DrawingEditor = shallowReactive({
    title,
    source: blankDrawing,
    readOnly: false,
    draft: true,
    async commit(content) {
      const path = drawing.pathname ?? await window.electron.dialog.showSave({
        title: t('menu.file.save'),
        defaultPath: title,
        filters: [{ name: 'Excalidraw', extensions: ['excalidraw'] }]
      })
      if (!path) return false
      await window.electron.ipcRenderer.invoke('mt::drawing::write', path, content, expected)
      expected = content
      drawing.pathname = path
      drawing.title = window.path.basename(path)
      drawing.draft = false
      drawing.dirtyDraft = false
      return true
    }
  })
  return drawing
}

async function newDrawing(documentId?: unknown, { insert = false, target, atCaret = true, trace }: {
  insert?: boolean
  target?: IDrawingInsertion
  atCaret?: boolean
  trace?: TDrawingInsertTrace
} = {}) {
  if (creatingDrawing || drawingDialog.value || choosingDrawing) {
    trace?.('drawing-busy', { creatingDrawing, dialogOpen: !!drawingDialog.value, choosingDrawing })
    return
  }
  const note = currentFile.value
  if (typeof documentId === 'string' && note?.id !== documentId) {
    trace?.('active-document-changed', { hasActiveTab: !!note })
    return
  }
  creatingDrawing = true
  try {
    const asTab = preferencesStore.newDrawingView === 'tab'
    const editableNote = note && !isCodePath(note.pathname) && !note.readOnly && !note.modeChanging && !note.diskConflict && !currentDrawing.value
    if (editableNote && (insert || note.pathname || note.markdown.trim())) {
      const insertion = target ?? (atCaret ? editorView.value?.drawingInsertion(note.id) : undefined)
      const drawing = newNoteDrawing(note, preferencesStore.embedDrawings, insertion, trace)
      if (insert) {
        try {
          trace?.('commit-started', { embedded: preferencesStore.embedDrawings, hasFile: !!note.pathname })
          const inserted = await drawing.commit(drawing.source)
          trace?.('commit-result', { inserted })
          if (!inserted) return
        } catch (reason) {
          trace?.('commit-failed')
          void notice.notify({ title: t('drawing.saveFailed', { reason: String(reason) }), type: 'error' })
        }
      }
      if (asTab) openDrawingTab(drawing)
      else drawingDialog.value = drawing
      trace?.('editor-requested', { asTab, draft: drawing.draft })
      return
    }
    if (insert) {
      trace?.('document-not-editable', {
        hasActiveTab: !!note,
        readOnly: !!note?.readOnly,
        modeChanging: !!note?.modeChanging,
        diskConflict: !!note?.diskConflict,
        isDrawing: currentDrawing.value
      })
      return
    }
    const stem = t('drawing.untitled')
    let title = drawingTitle()
    let number = 2
    while (editorStore.tabs.some(tab => tab.filename === title)) title = `${stem} ${number++}.excalidraw`
    if (asTab) await getSessionActions()?.create(blankDrawing, true, title)
    else drawingDialog.value = newStandaloneDrawing(title)
  } catch (reason) {
    trace?.('editor-request-failed')
    void notice.notify({ title: t('drawing.saveFailed', { reason: String(reason) }), type: 'error' })
  } finally {
    creatingDrawing = false
  }
}
const insertNewDrawing = (request: unknown) => {
  const { id, atCaret } = (request ?? {}) as { id?: string; atCaret?: boolean }
  void newDrawing(id, { insert: true, atCaret })
}
const insertSlashDrawing = (request: unknown) => {
  const { id, target, trace } = request as { id: string; target: IDrawingInsertion; trace?: TDrawingInsertTrace }
  trace?.('request-received')
  void newDrawing(id, { insert: true, target, trace })
}
const openDrawing = (pathname: unknown) => { void showDrawing(pathname) }

async function insertDrawing(id: string, path: string, content?: string): Promise<boolean> {
  const note = noteForDrawing(id)
  if (!note || note.diskConflict || (!path && content === undefined)) return false
  if (!note.pathname || note.isPendingCreation) {
    const saved = await getSessionActions()?.save(note.id)
    if (saved?.status !== 'saved') return false
  }
  const notePath = note.pathname
  if (content !== undefined) {
    const { rebaseDrawingCards } = await import('@/services/drawingScene')
    const source = await rebaseDrawingCards(content, path, notePath)
    if (noteForDrawing(id)?.id !== note.id || note.pathname !== notePath || note.diskConflict) return false
    editorStore.UPDATE_CURRENT_FILE(note)
    await nextTick()
    if (currentFile.value?.id !== note.id || note.readOnly || note.modeChanging || note.diskConflict) return false
    appendDrawing(note, embeddedMarkup(source))
    await saveDrawingNote(note)
    return true
  }
  editorStore.UPDATE_CURRENT_FILE(note)
  await nextTick()
  if (currentFile.value?.id !== note.id || !notePath || note.pathname !== notePath || note.readOnly || note.modeChanging) return false
  const src = drawingDestination(notePath, path)
  const alt = window.path.basename(path, window.path.extname(path)).replace(/[[\]]/g, '\\$&')
  appendDrawing(note, imageToMarkdown({ src, alt }))
  await saveDrawingNote(note)
  return true
}

watch(() => [currentFile.value?.id, currentFile.value?.isSaved] as const, ([id, saved], [previousId, wasSaved]) => {
  if (!id || id !== previousId || !saved || wasSaved) return
  const file = currentFile.value
  if (!file) return
  if (currentDrawing.value && file.pathname) {
    bus.emit('drawing::preview-changed', { path: file.pathname })
  } else if (linkedDrawingPaths(file.markdown, file.pathname).length > 0) {
    bus.emit('drawing::preview-changed')
  }
})

watch(
  [() => !!currentFile.value?.readOnly, () => !!currentFile.value && !currentDrawing.value, currentPdf, currentImage],
  ([readOnly, hasDocument, pdf, image]) => {
    const viewer = pdf ? 'pdf' : image ? 'image' : false
    window.electron.ipcRenderer.send('mt::update-document-mode', readOnly, hasDocument, viewer)
  },
  { immediate: true }
)

const filename = computed(() => currentFile.value?.filename)
const isSaved = computed(() => currentFile.value?.isSaved)

const hasCurrentFile = computed<boolean>(() => {
  return currentFile.value?.markdown !== undefined
})

const themePreview = shallowRef<{ theme: LocalTheme; documentId: string; sourceId: string }>()
const activeThemePreview = computed(() => {
  const preview = themePreview.value
  return preview && preview.sourceId === theme.value && preview.documentId === currentFile.value?.id ? preview.theme : undefined
})

const sampleTheme = computed(() => {
  if (!pickerPreview.value && activeThemePreview.value) return activeThemePreview.value
  const id = pickerPreview.value ?? theme.value
  return localThemeList(preferencesStore.localThemes).find(item => item.id === id) ?? id
})
provide(displayedTheme, computed(() => typeof sampleTheme.value === 'string' ? sampleTheme.value : sampleTheme.value.base))
provideMotionPreferences(() => preferencesStore)
provideGlassColors(() => preferencesStore)
provide(displayedExperience, sampleTheme)
useAudioSession(() => sampleTheme.value, {
  active: () => mainStore.windowActive,
  focus: () => preferencesStore.focus,
  ready: () => init.value && !pickerPreview.value && !activeThemePreview.value
})

function setThemePreview(draft: LocalTheme | null, documentId?: string): void {
  themePreview.value = draft && documentId ? { theme: draft, documentId, sourceId: theme.value } : undefined
}

function openAiChat(): void {
  layoutStore.revealPanel('documentChat')
}

async function openHistoryConversation(chatId: string, turnId: string): Promise<void> {
  preferredHistoryType.value = null
  openAiChat()
  await nextTick()
  await sideBar.value?.showHistoryTurn(chatId, turnId)
}

watch(() => preferencesStore.codeBlockTheme, applyCodeBlockTheme, { immediate: true })

const previewingGlass = computed(() => !!glassTheme(pickerPreview.value ?? ''))
watch(previewingGlass, (preview, _previous, onCleanup) => {
  if (!preview) return
  window.electron.ipcRenderer.send('mt::glass::preview', true)
  onCleanup(() => window.electron.ipcRenderer.send('mt::glass::preview', false))
})
watch([pickerPreview, activeThemePreview], ([picker, draft]) => {
  document.documentElement.toggleAttribute('data-glass-preview', picker ? !previewingGlass.value : !!draft)
})

let renderedThemeState = ''
const glassBackground = computed(() => glassTheme(sampleTheme.value, preferencesStore)?.background)
watch([sampleTheme, plugins, glassBackground], ([current]) => {
  const id = typeof current === 'string' ? current : current.id
  const source = addThemeStyle(id, typeof current === 'string' ? undefined : [current], preferencesStore)
  renderedThemeState = appliedThemeRevisionInput(id, source)
})

watch(customCss, (value, oldValue) => {
  if (value !== oldValue) {
    addCustomStyle({
      customCss: value
    })
  }
})

watch(zoom, (zoomValue) => {
  window.electron.webFrame.setZoomFactor(zoomValue)
})

function fileDragKind(data: DataTransfer) {
  const items = Array.from(data.items).filter(item => item.kind === 'file')
  if (items.length > 1) return 'document'
  const type = items[0]?.type
  // Explorer can withhold the filename and MIME type until the drop.
  if (!type || type === 'application/octet-stream') return 'unknown'
  return /^(image|video)\//.test(type) ? 'media' : 'document'
}

function isMarkdownEditorDropTarget(target: EventTarget | null): { overEditor: boolean; editable: boolean } {
  if (!(target instanceof Element)) return { overEditor: false, editable: false }
  const editorEl = target.closest('.mu-editor, .source-code')
  if (!editorEl) return { overEditor: false, editable: false }
  const paneEl = editorEl.closest('[data-pane-id]')
  const paneId = paneEl?.getAttribute('data-pane-id')
  const paneFile = paneId ? editorStore.getPaneActiveFile(paneId) : currentFile.value
  if (
    !paneFile ||
    paneFile.isLearningCenter ||
    isCodePath(paneFile.pathname) ||
    isPdfPath(paneFile.pathname) ||
    isImageViewerPath(paneFile.pathname) ||
    isDrawingPath(paneFile.pathname || paneFile.filename)
  ) {
    return { overEditor: false, editable: false }
  }
  return { overEditor: true, editable: !paneFile.readOnly }
}

function handleWindowDragOver(event: DragEvent) {
  if (event.target instanceof Element && event.target.closest('.drawing-canvas')) return
  const data = event.dataTransfer
  if (!data?.types.length) return
  if (data.types.includes('Files')) {
    const kind = fileDragKind(data)
    const dropTarget = isMarkdownEditorDropTarget(event.target)
    event.preventDefault()
    if (kind === 'document' || kind === 'unknown') {
      if (timer.value) clearTimeout(timer.value)
      timer.value = setTimeout(() => {
        showImport.value = false
        unknownFileDrag.value = false
      }, 300)
      unknownFileDrag.value = kind === 'unknown'
      showImport.value = kind === 'document'
    }
    data.dropEffect = kind === 'media' && dropTarget.overEditor && !dropTarget.editable ? 'none' : 'copy'
  } else if (!data.types.includes('text/uri-list')) {
    event.stopPropagation()
    data.dropEffect = 'none'
  }
}

function handleWindowDrop(event: DragEvent) {
  unknownFileDrag.value = false
  if (event.target instanceof Element && event.target.closest('.drawing-canvas')) return
  const data = event.dataTransfer
  if (!data?.types.includes('Files')) return
  const items = Array.from(data.items).filter(item => item.kind === 'file')
  const files = data.files.length
    ? Array.from(data.files)
    : items.map(item => item.getAsFile()).filter(file => file !== null)
  if (!files.length) return
  const mediaOnly = files.every(file => isImageFile(file) || isImageViewerPath(file.name) || file.type.startsWith('video/') || videoMime(file.name))
  if (mediaOnly && !items.some(item => item.webkitGetAsEntry()?.isDirectory)) {
    const dropTarget = isMarkdownEditorDropTarget(event.target)
    if (dropTarget.overEditor) {
      if (!dropTarget.editable) event.preventDefault()
      return
    }
    const imagePaths = files
      .map(file => window.electron.webUtils.getPathForFile(file))
      .filter(pathname => pathname && isImageViewerPath(pathname))
    event.preventDefault()
    event.stopPropagation()
    showImport.value = false
    if (imagePaths.length) {
      window.electron.ipcRenderer.send('mt::window::drop', imagePaths)
    }
    return
  }
  const paths = files.map(file => window.electron.webUtils.getPathForFile(file)).filter(Boolean)
  if (paths.length) {
    event.preventDefault()
    event.stopPropagation()
    showImport.value = false
    if (paths.length === 1 && isDrawingPath(paths[0])) {
      openDrawing(paths[0])
      return
    }
    window.electron.ipcRenderer.send('mt::window::drop', paths)
  }
}

let stopSidebarContextMenu: (() => void) | undefined
let stopWindowSession: (() => void) | undefined
let stopEditListener: (() => void) | undefined
let stopViewListener: (() => void) | undefined
let stopSkillDocuments: (() => void) | undefined
let stopAppliedThemeHistory: (() => void) | undefined
let stopSpellchecker: (() => void) | undefined
onUnmounted(() => {
  stopSpellchecker?.()
  bus.off('drawing::new', newDrawing)
  bus.off('drawing::insert', insertNewDrawing)
  bus.off('drawing::insert-at', insertSlashDrawing)
  bus.off('drawing::open', openDrawing)
  bus.off('drawing::open-embedded', openEmbeddedDrawing)
  bus.off('drawing::open-linked', openLinkedDrawing)
  window.removeEventListener('dragover', handleWindowDragOver)
  window.removeEventListener('drop', handleWindowDrop, true)
  if (timer.value) clearTimeout(timer.value)
  stopSidebarContextMenu?.()
  stopWindowSession?.()
  stopEditListener?.()
  stopViewListener?.()
  stopSkillDocuments?.()
  stopAppliedThemeHistory?.()
})

onMounted(async () => {
  stopAppliedThemeHistory = window.electron.ipcRenderer.on('mt::theme::show-active-history', () => { preferredHistoryType.value = 'theme' })
  bus.on('drawing::new', newDrawing)
  bus.on('drawing::insert', insertNewDrawing)
  bus.on('drawing::insert-at', insertSlashDrawing)
  bus.on('drawing::open', openDrawing)
  bus.on('drawing::open-embedded', openEmbeddedDrawing)
  bus.on('drawing::open-linked', openLinkedDrawing)
  const initial = window.marktext?.initialState
  const initialTheme = initial?.theme || DEFAULT_STYLE.theme
  if (initial) preferencesStore.SET_USER_PREFERENCE({ ...initial, theme: initialTheme })
  // The window URL is fixed at creation and can outlive changes to preferences.
  const source = addStyles({
    theme: initialTheme,
    localThemes: preferencesStore.localThemes,
    glassColors: preferencesStore,
    codeFontFamily: initial?.codeFontFamily ?? DEFAULT_STYLE.codeFontFamily,
    codeFontSize: initial?.codeFontSize ?? DEFAULT_STYLE.codeFontSize,
    hideScrollbar: initial?.hideScrollbar ?? DEFAULT_STYLE.hideScrollbar
  })
  renderedThemeState = appliedThemeRevisionInput(initialTheme, source)

  mainStore.LISTEN_WIN_STATUS()
  const commandsReady = commandCenterStore.LISTEN_COMMAND_CENTER_BUS()
  layoutStore.LISTEN_FOR_LAYOUT()
  stopEditListener = listenForMainStore.LISTEN_FOR_EDIT()
  stopViewListener = listenForMainStore.LISTEN_FOR_VIEW()
  listenForMainStore.LISTEN_FOR_SHOW_DIALOG()
  listenForMainStore.LISTEN_FOR_PANDOC_EXPORT()
  listenForMainStore.LISTEN_FOR_PARAGRAPH_INLINE_STYLE()
  projectStore.LISTEN_FOR_UPDATE_PROJECT()
  projectStore.LISTEN_FOR_LOAD_PROJECT()
  stopSidebarContextMenu = projectStore.LISTEN_FOR_SIDEBAR_CONTEXT_MENU()
  preferencesStore.LISTEN_FOR_USER_PREFERENCE()
  window.electron.ipcRenderer.send('mt::ask-for-user-data')
  editorStore.LISTEN_SCREEN_SHOT()
  editorStore.LISTEN_FOR_READING_MODE()
  editorStore.LISTEN_FOR_SAVE_AS()
  editorStore.LISTEN_FOR_MOVE_TO()
  editorStore.LISTEN_FOR_SAVE()
  stopSpellchecker = registerWindowSpellchecker()
  editorStore.REGISTER_EDITOR_COMMANDS()
  editorStore.LISTEN_FOR_RENAME()
  editorStore.LISTEN_FOR_SET_LINE_ENDING()
  editorStore.LISTEN_FOR_SET_ENCODING()
  editorStore.LISTEN_FOR_SET_FINAL_NEWLINE()
  editorStore.LISTEN_FOR_NEW_TAB()
  editorStore.LISTEN_FOR_CLOSE_TAB()
  editorStore.LISTEN_FOR_TAB_CYCLE()
  editorStore.LISTEN_FOR_SWITCH_TABS()
  editorStore.LISTEN_FOR_PRINT_SERVICE_CLEARUP()
  editorStore.LISTEN_FOR_EXPORT_SUCCESS()
  editorStore.LISTEN_FOR_FILE_CHANGE()
  editorStore.LISTEN_FOR_RELOAD_IMAGES()
  editorStore.LISTEN_FOR_CONTEXT_MENU()

  notificationStore.listenForNotification()

  const [stopSession] = await Promise.all([startWindowSession(), commandsReady])
  stopWindowSession = stopSession
  requestIdleCallback(() => {
    if (document.querySelector('.source-code')) return
    const { codeFontFamily, codeFontSize } = preferencesStore
    prewarmSourceEditor(codeFontFamily || DEFAULT_STYLE.codeFontFamily, codeFontSize)
  })
  log.info(`[editor ${window.marktext?.env?.windowId}] session ready tabs=${editorStore.tabs.length} sidebar=${layoutStore.effectiveLeftVisible} tabBar=${showTabBar.value}`)
  stopSkillDocuments = serveSkillDocuments(editorStore, readMarkdown, editMarkdown, () => renderedThemeState)

  window.addEventListener('dragover', handleWindowDragOver)
  window.addEventListener('drop', handleWindowDrop, true)
})
</script>

<style scoped>
.drawing-dialog-canvas {
  position: relative;
  height: min(75vh, 780px);
}

.editor-container {
  --editorToolbarHeight: 36px;
  display: flex;
  flex-direction: column;
  position: absolute;
  inset: 0;
}
.editor-container .hide {
  z-index: -1;
  opacity: 0;
  position: absolute;
  left: -10000px;
}
.editor-workspace {
  position: relative;
  display: flex;
  flex: 1;
  min-height: 0;
  /* Translucent sidebar themes need an opaque surface over the window backdrop. */
  background: var(--editorBgColor);
}

.editor-middle {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  position: relative;
}
/* Keep the original painted until the iframe has acknowledged its first frame. */
.editor-middle:has(> .theme-sample[aria-hidden="false"]) > :is(.editor-workspace-root, .recent-files-projects)[inert] {
  content-visibility: hidden;
}
.theme-picker-trigger {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: min(190px, 22vw);
  padding: 4px 6px;
  border: none;
  border-radius: 5px;
  background: transparent;
  color: inherit;
  font-size: 12px;
  opacity: 0.75;
  cursor: pointer;
}
.theme-picker-trigger span {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.theme-picker-trigger svg { width: 15px; height: 15px; flex: none; }
.theme-picker-trigger:is(:hover, :focus-visible, [aria-expanded="true"]) { opacity: 1; background: var(--themeColor10); }
.theme-picker-trigger.previewing { color: var(--themeColor); }
:global(.is-multi-pane .theme-picker-trigger span) { display: none; }
.theme-preview-status {
  padding: 2px 6px;
  border: 0;
  border-radius: 4px;
  background: var(--themeColor10);
  color: var(--themeColor);
  font: inherit;
  cursor: pointer;
}
</style>
