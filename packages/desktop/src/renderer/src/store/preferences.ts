import { imageInsertStorage, type BottomRightButton, type UserPreferences } from '@shared/types/preferences'
import type { LocalTheme } from '@shared/localTheme'
import { DEFAULT_PICLIST_URL } from '@shared/piclist'
import { defaultToolbarItems, defaultToolbarSize, type TopFormatToolbarSize } from '@shared/preferences/toolbar'
import { defineStore } from 'pinia'
import isEqual from 'lodash/isEqual'
import { pineInkTheme, violetDiaryTheme } from 'common/theme'
import { getCurrentLanguage, setLanguage } from '../i18n'

export type EndOfLine = 'default' | 'lf' | 'crlf'
export type TitleBarStyle = 'custom' | 'native'
export type TextDirection = 'ltr' | 'rtl'
export type BulletListMarker = '*' | '+' | '-'
export type OrderListDelimiter = '.' | ')'
export type PreferHeadingStyle = 'atx' | 'setext'
export type FrontmatterType = '-' | ';' | '{' | '+'
export type SequenceTheme = 'hand' | 'simple'
export type ImageInsertAction = UserPreferences['imageInsertAction']
export type ImageRelativeDirectoryBase = 'file' | 'root'
export type FileSortBy = 'created' | 'modified' | 'title'
export type FileSortOrder = 'asc' | 'desc'

export interface PreferencesState {
  automaticUpdates: boolean
  autoSave: boolean
  documentHistoryEnabled: boolean
  documentHistoryMaxSizeMb: number
  autoSaveDelay: number
  titleBarStyle: TitleBarStyle | string
  showStargazerBadge: boolean
  switchTabOnPress: boolean
  openFilesInNewWindow: boolean
  openFolderInNewWindow: boolean
  zoom: number
  hideScrollbar: boolean
  wordWrapInToc: boolean
  tocPosition: 'left' | 'right'
  fileSortBy: FileSortBy | string
  fileSortOrder: FileSortOrder | string
  defaultOpenMode: 'edit' | 'read'
  startUpAction: UserPreferences['startUpAction']
  restoreLayoutState: boolean
  restoreEditors: boolean
  restoreViewState: boolean
  rememberDocumentScrollPosition: boolean
  defaultDirectoryToOpen: string
  treePathExcludePatterns: string[]
  language: string
  showPandocConvert: boolean

  editorLayout: UserPreferences['editorLayout']
  editorBottomBarStyle: UserPreferences['editorBottomBarStyle']
  hiddenBottomRightButtons: BottomRightButton[]
  showTopFormatToolbar: boolean
  topFormatToolbarItems: string[]
  topFormatToolbarExpanded: boolean
  topFormatToolbarSize: TopFormatToolbarSize
  splitSourcePosition: UserPreferences['splitSourcePosition']
  splitPreviewTaskToggle: boolean
  splitPreviewHighlight: boolean
  splitPreviewHighlightStyle: UserPreferences['splitPreviewHighlightStyle']
  splitPreviewHighlightEdgeColor: string
  editorFontFamily: string
  fontSize: number
  lineHeight: number
  codeFontSize: number
  codeFontFamily: string
  codeBlockTheme: UserPreferences['codeBlockTheme']
  codeBlockLineNumbers: boolean
  sourceCodeLineNumbers: boolean
  trimUnnecessaryCodeBlockEmptyLines: boolean
  compactMode: boolean
  compactImageMaxHeight: number
  compactVideoMaxHeight: number
  compactCodeMaxLines: number
  wrapCodeBlocks: boolean
  editorLineWidth: string

  autoPairBracket: boolean
  autoPairMarkdownSyntax: boolean
  autoPairQuote: boolean
  endOfLine: EndOfLine | string
  defaultEncoding: string
  autoGuessEncoding: boolean
  autoNormalizeLineEndings: boolean

