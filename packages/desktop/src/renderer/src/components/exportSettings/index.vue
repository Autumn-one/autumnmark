<template>
  <div class="print-settings-dialog">
    <el-dialog
      v-model="showExportSettingsDialog"
      :show-close="false"
      :modal="true"
      custom-class="ag-dialog-table"
      width="min(500px, 94vw)"
      @closed="onClosed"
    >
      <h3>{{ t(isWindowPng ? 'menu.file.exportWindowPng' : isPng ? 'menu.file.exportPng' : 'exportSettings.title') }}</h3>
      <p
        v-if="isWindowPng"
        class="window-description"
      >
        {{ t('pngExport.windowHint') }}
      </p>
      <el-tabs
        v-else
        v-model="activeName"
      >
        <el-tab-pane
          v-if="!isPng"
          :label="isPptx ? t('exportSettings.pptx.slideTab') : t('exportSettings.page.label')"
          name="page"
        >
          <div v-if="isPptx">
            <text-box
              :description="t('exportSettings.pptx.presentationTitle')"
              :input="pptxTitle"
              :emit-time="0"
              :on-change="(value: unknown) => onSelectChange('pptxTitle', value)"
            />
            <cur-select
              :description="t('exportSettings.pptx.aspectRatio')"
              :value="pptxAspectRatio"
              :options="pptxAspectRatioList"
              :on-change="(value: unknown) => onSelectChange('pptxAspectRatio', value)"
            />
            <cur-select
              :description="t('exportSettings.pptx.headingLevel')"
              :value="pptxHeadingLevel"
              :options="pptxHeadingLevelList"
              :on-change="(value: unknown) => onSelectChange('pptxHeadingLevel', value)"
            />
            <bool
              :description="t('exportSettings.pptx.showSlideNumbers')"
              :bool="pptxShowSlideNumbers"
              :on-change="(value: unknown) => onSelectChange('pptxShowSlideNumbers', value)"
            />
            <bool
              :description="t('exportSettings.pptx.includeFrontMatterCover')"
              :bool="pptxIncludeFrontMatterCover"
              :on-change="(value: unknown) => onSelectChange('pptxIncludeFrontMatterCover', value)"
            />
          </div>

          <div v-if="!isPrintable && !isPptx">
            <text-box
              :description="t('exportSettings.page.pageTitle')"
              :input="htmlTitle"
              :emit-time="0"
              :on-change="(value: unknown) => onSelectChange('htmlTitle', value)"
            />
          </div>

          <div v-if="isPrintable && !isPptx">
            <div v-if="exportType === 'pdf'">
              <text-box
                :description="t('exportSettings.page.pdfTitle')"
                :notes="t('exportSettings.page.pdfTitleHint')"
                :input="pdfTitle"
                :emit-time="0"
                :on-change="(value: unknown) => onSelectChange('pdfTitle', value)"
              />
              <cur-select
                class="page-size-select"
                :description="t('exportSettings.page.pageSize')"
                :value="pageSize"
                :options="pageSizeList"
                :on-change="(value: unknown) => onSelectChange('pageSize', value)"
              />
              <div
                v-if="pageSize === 'custom'"
                class="row"
              >
                <div>{{ t('exportSettings.page.widthHeight') }}</div>
                <el-input-number
                  v-model="pageSizeWidth"
                  size="mini"
                  controls-position="right"
                  :min="100"
                />
                <el-input-number
                  v-model="pageSizeHeight"
                  size="mini"
                  controls-position="right"
                  :min="100"
                />
              </div>

              <bool
                :description="t('exportSettings.page.landscapeOrientation')"
                :bool="isLandscape"
                :on-change="(value: unknown) => onSelectChange('isLandscape', value)"
              />
            </div>

            <div class="row">
              <div class="description">
                {{ t('exportSettings.page.pageMargin') }}
              </div>
              <div>
                <div class="label">
                  {{ t('exportSettings.page.topBottom') }}
                </div>
                <el-input-number
                  v-model="pageMarginTop"
                  size="mini"
                  controls-position="right"
                  :min="0"
                  :max="100"
                />
                <el-input-number
                  v-model="pageMarginBottom"
                  size="mini"
                  controls-position="right"
                  :min="0"
                  :max="100"
                />
              </div>
              <div>
                <div class="label">
                  {{ t('exportSettings.page.leftRight') }}
                </div>
                <el-input-number
                  v-model="pageMarginLeft"
                  size="mini"
                  controls-position="right"
                  :min="0"
                  :max="100"
                />
                <el-input-number
                  v-model="pageMarginRight"
                  size="mini"
                  controls-position="right"
                  :min="0"
                  :max="100"
                />
              </div>
            </div>
          </div>
        </el-tab-pane>
        <el-tab-pane
          :label="t('exportSettings.style.label')"
          name="style"
        >
          <bool
            :description="t('exportSettings.style.overwriteThemeFont')"
            :bool="fontSettingsOverwrite"
            :on-change="(value: unknown) => onSelectChange('fontSettingsOverwrite', value)"
          />
          <div v-if="fontSettingsOverwrite">
            <font-text-box
              :description="t('exportSettings.style.fontFamily')"
              :value="fontFamily"
              :on-change="(value: unknown) => onSelectChange('fontFamily', value)"
            />
            <template v-if="!isPptx">
              <range
                :description="t('exportSettings.style.fontSize')"
                :value="fontSize"
                :min="8"
                :max="32"
                unit="px"
                :step="1"
                :on-change="(value: unknown) => onSelectChange('fontSize', value)"
              />
              <range
                :description="t('exportSettings.style.lineHeight')"
                :value="lineHeight"
                :min="1.0"
                :max="2.0"
                :step="0.1"
                :on-change="(value: unknown) => onSelectChange('lineHeight', value)"
              />
            </template>
          </div>
          <template v-if="!isPptx">
            <bool
              :description="t('exportSettings.autoNumberingHeadings')"
              :bool="autoNumberingHeadings"
              :on-change="(value: unknown) => onSelectChange('autoNumberingHeadings', value)"
            />
            <bool
              :description="t('exportSettings.showFrontMatter')"
              :bool="showFrontMatter"
              :on-change="(value: unknown) => onSelectChange('showFrontMatter', value)"
            />
          </template>
        </el-tab-pane>
        <el-tab-pane
          :label="t('exportSettings.theme.label')"
          name="theme"
        >
          <div v-if="isPptx">
            <div class="text">
              {{ t('exportSettings.pptx.themeDescription') }}
            </div>
            <cur-select
              :description="t('exportSettings.theme.theme')"
              :value="pptxTheme"
              :options="pptxThemeList"
              :on-change="(value: unknown) => onSelectChange('pptxTheme', value)"
            />
          </div>
          <div v-else>
            <div class="text">
              {{ t('exportSettings.theme.description') }}
            </div>
            <cur-select
              :description="t('exportSettings.theme.theme')"
              :more="`${END_USER_DOCS_URL}/EXPORT_THEMES.md`"
              :value="theme"
              :options="themeList"
              :on-change="(value: unknown) => onSelectChange('theme', value)"
            />
          </div>
        </el-tab-pane>
        <el-tab-pane
          v-if="isPrintable && !isPptx"
          :label="t('exportSettings.headerFooter.label')"
          name="header"
        >
          <div class="text">
            {{ t('exportSettings.headerFooter.description') }}
          </div>
          <cur-select
            :description="t('exportSettings.headerFooter.headerType')"
            :value="headerType"
            :options="headerFooterTypes"
            :on-change="(value: unknown) => onSelectChange('headerType', value)"
          />
          <text-box
            v-if="headerType === 2"
            :description="t('exportSettings.headerFooter.leftHeaderText')"
            :input="headerTextLeft"
            :emit-time="0"
            :on-change="(value: unknown) => onSelectChange('headerTextLeft', value)"
          />
          <text-box
            v-if="headerType !== 0"
            :description="t('exportSettings.headerFooter.mainHeaderText')"
            :input="headerTextCenter"
            :emit-time="0"
            :on-change="(value: unknown) => onSelectChange('headerTextCenter', value)"
          />
          <text-box
            v-if="headerType === 2"
            :description="t('exportSettings.headerFooter.rightHeaderText')"
            :input="headerTextRight"
            :emit-time="0"
            :on-change="(value: unknown) => onSelectChange('headerTextRight', value)"
          />

          <cur-select
            :description="t('exportSettings.headerFooter.footerType')"
            :value="footerType"
            :options="headerFooterTypes"
            :on-change="(value: unknown) => onSelectChange('footerType', value)"
          />
          <text-box
            v-if="footerType === 2"
            :description="t('exportSettings.headerFooter.leftFooterText')"
            :input="footerTextLeft"
            :emit-time="0"
            :on-change="(value: unknown) => onSelectChange('footerTextLeft', value)"
          />
          <text-box
            v-if="footerType !== 0"
            :description="t('exportSettings.headerFooter.mainFooterText')"
            :input="footerTextCenter"
            :emit-time="0"
            :on-change="(value: unknown) => onSelectChange('footerTextCenter', value)"
          />
          <text-box
            v-if="footerType === 2"
            :description="t('exportSettings.headerFooter.rightFooterText')"
            :input="footerTextRight"
            :emit-time="0"
            :on-change="(value: unknown) => onSelectChange('footerTextRight', value)"
          />

          <bool
            :description="t('exportSettings.headerFooter.customizeStyle')"
            :bool="headerFooterCustomize"
            :on-change="(value: unknown) => onSelectChange('headerFooterCustomize', value)"
          />

          <div v-if="headerFooterCustomize">
            <bool
              :description="t('exportSettings.headerFooter.allowStyled')"
              :bool="headerFooterStyled"
              :on-change="(value: unknown) => onSelectChange('headerFooterStyled', value)"
            />
            <range
              :description="t('exportSettings.headerFooter.fontSize')"
              :value="headerFooterFontSize"
              :min="8"
              :max="20"
              unit="px"
              :step="1"
              :on-change="(value: unknown) => onSelectChange('headerFooterFontSize', value)"
            />
          </div>
        </el-tab-pane>

        <el-tab-pane
          v-if="!isPptx"
          :label="t('exportSettings.toc.label')"
          name="toc"
        >
          <p class="text">
            {{ t('exportSettings.toc.description') }}
          </p>
          <bool
            :description="t('exportSettings.toc.includeTopHeading')"
            :detailed-description="t('exportSettings.toc.includeTopHeadingDetail')"
            :bool="tocIncludeTopHeading"
            :on-change="(value: unknown) => onSelectChange('tocIncludeTopHeading', value)"
          />
          <text-box
            :description="t('exportSettings.toc.title')"
            :input="tocTitle"
            :emit-time="0"
            :on-change="(value: unknown) => onSelectChange('tocTitle', value)"
          />
        </el-tab-pane>
      </el-tabs>
      <div
        v-if="isPng"
        class="png-actions"
      >
        <button
          class="button"
          @click="handleClicked('copy')"
        >
          {{ t('pngExport.copy') }}
        </button>
        <button
          class="button"
          @click="handleClicked('saveAndCopy')"
        >
          {{ t('pngExport.saveAndCopy') }}
        </button>
        <button
          class="button-primary"
          @click="handleClicked('save')"
        >
          {{ t('pngExport.save') }}
        </button>
      </div>
      <div
        v-else
        class="button-controlls"
      >
        <button
          class="button-primary"
          @click="handleClicked()"
        >
          {{ t('exportSettings.export') }}
        </button>
      </div>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount, watch, type Ref } from 'vue'
