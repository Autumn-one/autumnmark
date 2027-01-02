import { categoryAvailable, type PreferenceCategoryId } from './categories'
import { interactionFlags } from '@shared/themeExperience'
import { bottomRightButtons, editorBottomBarStyles } from '@shared/types/preferences'
import { toolbarSizeOptions } from '@shared/preferences/toolbar'
import { t } from '@/i18n'
import english from '../../../../static/locales/en.json'
import { isMac, isWindows } from '@/util'

export interface PreferenceDefinition {
  category: PreferenceCategoryId
  group?: string
  optionLabels?: string[]
  label: string
  notes?: string
  platform?: 'mac' | 'other' | 'win'
  aliases?: string[]
  fallback?: string
  section?: 'imageFolder' | 'imageUploader'
}

const effectAliases: Record<string, string[]> = {
  selection: ['选中文字', '文本选中', '文字选中', '选中样式', '选中主题样式', '选区', '選取文字', 'Text selection'],
  writing: ['写作彩蛋'],
  scene: ['封面交互'],
  click: ['点击特效'],
  charge: ['长按蓄力'],
  wheel: ['滚轮气流'],
  circle: ['画圈召唤'],
  dwell: ['悬停聚拢'],
  stroke: ['拖动画线'],
  middle: ['中键绽放']
}