  trimTrailingNewline: number
  textDirection: TextDirection | string
  hideQuickInsertHint: boolean
  imageInsertAction: ImageInsertAction
  embedVideos: boolean
  imagePreferRelativeDirectory: boolean
  imageRelativeDirectoryBase: ImageRelativeDirectoryBase | string
  imageRelativeDirectoryName: string
  hideLinkPopup: boolean
  autoCheck: boolean
  selectAllBehavior: UserPreferences['selectAllBehavior']
  translationEnabled: UserPreferences['translationEnabled']
  translationButton: UserPreferences['translationButton']
  translationService: UserPreferences['translationService']
  translationLanguage: UserPreferences['translationLanguage']
  translationModel: UserPreferences['translationModel']
  translationPrompt: UserPreferences['translationPrompt']
  copyParagraphNewlines: UserPreferences['copyParagraphNewlines']

  preferLooseListItem: boolean
  bulletListMarker: BulletListMarker | string
  orderListDelimiter: OrderListDelimiter | string
  preferHeadingStyle: PreferHeadingStyle | string
  tabSize: number | 'tab'
  listIndentation: number
  frontmatterType: FrontmatterType | string
  cjkEmphasis: boolean
  superSubScript: boolean
  footnote: boolean
  texMathDollars: boolean
  texMathGfm: boolean
  texMathSingleBackslash: boolean
  texMathDoubleBackslash: boolean
  fancyLists: boolean
  highlightSyntax: boolean
  inlineDiff: boolean
  multilineBlockquote: boolean
  githubAlerts: boolean
  isHtmlEnabled: boolean
  softNewlineAsSpace: boolean
  embedDrawings: boolean
  newDrawingView: UserPreferences['newDrawingView']
  sequenceTheme: SequenceTheme | string
  mermaidLightTheme: string
  mermaidDarkTheme: string
  plantumlServer: string

  localThemes: LocalTheme[]
  theme: string
  themeExperiences: UserPreferences['themeExperiences']
  glassLightColor: string
  glassDarkColor: string
  glassDensity: number
  glassFrost: number
  glassRefractionEnabled: boolean
  glassRefraction: number
  themeMotion: UserPreferences['themeMotion']
  themeMotionReduce: boolean
  themeMotionPauseTyping: boolean
  themeMotionPauseBackground: boolean
  themeMotionDisableLargeFiles: boolean
  followSystemTheme: boolean
  lightModeTheme: string
  darkModeTheme: string
  customCss: string
  themeSystemPrompt: string

  spellcheckerEnabled: boolean
  spellcheckerNoUnderline: boolean
  spellcheckerLanguage: string

  sourceCodeModeEnabled: boolean
  openedFilesInSidebar: boolean
  autoRevealInSidebar: boolean
  openFilesInPreviewMode: boolean

  searchExclusions: string[]
  searchMaxFileSize: string
  searchIncludeHidden: boolean
  searchNoIgnore: boolean
  searchFollowSymlinks: boolean

  watcherUsePolling: boolean

  typewriter: boolean
  focus: boolean
  sourceCode: boolean

  imageFolderPath: string
  webImages: unknown[]
  lastReadAnnouncement: string | null
  cloudImages: unknown[]
  currentUploader: string
  cliScript: string
  piclistUrl: string
  piclistPicbed: string
  piclistConfigName: string
  piclistHasServerKey: boolean
  piclistKeyRevision: number
}

interface SingleSetPreferencePayload {
  type: keyof PreferencesState | string
  value: unknown
}

interface SetUserDataPayload {
  type: string
  value: unknown
}

interface ModeTogglePayload {
  type: keyof PreferencesState | 'typewriter' | 'focus' | 'sourceCode'
  checked: boolean
}