import type { PngAction } from '@shared/types/pngExport'
import { isPdfPath } from '@shared/pdf'
import { isImageViewerPath } from '@shared/imageViewer'
import { isCodePath } from '@shared/sourceView'
import { isDrawingPath } from '@/util/drawingPaths'
import { useEditorStore } from '@/store/editor'
import { exportPng } from '@/services/pngExport'
import notice from '@/services/notification'
import bus from '../../bus'
import { loadExportSettings, saveExportSettings } from './persistence'
import Bool from '@/prefComponents/common/bool/index.vue'
import CurSelect from '@/prefComponents/common/select/index.vue'
import FontTextBox from '@/prefComponents/common/fontTextBox/index.vue'
import Range from '@/prefComponents/common/range/index.vue'
import TextBox from '@/prefComponents/common/textBox/index.vue'
import {
  getPageSizeList,
  getHeaderFooterTypes,
  getExportThemeList,
  getPptxAspectRatioList,
  getPptxHeadingLevelList,
  getPptxThemeList
} from './exportOptions'
import type { PrefSelectOption } from '@/prefComponents/common/types'
import { useI18n } from 'vue-i18n'
import { END_USER_DOCS_URL } from '@shared/brand'

const { t } = useI18n()

const exportType = ref('')
const isWindowPng = computed(() => exportType.value === 'windowPng')
const isPng = computed(() => exportType.value === 'png' || isWindowPng.value)
const isPptx = computed(() => exportType.value === 'pptx')
const themesLoaded = ref(false)
const isPrintable = ref(true)
const showExportSettingsDialog = ref(false)
const activeName = ref('page')
const htmlTitle = ref('')
// Intentionally excluded from persistableSettings so one export's PDF title does not carry over to the next document.
const pdfTitle = ref('')
const pptxTitle = ref('')
const pptxAspectRatio = ref('16x9')
const pptxHeadingLevel = ref(2)
const pptxTheme = ref('light')
const pptxShowSlideNumbers = ref(true)
const pptxIncludeFrontMatterCover = ref(true)
const pptxAspectRatioList = ref(getPptxAspectRatioList())
const pptxHeadingLevelList = ref(getPptxHeadingLevelList())
const pptxThemeList = ref(getPptxThemeList())
const pageSize = ref('A4')
const pageSizeWidth = ref(210)
const pageSizeHeight = ref(297)
const isLandscape = ref(false)
const pageMarginTop = ref(20)
const pageMarginRight = ref(15)
const pageMarginBottom = ref(20)
const pageMarginLeft = ref(15)
const fontSettingsOverwrite = ref(false)
const fontFamily = ref('Default')
const fontSize = ref(14)
const lineHeight = ref(1.5)
const autoNumberingHeadings = ref(false)
const showFrontMatter = ref(false)
const theme = ref('default')
const localExportThemes = ref<PrefSelectOption<string>[]>([])
const themeList = computed(() => [...getExportThemeList(exportType.value), ...localExportThemes.value])
const pageSizeList = ref(getPageSizeList())
const headerFooterTypes = ref(getHeaderFooterTypes())
const headerType = ref(0)
const headerTextLeft = ref('')
const headerTextCenter = ref('')
const headerTextRight = ref('')
const footerType = ref(0)
const footerTextLeft = ref('')
const footerTextCenter = ref('')
const footerTextRight = ref('')
const headerFooterCustomize = ref(false)
const headerFooterStyled = ref(true)
const headerFooterFontSize = ref(12)
const tocTitle = ref('')
const tocIncludeTopHeading = ref(true)