// IDs are persisted keys where available; auxiliary controls use stable UI IDs.
export const preferenceDefinitions: Record<string, PreferenceDefinition> = {
  'integration-folders': {
    group: 'preferences.categories.integration',
    category: 'general', label: 'integration.folders', notes: 'integration.add', platform: 'win',
    aliases: ['Explorer', 'context menu', '右键菜单', '右鍵選單']
  },
  'integration-files': {
    group: 'preferences.categories.integration',
    category: 'general', label: 'integration.files', notes: 'integration.tabs', platform: 'win',
    aliases: ['Explorer', 'context menu', '右键菜单', '右鍵選單', 'txt', 'log', 'code', 'Markdown']
  },
  folderSync: { category: 'sync', label: 'folderSync.add', aliases: ['WebDAV', 'S3', '同步', 'Sync', 'NAS'] },
  translationEnabled: { category: 'translation', label: 'translation.enabled' },
  translationButton: { category: 'translation', label: 'translation.button' },
  translationService: {
    optionLabels: ['translation.model', 'translation.system'],
    aliases: ['MyMemory'],
    category: 'translation', label: 'translation.service'
  },
  translationLanguage: { category: 'translation', label: 'translation.target', notes: 'translation.smart' },
  translationModel: {
    fallback: 'translationService',
    category: 'translation', label: 'translation.modelLabel', optionLabels: ['translation.model', 'translation.manageModels', 'translation.first']
  },
  translationPrompt: {
    fallback: 'translationService',
    category: 'translation', label: 'translation.prompt', optionLabels: ['translation.model']
  },
  studySettings: { category: 'study', label: 'study.settings', aliases: ['FSRS', 'flashcards', '记忆卡片', '備份'] },
  aiModels: { category: 'ai', label: 'preferences.categories.ai', aliases: ['OpenAI', 'Base URL', 'API Key'] },
  themeSystemPrompt: { category: 'theme', label: 'ai.systemPrompt' },
  imageInsertAction: {
    group: 'preferences.image.title',
    optionLabels: [
      'preferences.image.actions.upload',
      'preferences.image.actions.folder',
      'preferences.image.actions.path',
      'preferences.image.actions.embed',
      'preferences.image.actions.compact'
    ],
    category: 'images',
    label: 'preferences.image.defaultBehavior',
    notes: 'preferences.image.embedNote',
    aliases: ['am3', '图床', '圖床']
  },
  "embedVideos": {
    group: 'preferences.categories.video',
    "category": "images", "label": "video.embed", "notes": "video.note"
  },
  documentHistoryEnabled: {
    group: 'versions.versions',
    category: 'files', label: 'versions.enabled', notes: 'versions.note'
  },
  documentHistoryMaxSizeMb: {
    group: 'versions.versions',
    category: 'files', label: 'versions.limit'
  },
  'document-history-storage': {
    group: 'versions.versions',
    category: 'files', label: 'versions.open', aliases: ['Clear versions', '清空历史版本']
  },
  automaticUpdates: {
    group: 'updates.title',
    category: 'general',
    label: 'updates.automatic',
    notes: 'updates.automaticOn',
    aliases: ['software update', 'disable updates', '软件更新', '关闭更新', '关闭自动更新', '軟體更新', '關閉更新']
  },
  "defaultOpenMode": {
    group: 'preferences.general.openingMode',
    optionLabels: ['readingMode.edit', 'readingMode.title'],
    "category": "general",
    "label": "readingMode.defaultMode",
    "notes": "readingMode.defaultNote"
  },
  "autoSave": {
    group: 'preferences.general.autoSave.title',
    "category": "files",
    "label": "preferences.general.autoSave.description"
  },
  "autoSaveDelay": {
    group: 'preferences.general.autoSave.title',
    "category": "files",
    "label": "preferences.general.autoSave.delayDescription"
  },
  "titleBarStyle": {
    group: 'preferences.general.window.title',
    "category": "appearance",
    "label": "preferences.general.window.titleBarStyle.title",
    "notes": "preferences.general.window.requiresRestart",
    "platform": "other"
  },
  "showStargazerBadge": {
    group: 'preferences.general.window.title',
    "category": "appearance",
    "label": "stargazer.preferences.showBadge",
    "notes": "stargazer.preferences.showBadgeNote",
    "aliases": ["GitHub", "Star", "Stargazer", "星标", "星友", "银杏", "徽标"]
  },
  "hideScrollbar": {
    group: 'preferences.general.window.title',
    "category": "appearance",
    "label": "preferences.general.window.hideScrollbars"
  },
  "switchTabOnPress": {
    group: 'preferences.general.openingMode',
    "category": "general",
    "label": "preferences.general.window.switchTabOnPress",
    "notes": "preferences.general.window.switchTabOnPressNote"
  },
  "openFilesInNewWindow": {
    group: 'preferences.general.openingMode',
    "category": "general",
    "label": "preferences.general.window.openFilesInNewWindow",
    "notes": "preferences.general.window.openFilesInNewWindowNote"
  },
  "openFolderInNewWindow": {
    group: 'preferences.general.openingMode',
    "category": "general",
    "label": "preferences.general.window.openFoldersInNewWindow",
    "notes": "preferences.general.window.openFoldersInNewWindowNote"
  },
  "zoom": {
    group: 'preferences.general.window.title',
    "category": "appearance",
    "label": "preferences.general.window.zoom"
  },
  "wordWrapInToc": {
    group: 'preferences.general.outline',
    "category": "general",
    "label": "preferences.general.sidebar.wrapTextInToc"
  },
  "openedFilesInSidebar": {
    group: 'preferences.general.sidebar.title',
    "category": "general",
    "label": "preferences.general.sidebar.showOpenedFiles"
  },
  "autoRevealInSidebar": {
    group: 'preferences.general.sidebar.title',
    "category": "general",
    "label": "preferences.general.sidebar.autoReveal"
  },
  "openFilesInPreviewMode": {
    group: 'preferences.general.openingMode',
    "category": "general",
    "label": "preferences.general.sidebar.openFilesInPreviewMode"
  },
  "fileSortBy": {
    group: 'preferences.general.sidebar.title',
    "category": "general",
    "label": "preferences.general.sidebar.fileSortBy.title"
  },
  "fileSortOrder": {
    group: 'preferences.general.sidebar.title',
    "category": "general",
    "label": "preferences.general.sidebar.fileSortOrder.title"
  },
  "showPandocConvert": {
    group: 'preferences.general.pandoc.title',
    "category": "files",
    "label": "preferences.general.pandoc.description"
  },
  "language": {
    group: 'preferences.general.language.title',
    "category": "general",
    "label": "preferences.general.language.label"
  },
  "fontSize": {
    group: 'preferences.editor.textEditor.title',
    "category": "appearance",
    "label": "preferences.editor.textEditor.fontSize"
  },
  "lineHeight": {
    group: 'preferences.editor.textEditor.title',
    "category": "appearance",
    "label": "preferences.editor.textEditor.lineHeight"
  },
  "editorFontFamily": {
    group: 'preferences.editor.textEditor.title',
    "category": "appearance",
    "label": "preferences.editor.textEditor.fontFamily"
  },
  "codeFontFamily": {
    group: 'preferences.editor.textEditor.title',
    "category": "appearance",
    "label": "preferences.editor.textEditor.codeFontFamily",
    "notes": "preferences.editor.textEditor.codeFontFamilyNotes"
  },
  "editorLayout": {
    group: 'preferences.editor.layout.group',
    optionLabels: ['preferences.editor.layout.wysiwyg', 'preferences.editor.layout.split'],
    "aliases": ["双栏", "分屏", "Split view", "WYSIWYG"],
    "category": "editor",
    "label": "preferences.editor.layout.title"
  },
  "topFormatToolbarItems": {
    group: 'preferences.editor.layout.group',
    "category": "editor",
    "label": "preferences.editor.layout.formatToolbar.customize"
  },
  "topFormatToolbarSize": {
    group: 'preferences.editor.layout.group',
    optionLabels: toolbarSizeOptions.map(({ label }) => label),
    aliases: ['工具栏大小', '格式工具栏大小', '工具列大小', '紧凑', '标准', '特大', 'toolbar size', 'compact', 'extra large'],
    category: 'editor',
    label: 'preferences.editor.layout.formatToolbar.size'
  },
  "editorBottomBarStyle": {
    group: 'preferences.editor.layout.group',
    optionLabels: editorBottomBarStyles.map(({ label }) => label),
    "category": "editor",
    "label": "preferences.editor.layout.bottomControls",
    "notes": "preferences.editor.layout.bottomControlsNote",
    aliases: ['底栏', '状态栏', '角落按钮', '左下角', 'Bottom bar', 'Bottom left']
  },
  "hiddenBottomRightButtons": {
    group: 'preferences.editor.layout.group',
    category: 'editor',
    label: 'preferences.editor.layout.bottomRightButtons',
    optionLabels: bottomRightButtons(true).map(({ label }) => label),
    aliases: ['底栏', '状态栏', '右下角', '角落按钮', '字数', '音效', 'Status bar', 'Corner buttons', 'Word count']
  },
  "showTopFormatToolbar": {
    group: 'preferences.editor.layout.group',
    "category": "editor",
    "label": "preferences.editor.layout.topFormatToolbar",
    "notes": "preferences.editor.layout.topFormatToolbarNote"
  },
  "splitSourcePosition": {
    group: 'preferences.editor.layout.group',
    fallback: 'editorLayout',
    "category": "editor",
    "label": "preferences.editor.layout.sourcePosition"
  },
  splitPreviewTaskToggle: {
    group: 'preferences.editor.layout.group',
    fallback: 'editorLayout',
    category: 'editor',
    label: 'preferences.editor.layout.toggleTasks',
    aliases: ['待办', '任务', '待辦', '任務', 'checkbox', 'task']
  },
  "splitPreviewHighlight": {
    group: 'preferences.editor.layout.group',
    fallback: 'editorLayout',
    "category": "editor",
    "label": "preferences.editor.layout.highlightCurrentBlock"
  },
  "splitPreviewHighlightStyle": {
    group: 'preferences.editor.layout.group',
    fallback: 'editorLayout',
    "category": "editor",
    "label": "preferences.editor.layout.highlightStyle"
  },
  "splitPreviewHighlightEdgeColor": {
    group: 'preferences.editor.layout.group',
    "category": "editor",
    "label": "preferences.editor.layout.highlightEdgeColor",
    "fallback": "editorLayout"
  },
  "editorLineWidth": {
    group: 'preferences.editor.textEditor.title',
    "category": "appearance",
    "label": "preferences.editor.textEditor.maxWidth",
    "notes": "preferences.editor.textEditor.maxWidthNotes"
  },
  "codeFontSize": {
    group: 'preferences.editor.textEditor.title',
    "category": "appearance",
    "label": "preferences.editor.codeBlock.fontSize"
  },
  "codeBlockTheme": {
    group: 'preferences.editor.codeBlock.title',
    "category": "editor",
    "label": "preferences.editor.codeBlock.theme"
  },
  "codeBlockLineNumbers": {
    group: 'preferences.editor.codeBlock.title',
    "category": "editor",
    "label": "preferences.editor.codeBlock.showLineNumbers"
  },
  "trimUnnecessaryCodeBlockEmptyLines": {
    group: 'preferences.editor.codeBlock.title',
    "category": "editor",
    "label": "preferences.editor.codeBlock.removeEmptyLines"
  },
  "compactMode": {
    group: 'preferences.editor.display',
    "category": "editor",
    "label": "preferences.editor.misc.compactMode"
  },
  "compactImageMaxHeight": {
    group: 'preferences.editor.display',
    "category": "editor",
    "label": "preferences.editor.misc.compactImageMaxHeight"
  },
  "compactVideoMaxHeight": {
    group: 'preferences.editor.display',
    "category": "editor",
    "label": "preferences.editor.misc.compactVideoMaxHeight"
  },
  "compactCodeMaxLines": {
    group: 'preferences.editor.display',
    "category": "editor",
    "label": "preferences.editor.misc.compactCodeMaxLines"
  },
  "wrapCodeBlocks": {
    group: 'preferences.editor.codeBlock.title',
    "category": "editor",
    "label": "preferences.editor.misc.wrapCodeBlocks"
  },
  "autoPairBracket": {
    group: 'preferences.editor.writingBehavior.title',
    "category": "editor",
    "label": "preferences.editor.writingBehavior.autoCloseBrackets"
  },
  "autoPairMarkdownSyntax": {
    group: 'preferences.editor.writingBehavior.title',
    "aliases": ["自动完成 Markdown", "自動完成 Markdown", "Auto complete markdown"],
    "category": "editor",
    "label": "preferences.editor.writingBehavior.autoCompleteMarkdown",
    "notes": "preferences.explanations.markdownPairs"
  },
  "autoPairQuote": {
    group: 'preferences.editor.writingBehavior.title',
    "category": "editor",
    "label": "preferences.editor.writingBehavior.autoCloseQuotes"
  },
  "tabSize": {
    group: 'preferences.editor.writingBehavior.title',
    "category": "editor",
    "label": "preferences.editor.fileRepresentation.tabWidth",
    "notes": "preferences.editor.fileRepresentation.tabInputNotes"
  },
  "endOfLine": {
    group: 'preferences.editor.fileRepresentation.title',
    "aliases": ["行分隔符", "行區隔符", "Line separator"],
    "category": "files",
    "label": "preferences.editor.fileRepresentation.lineSeparator",
    "notes": "preferences.explanations.lineEndings"
  },
  "defaultEncoding": {
    group: 'preferences.editor.fileRepresentation.title',
    "category": "files",
    "label": "preferences.editor.fileRepresentation.defaultEncoding"
  },
  "autoGuessEncoding": {
    group: 'preferences.editor.fileRepresentation.title',
    "category": "files",
    "label": "preferences.editor.fileRepresentation.autoDetectEncoding"
  },
  "autoNormalizeLineEndings": {
    group: 'preferences.editor.fileRepresentation.title',
    "category": "files",
    "label": "preferences.editor.misc.autoNormalizeLineEndings"
  },
  "trimTrailingNewline": {
    group: 'preferences.editor.fileRepresentation.title',
    "category": "files",
    "label": "preferences.editor.fileRepresentation.trailingNewlines.title"
  },
  "textDirection": {
    group: 'preferences.editor.writingBehavior.title',
    "category": "editor",
    "label": "preferences.editor.misc.textDirection.title"
  },
  "hideQuickInsertHint": {
    group: 'preferences.editor.misc.title',
    "category": "editor",
    "label": "preferences.editor.misc.hideQuickInsertHint"
  },
  "hideLinkPopup": {
    group: 'preferences.editor.misc.title',
    "category": "editor",
    "label": "preferences.editor.misc.hideLinkPopup"
  },
  "autoCheck": {
    group: 'preferences.editor.writingBehavior.title',
    "aliases": ["自动检查", "自動檢查", "Auto check"],
    "category": "editor",
    "label": "preferences.editor.misc.autoCheck",
    "notes": "preferences.explanations.taskCascade"
  },
  "selectAllBehavior": {
    group: 'preferences.editor.writingBehavior.title',
    "aliases": ["Ctrl+A", "Cmd+A", "⌘A"],
    "category": "editor",
    "label": "preferences.editor.writingBehavior.selectAllBehavior.title",
    "notes": "preferences.editor.writingBehavior.selectAllBehavior.documentNote"
  },
  "copyParagraphNewlines": {
    group: 'preferences.editor.writingBehavior.title',
    "aliases": ["复制换行", "单换行", "双换行", "Copy newlines", "Single newline"],
    "category": "editor",
    "label": "preferences.editor.writingBehavior.copyParagraphNewlines.title",
    "notes": "preferences.editor.writingBehavior.copyParagraphNewlines.note"
  },
  "sourceCodeLineNumbers": {
    group: 'preferences.editor.layout.group',
    "category": "editor",
    "label": "preferences.editor.misc.sourceCodeLineNumbers"
  },
  "preferLooseListItem": {
    group: 'preferences.markdown.lists.title',
    "category": "markdown",
    "label": "preferences.markdown.lists.preferLooseListItem"
  },
  "bulletListMarker": {
    group: 'preferences.markdown.lists.title',
    "category": "markdown",
    "label": "preferences.markdown.lists.bulletListMarker"
  },
  "orderListDelimiter": {
    group: 'preferences.markdown.lists.title',
    "category": "markdown",
    "label": "preferences.markdown.lists.orderListDelimiter"
  },
  "listIndentation": {
    group: 'preferences.markdown.lists.title',
    "category": "markdown",
    "label": "preferences.markdown.lists.listIndentation.title"
  },
  "frontmatterType": {
    group: 'preferences.markdown.extensions.title',
    "category": "markdown",
    "label": "preferences.markdown.extensions.frontmatterType.title"
  },
  "cjkEmphasis": {
    group: 'preferences.markdown.compatibility.title',
    "category": "markdown",
    "label": "preferences.markdown.compatibility.cjkEmphasis",
    "notes": "preferences.markdown.compatibility.cjkEmphasisNote"
  },
  "superSubScript": {
    group: 'preferences.markdown.extensions.title',
    "category": "markdown",
    "label": "preferences.markdown.extensions.superSubScript"
  },
  "footnote": {
    group: 'preferences.markdown.extensions.title',
    "category": "markdown",
    "label": "preferences.markdown.extensions.footnote"
  },
  "texMathDollars": {
    group: 'preferences.markdown.math',
    "category": "markdown",
    "label": "preferences.markdown.extensions.texMathDollars"
  },
  "texMathGfm": {
    group: 'preferences.markdown.math',
    "category": "markdown",
    "label": "preferences.markdown.extensions.texMathGfm"
  },
  "texMathSingleBackslash": {
    group: 'preferences.markdown.math',
    "category": "markdown",
    "label": "preferences.markdown.extensions.texMathSingleBackslash"
  },
  "texMathDoubleBackslash": {
    group: 'preferences.markdown.math',
    "category": "markdown",
    "label": "preferences.markdown.extensions.texMathDoubleBackslash"
  },
  "fancyLists": {
    group: 'preferences.markdown.lists.title',
    "category": "markdown",
    "label": "preferences.markdown.extensions.fancyLists"
  },
  "highlightSyntax": {
    group: 'preferences.markdown.extensions.title',
    "category": "markdown",
    "label": "preferences.markdown.extensions.highlightSyntax"
  },
  "inlineDiff": {
    group: 'preferences.markdown.extensions.title',
    "category": "markdown",
    "label": "preferences.markdown.extensions.inlineDiff"
  },
  "githubAlerts": {
    group: 'preferences.markdown.extensions.title',
    "category": "markdown",
    "label": "preferences.markdown.extensions.githubAlerts"
  },
  "multilineBlockquote": {
    group: 'preferences.markdown.extensions.title',
    "category": "markdown",
    "label": "preferences.markdown.extensions.multilineBlockquote"
  },
  "isHtmlEnabled": {
    group: 'preferences.markdown.compatibility.title',
    "category": "markdown",
    "label": "preferences.markdown.compatibility.enableHtml"
  },
  "softNewlineAsSpace": {
    group: 'preferences.markdown.compatibility.title',
    "category": "markdown",
    "label": "preferences.markdown.compatibility.softNewlineAsSpace"
  },
  "embedDrawings": {
    group: 'preferences.markdown.diagrams.title',
    "category": "markdown",
    "label": "preferences.markdown.diagrams.embedDrawings.title",
    "notes": "preferences.markdown.diagrams.embedDrawings.description"
  },
  "newDrawingView": {
    group: 'preferences.markdown.diagrams.title',
    "category": "markdown",
    "label": "preferences.markdown.diagrams.newDrawingView.title"
  },
  "mermaidLightTheme": {
    group: 'preferences.markdown.diagrams.title',
    "category": "markdown",
    "label": "preferences.markdown.diagrams.mermaidLightTheme.title"
  },
  "mermaidDarkTheme": {
    group: 'preferences.markdown.diagrams.title',
    "category": "markdown",
    "label": "preferences.markdown.diagrams.mermaidDarkTheme.title"
  },
  "sequenceTheme": {
    group: 'preferences.markdown.diagrams.title',
    "category": "markdown",
    "label": "preferences.markdown.diagrams.sequenceTheme.title"
  },
  "plantumlServer": {
    group: 'preferences.markdown.diagrams.title',
    "category": "markdown",
    "label": "preferences.markdown.diagrams.plantumlServer.title"
  },
  "spellcheckerNoUnderline": {
    group: 'preferences.spellchecker.title',
    "category": "editor",
    "label": "preferences.spellchecker.hideMarksForErrors"
  },
  themeExperiences: {
    category: 'theme',
    label: 'experience.title',
    fallback: 'themeMotion',
    aliases: ['主题体验', '交互动效', '鼠标手势', 'Theme experience'],
    optionLabels: ['experience.interaction', 'experience.gestures']
  },
  ...Object.fromEntries([...interactionFlags, 'strength'].map(key => [`themeEffect-${key}`, {
    category: 'theme',
    group: 'experience.interaction',
    label: 'experience.' + key,
    fallback: 'themeMotion',
    aliases: effectAliases[key]
  }])),
  themeAudio: {
    category: 'theme',
    label: 'experience.sound',
    fallback: 'themeMotion',
    aliases: ['主题声音', '交互音效', '环境声音', '音量'],
    optionLabels: ['experience.voice', 'experience.ambient', 'experience.music', 'experience.advanced', 'experience.effects',
      'experience.track', 'experience.import', 'experience.pause', 'experience.captions', 'experience.duck']
  },
  glassLightColor: {
    category: 'theme', label: 'glass.lightColor', fallback: 'theme', aliases: ['liquid-glass-light']
  },
  glassDarkColor: {
    category: 'theme', label: 'glass.darkColor', fallback: 'theme', aliases: ['liquid-glass']
  },
  glassDensity: {
    category: 'theme', label: 'glass.density', fallback: 'theme', platform: 'win',
    optionLabels: ['glass.light', 'glass.dark', 'glass.acrylic']
  },
  glassFrost: {
    category: 'theme', label: 'glass.frost', fallback: 'theme', platform: 'win',
    optionLabels: ['glass.light', 'glass.dark'], aliases: ['blur', 'frost', '模糊', '毛玻璃']
  },
  glassRefractionEnabled: {
    category: 'theme', label: 'glass.refraction', fallback: 'theme', platform: 'win',
    optionLabels: ['glass.enable', 'glass.disable', 'glass.light', 'glass.dark']
  },
  glassRefraction: {
    category: 'theme', label: 'glass.refractionStrength', fallback: 'theme', platform: 'win',
    optionLabels: ['glass.light', 'glass.dark']
  },
  themeMotion: {
    category: 'theme',
    aliases: ['主题动效', '主题特效', '轻柔', '完整', 'Theme motion', 'Gentle', 'Full'],
    optionLabels: ['preferences.theme.motionOff', 'preferences.theme.motionGentle', 'preferences.theme.motionFull', 'experience.rules'],
    label: 'preferences.theme.themeMotion'
  },
  themeMotionReduce: {
    category: 'theme',
    label: 'preferences.theme.themeMotionReduce'
  },
  themeMotionPauseTyping: {
    category: 'theme',
    label: 'preferences.theme.themeMotionPauseTyping'
  },
  themeMotionPauseBackground: {
    category: 'theme',
    label: 'preferences.theme.themeMotionPauseBackground'
  },
  themeMotionDisableLargeFiles: {
    category: 'theme',
    label: 'preferences.theme.themeMotionDisableLargeFiles'
  },
  "followSystemTheme": {
    "category": "theme",
    "label": "preferences.theme.followSystemTheme"
  },
  "lightModeTheme": {
    "category": "theme",
    "label": "preferences.theme.lightModeTheme",
    "fallback": "followSystemTheme"
  },
  "darkModeTheme": {
    "category": "theme",
    "label": "preferences.theme.darkModeTheme",
    "fallback": "followSystemTheme"
  },
  "imagePreferRelativeDirectory": {
    group: 'preferences.image.folderSetting.title',
    "section": "imageFolder",
    "category": "images",
    "label": "preferences.image.folderSetting.preferRelative"
  },
  "imageRelativeDirectoryName": {
    group: 'preferences.image.folderSetting.title',
    "section": "imageFolder",
    "category": "images",
    "label": "preferences.image.folderSetting.relativeFolderName"
  },
  "imageRelativeDirectoryBase": {
    group: 'preferences.image.folderSetting.title',
    "section": "imageFolder",
    "category": "images",
    "label": "preferences.image.folderSetting.relativeCopyLocation"
  },
  "treePathExcludePatterns": {
    group: 'preferences.general.sidebar.title',
    "category": "general",
    "label": "preferences.general.sidebar.excludePatterns",
    "notes": "preferences.general.sidebar.excludePatternsNotes"
  },
  "startUpAction": {
    group: 'preferences.general.startup.title',
    optionLabels: [
      'preferences.general.startup.restoreAll',
      'preferences.general.startup.restoreLastWindow',
      'preferences.general.startup.openLastFolder',
      'preferences.general.startup.openDefaultDirectory',
      'preferences.general.startup.openBlankPage'
    ],
    "category": "general",
    "label": "preferences.general.startup.action"
  },
  "defaultDirectoryToOpen": {
    group: 'preferences.general.startup.title',
    "category": "general",
    "label": "preferences.general.startup.selectFolder",
    "fallback": "startUpAction"
  },
  "restoreLayoutState": {
    group: 'preferences.general.startup.title',
    "category": "general",
    "label": "preferences.general.startup.restoreLayoutState",
    "notes": "preferences.general.startup.restoreLayoutStateNote"
  },
  "restoreEditors": {
    group: 'preferences.general.startup.title',
    "category": "general",
    "label": "preferences.general.startup.restoreEditors",
    "notes": "preferences.general.startup.restoreEditorsNote"
  },
  "restoreViewState": {
    group: 'preferences.general.startup.title',
    "category": "general",
    "label": "preferences.general.startup.restoreViewState",
    "notes": "preferences.general.startup.restoreViewStateNote"
  },
  "rememberDocumentScrollPosition": {
    group: 'preferences.general.startup.title',
    "category": "general",
    "label": "preferences.general.startup.rememberDocumentScrollPosition",
    "notes": "preferences.general.startup.rememberDocumentScrollPositionNote"
  },
  "spellcheckerEnabled": {
    group: 'preferences.spellchecker.title',
    "category": "editor",
    "label": "preferences.spellchecker.enableSpellChecking"
  },
  "spellcheckerLanguage": {
    group: 'preferences.spellchecker.title',
    "category": "editor",
    "label": "preferences.spellchecker.defaultLanguage",
    "platform": "other"
  },
  "spellcheckerAutoDetectLanguage": {
    group: 'preferences.spellchecker.title',
    "category": "editor",
    "label": "preferences.spellchecker.autoDetectLanguage",
    "platform": "mac"
  },
  "customDictionary": {
    group: 'preferences.spellchecker.customDictionary.title',
    "category": "editor",
    "label": "preferences.spellchecker.customDictionary.title",
    "platform": "other",
    "fallback": "spellcheckerEnabled"
  },
  "theme": {
    "category": "theme",
    "label": "preferences.theme.title"
  },
  "customCss": {
    "category": "theme",
    "label": "preferences.theme.customCss"
  },
  "imageUploader": {
    group: 'preferences.image.uploader.title',
    "section": "imageUploader",
    "category": "images",
    "label": "preferences.image.uploader.title",
    "optionLabels": [
      "preferences.image.uploader.services.picgo",
      "preferences.image.uploader.services.piclist",
      "preferences.image.uploader.services.cliScript"
    ],
    "aliases": ["PicGo", "PicList", "图床", "圖床"]
  },
  "imageFolderPath": {
    group: 'preferences.image.folderSetting.title',
    "section": "imageFolder",
    "category": "images",
    "label": "preferences.image.folderSetting.globalFolder"
  },
  "piclistUrl": {
    group: 'preferences.image.uploader.title',
    "section": "imageUploader",
    "category": "images",
    "label": "preferences.image.uploader.piclistUrl",
    "notes": "preferences.image.uploader.piclistUrlNote",
    "aliases": ["PicList", "36677", "upload"],
    "fallback": "imageUploader"
  },
  "piclistPicbed": {
    group: 'preferences.image.uploader.title',
    "section": "imageUploader",
    "category": "images",
    "label": "preferences.image.uploader.piclistPicbed",
    "notes": "preferences.image.uploader.piclistPicbedNote",
    "aliases": ["PicList", "picbed"],
    "fallback": "imageUploader"
  },
  "piclistConfigName": {
    group: 'preferences.image.uploader.title',
    "section": "imageUploader",
    "category": "images",
    "label": "preferences.image.uploader.piclistConfigName",
    "notes": "preferences.image.uploader.piclistConfigNameNote",
    "aliases": ["PicList", "configName"],
    "fallback": "imageUploader"
  },
  "piclistServerKey": {
    group: 'preferences.image.uploader.title',
    "section": "imageUploader",
    "category": "images",
    "label": "preferences.image.uploader.piclistServerKey",
    "notes": "preferences.image.uploader.piclistServerKeyNote",
    "aliases": ["PicList", "serverKey", "key"],
    "fallback": "imageUploader"
  },
  "cliScript": {
    group: 'preferences.image.uploader.title',
    "section": "imageUploader",
    "category": "images",
    "label": "preferences.image.uploader.scriptLocation",
    "fallback": "imageUploader"
  },
  "license": {
    category: 'license',
    label: 'preferences.categories.license',
    aliases: ['捐赠', '授权', '注册码', '激活', 'Donation', 'License', 'Activate']
  }
}

export const preferenceLabel = (key: string): string => {
  const definition = preferenceDefinitions[key]
  return definition ? t(definition.label) : key
}
export const preferenceNotes = (key: string): string => {
  const notes = preferenceDefinitions[key]?.notes
  return notes ? t(notes) : ''
}
export const englishText = (path: string): string => {
  let value: unknown = english
  for (const part of path.split('.')) {
    if (!value || typeof value !== 'object') return path
    value = (value as Record<string, unknown>)[part]
  }
  return typeof value === 'string' ? value : path
}
export const isPreferenceAvailable = ({ platform, category }: PreferenceDefinition): boolean => {
  if (!categoryAvailable(category)) return false
  if (platform === 'win') return isWindows
  if (platform === 'mac') return isMac
  return platform !== 'other' || !isMac
}