export const usePreferencesStore = defineStore('preferences', {
  state: (): PreferencesState => ({
    automaticUpdates: true,
    autoSave: false,
    documentHistoryEnabled: true,
    documentHistoryMaxSizeMb: 200,
    autoSaveDelay: 5000,
    titleBarStyle: 'custom',
    showStargazerBadge: true,
    switchTabOnPress: false,
    openFilesInNewWindow: false,
    openFolderInNewWindow: false,
    zoom: 1.0,
    hideScrollbar: false,
    wordWrapInToc: false,
    tocPosition: 'left',
    fileSortBy: 'created',
    fileSortOrder: 'asc',
    defaultOpenMode: 'edit',
    startUpAction: 'restoreAll',
    restoreLayoutState: true,
    restoreEditors: true,
    restoreViewState: true,
    rememberDocumentScrollPosition: true,
    defaultDirectoryToOpen: '',
    treePathExcludePatterns: [],
    language: 'en',
    showPandocConvert: false,

    editorLayout: 'wysiwyg',
    editorBottomBarStyle: 'bar',
    hiddenBottomRightButtons: [],
    showTopFormatToolbar: true,
    topFormatToolbarItems: [...defaultToolbarItems],
    topFormatToolbarExpanded: false,
    topFormatToolbarSize: defaultToolbarSize,
    splitSourcePosition: 'left',
    splitPreviewTaskToggle: true,
    splitPreviewHighlight: true,
    splitPreviewHighlightStyle: 'edge',
    splitPreviewHighlightEdgeColor: '#f49d1b',
    editorFontFamily: 'Open Sans',
    fontSize: 16,
    lineHeight: 1.6,
    codeFontSize: 14,
    codeFontFamily: 'DejaVu Sans Mono',
    codeBlockTheme: 'auto',
    codeBlockLineNumbers: false,
    sourceCodeLineNumbers: true,
    trimUnnecessaryCodeBlockEmptyLines: true,
    compactMode: true,
    compactImageMaxHeight: 0,
    compactVideoMaxHeight: 0,
    compactCodeMaxLines: 12,
    wrapCodeBlocks: true,
    editorLineWidth: '100%',

    autoPairBracket: true,
    autoPairMarkdownSyntax: true,
    autoPairQuote: true,
    endOfLine: 'default',
    defaultEncoding: 'utf8',
    autoGuessEncoding: true,
    autoNormalizeLineEndings: false,

    trimTrailingNewline: 2,
    textDirection: 'ltr',
    hideQuickInsertHint: false,
    imageInsertAction: 'embed',
    embedVideos: false,
    imagePreferRelativeDirectory: false,
    imageRelativeDirectoryBase: 'file',
    imageRelativeDirectoryName: 'assets',
    hideLinkPopup: false,
    autoCheck: false,
    selectAllBehavior: 'document',
    translationEnabled: true,
    translationButton: false,
    translationService: 'ai',
    translationLanguage: 'auto',
    translationModel: '',
    translationPrompt: '',
    copyParagraphNewlines: 'double',

    preferLooseListItem: true,
    bulletListMarker: '-',
    orderListDelimiter: '.',
    preferHeadingStyle: 'atx',
    tabSize: 4,
    listIndentation: 1,
    frontmatterType: '-',
    cjkEmphasis: true,
    superSubScript: false,
    footnote: true,
    texMathDollars: true,
    texMathGfm: false,
    texMathSingleBackslash: false,
    texMathDoubleBackslash: false,
    fancyLists: false,
    highlightSyntax: false,
    inlineDiff: false,
    multilineBlockquote: false,
    githubAlerts: true,
    isHtmlEnabled: true,
    softNewlineAsSpace: false,
    embedDrawings: true,
    newDrawingView: 'dialog',
    sequenceTheme: 'hand',
    mermaidLightTheme: 'default',
    mermaidDarkTheme: 'dark',
    plantumlServer: 'https://www.plantuml.com/plantuml',

    localThemes: [],
    theme: pineInkTheme.id,
    themeExperiences: [],
    glassLightColor: '',
    glassDarkColor: '',
    glassDensity: 62,
    glassFrost: 32,
    glassRefractionEnabled: false,
    glassRefraction: 82,
    themeMotion: 'gentle',
    themeMotionReduce: true,
    themeMotionPauseTyping: true,
    themeMotionPauseBackground: true,
    themeMotionDisableLargeFiles: true,
    followSystemTheme: true,
    lightModeTheme: pineInkTheme.id,
    darkModeTheme: violetDiaryTheme.id,
    customCss: '',
    themeSystemPrompt: '',

    spellcheckerEnabled: false,
    spellcheckerNoUnderline: false,
    spellcheckerLanguage: 'en-US',

    sourceCodeModeEnabled: false,
    openedFilesInSidebar: true,
    autoRevealInSidebar: true,
    openFilesInPreviewMode: true,

    searchExclusions: [],
    searchMaxFileSize: '',
    searchIncludeHidden: false,
    searchNoIgnore: false,
    searchFollowSymlinks: true,

    watcherUsePolling: false,

    // Edit modes of the current window (not part of persistent settings)
    typewriter: false, // typewriter mode
    focus: false,
    sourceCode: false, // source code mode

    imageFolderPath: '',
    webImages: [],
    lastReadAnnouncement: null,
    cloudImages: [],
    currentUploader: 'picgo',
    cliScript: '',
    piclistUrl: DEFAULT_PICLIST_URL,
    piclistPicbed: '',
    piclistConfigName: '',
    piclistHasServerKey: false,
    piclistKeyRevision: 0
  }),

  getters: {
    getAll: (state): PreferencesState => state,
    showsBottomButton: state => (id: BottomRightButton) => !state.hiddenBottomRightButtons.includes(id),
    shouldEmbedImages: (state): boolean => !!imageInsertStorage[state.imageInsertAction],
    isSourceMode: (state): boolean => state.sourceCode || state.editorLayout === 'split'
  },

  actions: {
    toggleBottomButton(id: BottomRightButton): void {
      const hidden = this.hiddenBottomRightButtons
      this.SET_SINGLE_PREFERENCE({
        type: 'hiddenBottomRightButtons',
        value: hidden.includes(id) ? hidden.filter(item => item !== id) : [...hidden, id]
      })
    },

    SET_USER_PREFERENCE(preference: Partial<PreferencesState> | Record<string, unknown>): void | Promise<void> {
      const previousLayout = this.editorLayout
      Object.keys(preference).forEach((key) => {
        const incoming = (preference as Record<string, unknown>)[key]
        if (
          typeof incoming !== 'undefined' &&
          typeof (this as unknown as Record<string, unknown>)[key] !== 'undefined'
        ) {
          ;(this as unknown as Record<string, unknown>)[key] = incoming
        }
      })
      if (this.editorLayout !== previousLayout) this.sourceCode = false

      const lang = (preference as { language?: string }).language
      if (lang && lang !== getCurrentLanguage()) {
        return setLanguage(lang)
      }
    },

    SET_MODE({ type, checked }: ModeTogglePayload): void {
      ;(this as unknown as Record<string, unknown>)[type as string] = checked
    },

    LISTEN_FOR_USER_PREFERENCE(): void {
      window.electron.ipcRenderer.on('mt::preferences::changed', (_e, preferences) => {
        this.automaticUpdates = preferences.automaticUpdates
        this.themeSystemPrompt = preferences.themeSystemPrompt
        // Every preferences broadcast clones the array, even for a change to the selected theme alone.
        if (!isEqual(this.themeExperiences, preferences.themeExperiences)) {
          this.themeExperiences = preferences.themeExperiences
        }
        this.codeBlockTheme = preferences.codeBlockTheme
      })
      window.electron.ipcRenderer.on('mt::user-preference', (_e, preferences) => {
        this.SET_USER_PREFERENCE(preferences as Partial<PreferencesState>)
      })
    },

    SET_SINGLE_PREFERENCE({ type, value }: SingleSetPreferencePayload): void {
      ;(this as unknown as Record<string, unknown>)[type as string] = value

      if (type === 'language' && typeof value === 'string') {
        setLanguage(value)
      }

      window.electron.ipcRenderer.send('mt::set-user-preference', { [type as string]: value })
    },

    SET_USER_DATA({ type, value }: SetUserDataPayload): void {
      window.electron.ipcRenderer.send('mt::set-user-data', { [type]: value })
    },

    SET_IMAGE_FOLDER_PATH(value?: string): void {
      window.electron.ipcRenderer.send('mt::ask-for-modify-image-folder-path', value)
    },

    DISPATCH_EDITOR_VIEW_STATE(viewState: Record<string, unknown>): void {
      const { windowId } = window.marktext?.env ?? { windowId: -1 }
      window.electron.ipcRenderer.send('mt::view-layout-changed', windowId, viewState)
    }
  }
})