// #2287 — persist the chosen export options across sessions. Every option ref
// is registered here; changes are saved to localStorage and restored on mount.
const persistableSettings: Record<string, Ref<unknown>> = {
  htmlTitle,
  pageSize,
  pageSizeWidth,
  pageSizeHeight,
  isLandscape,
  pageMarginTop,
  pageMarginRight,
  pageMarginBottom,
  pageMarginLeft,
  fontSettingsOverwrite,
  fontFamily,
  fontSize,
  lineHeight,
  autoNumberingHeadings,
  showFrontMatter,
  theme,
  headerType,
  headerTextLeft,
  headerTextCenter,
  headerTextRight,
  footerType,
  footerTextLeft,
  footerTextCenter,
  footerTextRight,
  headerFooterCustomize,
  headerFooterStyled,
  headerFooterFontSize,
  tocTitle,
  tocIncludeTopHeading,
  pptxAspectRatio,
  pptxHeadingLevel,
  pptxTheme,
  pptxShowSlideNumbers,
  pptxIncludeFrontMatterCover
}

const restoreExportSettings = () => {
  const saved = loadExportSettings()
  for (const [key, settingRef] of Object.entries(persistableSettings)) {
    if (key in saved) settingRef.value = saved[key]
  }
}

let previousSettings: Record<string, unknown> | undefined
let resolveClose: (() => void) | undefined

const onClosed = () => {
  if (previousSettings) {
    for (const [key, setting] of Object.entries(persistableSettings)) setting.value = previousSettings[key]
    previousSettings = undefined
  }
  resolveClose?.()
  resolveClose = undefined
}

watch(Object.values(persistableSettings), () => {
  if (isPng.value) return
  saveExportSettings(
    Object.fromEntries(
      Object.entries(persistableSettings).map(([key, settingRef]) => [key, settingRef.value])
    )
  )
})

onMounted(() => {
  restoreExportSettings()
  bus.on('showExportDialog', showDialog)
  bus.on('language-changed', updateTranslations)
})

onBeforeUnmount(() => {
  bus.off('showExportDialog', showDialog)
  bus.off('language-changed', updateTranslations)
})

const updateTranslations = () => {
  pageSizeList.value = getPageSizeList()
  headerFooterTypes.value = getHeaderFooterTypes()
  pptxAspectRatioList.value = getPptxAspectRatioList()
  pptxHeadingLevelList.value = getPptxHeadingLevelList()
  pptxThemeList.value = getPptxThemeList()
}

const showDialog = (type: unknown) => {
  const exportTypeValue = String(type ?? '')
  if (showExportSettingsDialog.value || previousSettings || resolveClose) return
  const file = useEditorStore().currentFile
  if (exportTypeValue !== 'windowPng' && (!file || isPdfPath(file.pathname) || isImageViewerPath(file.pathname))) return
  if (exportTypeValue === 'png' && (isCodePath(file?.pathname) || isDrawingPath(file?.pathname || file?.filename || ''))) {
    void notice.notify({ message: t('pngExport.markdownOnly'), type: 'info' }).catch(() => {})
    return
  }
  exportType.value = exportTypeValue
  if (exportTypeValue === 'png') {
    previousSettings = Object.fromEntries(Object.entries(persistableSettings).map(([key, setting]) => [key, setting.value]))
    theme.value = 'default'
    activeName.value = 'style'
  }
  pdfTitle.value = ''
  pptxTitle.value = ''
  isPrintable.value = !isPng.value && exportTypeValue !== 'styledHtml' && exportTypeValue !== 'pptx'
  if (exportTypeValue === 'pptx' && (activeName.value === 'header' || activeName.value === 'toc')) {
    activeName.value = 'page'
  } else if (!isPrintable.value && activeName.value === 'header') {
    activeName.value = 'page'
  }

  showExportSettingsDialog.value = true
  bus.emit('editor-blur')

  if (!themesLoaded.value) {
    themesLoaded.value = true
    loadThemesFromDisk()
  }
}

const handleClicked = (pngAction?: PngAction) => {
  if (!showExportSettingsDialog.value) return
  if (isWindowPng.value && pngAction) {
    const closed = new Promise<void>(resolve => { resolveClose = resolve })
    const pathname = useEditorStore().currentFile?.pathname ?? undefined
    showExportSettingsDialog.value = false
    void exportPng({ target: 'window', action: pngAction, pathname }, async() => {
      await closed
      return ''
    })
    return
  }
  const options: Record<string, unknown> = {
    type: exportType.value,
    pngAction,
    pageSize: pageSize.value,
    pageSizeWidth: pageSizeWidth.value,
    pageSizeHeight: pageSizeHeight.value,
    isLandscape: isLandscape.value,
    pageMarginTop: pageMarginTop.value,
    pageMarginRight: pageMarginRight.value,
    pageMarginBottom: pageMarginBottom.value,
    pageMarginLeft: pageMarginLeft.value,
    autoNumberingHeadings: autoNumberingHeadings.value,
    showFrontMatter: showFrontMatter.value,
    theme: theme.value === 'default' ? null : theme.value,
    tocTitle: tocTitle.value || t('exportSettings.toc.label'),
    tocIncludeTopHeading: tocIncludeTopHeading.value
  }

  if (exportType.value === 'styledHtml') {
    options.htmlTitle = htmlTitle.value
  }
  if (exportType.value === 'pdf') {
    options.pdfTitle = pdfTitle.value
  }
  if (exportType.value === 'pptx') {
    options.pptxTitle = pptxTitle.value
    options.pptxAspectRatio = pptxAspectRatio.value
    options.pptxHeadingLevel = pptxHeadingLevel.value
    options.pptxTheme = pptxTheme.value
    options.pptxShowSlideNumbers = pptxShowSlideNumbers.value
    options.pptxIncludeFrontMatterCover = pptxIncludeFrontMatterCover.value
  }

  if (fontSettingsOverwrite.value) {
    Object.assign(options, {
      fontSize: fontSize.value,
      lineHeight: lineHeight.value,
      fontFamily: fontFamily.value === 'Default' ? null : fontFamily.value
    })
  }

  if (isPrintable.value && headerType.value !== 0) {
    Object.assign(options, {
      header: {
        type: headerType.value,
        left: headerTextLeft.value,
        center: headerTextCenter.value,
        right: headerTextRight.value
      }
    })
  }

  if (isPrintable.value && footerType.value !== 0) {
    Object.assign(options, {
      footer: {
        type: footerType.value,
        left: footerTextLeft.value,
        center: footerTextCenter.value,
        right: footerTextRight.value
      }
    })
  }

  if (isPrintable.value && headerFooterCustomize.value) {
    Object.assign(options, {
      headerFooterStyled: headerFooterStyled.value,
      headerFooterFontSize: headerFooterFontSize.value
    })
  }

  showExportSettingsDialog.value = false
  bus.emit('export', options)
}

const onSelectChange = (key: string, value: unknown) => {
  const state: Record<string, Ref<unknown>> = {
    htmlTitle,
    pdfTitle,
    pageSize,
    isLandscape,
    fontSettingsOverwrite,
    fontFamily,
    fontSize,
    lineHeight,
    autoNumberingHeadings,
    showFrontMatter,
    theme,
    headerType,
    headerTextLeft,
    headerTextCenter,
    headerTextRight,
    footerType,
    footerTextLeft,
    footerTextCenter,
    footerTextRight,
    headerFooterCustomize,
    headerFooterStyled,
    headerFooterFontSize,
    tocIncludeTopHeading,
    tocTitle,
    pptxTitle,
    pptxAspectRatio,
    pptxHeadingLevel,
    pptxTheme,
    pptxShowSlideNumbers,
    pptxIncludeFrontMatterCover
  }
  if (key in state) {
    state[key]!.value = value
  }
}

const loadThemesFromDisk = async () => {
  // marktext.paths is attached to `window` at runtime by bootstrap.ts but
  // isn't part of the typed contextBridge surface. Cast through `unknown`.
  const marktext = (window as unknown as { marktext?: { paths?: { userDataPath?: string } } })
    .marktext
  const userDataPath = marktext?.paths?.userDataPath
  if (!userDataPath) return
  const themeDir = window.path.join(userDataPath, 'themes/export')

  if (!(await window.fileUtils.isDirectory(themeDir))) return
  let filenames: string[]
  try {
    filenames = await window.fileUtils.readdir(themeDir)
  } catch {
    return
  }

  for (const filename of filenames) {
    const fullname = window.path.join(themeDir, filename)
    if (!/.+\.css$/i.test(filename)) continue
    if (!(await window.fileUtils.isFile(fullname))) continue
    try {
      const buf = await window.fileUtils.readFile(fullname)
      const content = buf instanceof Uint8Array ? new TextDecoder('utf-8').decode(buf) : String(buf)
      const match = content.match(/^(?:\/\*+[ \t]*([A-z0-9 -]+)[ \t]*(?:\*+\/|[\n\r])?)/)
      const label = match && match[1] ? match[1] : filename
      localExportThemes.value.push({ value: filename, label })
    } catch (e) {
      console.error('loadThemesFromDisk failed:', e)
    }
  }
}
</script>

<style scoped>
.print-settings-dialog {
  user-select: none;
}
.row {
  margin-bottom: 8px;
}
.description {
  margin-bottom: 10px;
  white-space: pre-wrap;
  word-break: break-word;
}
.label {
  margin-bottom: 5px;
}
.label ~ div {
  margin-right: 20px;
}
.text {
  white-space: pre-wrap;
  word-break: break-word;
}

.window-description {
  line-height: 1.6;
  margin: 8px 0 20px;
}

.png-actions {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
}

.png-actions button {
  font-size: 14px;
}

.button-controlls {
  margin-top: 8px;
  text-align: right;
}

.button-controlls .button-primary {
  font-size: 14px;
}

.el-tab-pane section:first-child {
  margin-top: 0;
}
</style>
<style>
.print-settings-dialog .el-dialog__body {
  padding: 0 20px 20px 20px;
}
.print-settings-dialog :is(.pref-select-item, .pref-text-box-item) {
  grid-template-columns: minmax(0, 1fr) 50%;
}
.print-settings-dialog .el-tabs__content {
  max-height: 350px;
  overflow-x: hidden;
  overflow-y: auto;
}

.print-settings-dialog .el-tabs__content::-webkit-scrollbar:vertical {
  width: 5px;
}

.el-input-number {
  & div {
    background: var(--inputBgColor);
  }
  & input {
    border: none !important;
  }
}
</style>
