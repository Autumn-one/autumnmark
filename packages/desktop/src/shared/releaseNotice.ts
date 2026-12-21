export type ReleaseNoticeLocale = 'zh-CN' | 'en'

export interface ReleaseNoticeLocaleContent {
  title: string
  markdown: string
}

export interface ReleaseNoticeEntry {
  version: string
  content: Record<ReleaseNoticeLocale, ReleaseNoticeLocaleContent>
}

export interface ReleaseNoticePayload {
  version: string
  title: string
  markdown: string
}

export interface StartupReleaseNoticePayload extends ReleaseNoticePayload {
  selected: boolean
}

export interface PendingReleaseNoticeInput {
  currentVersion: string
  lastSeenVersion: string
  hasExistingProfile: boolean
  notices?: readonly ReleaseNoticeEntry[]
}

const SEMVER_PATTERN = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/

interface ParsedSemver {
  major: number
  minor: number
  patch: number
  prerelease: string[]
}

const parseSemver = (raw: string): ParsedSemver | null => {
  const match = SEMVER_PATTERN.exec(raw.trim())
  if (!match) return null
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ? match[4].split('.') : []
  }
}

export const compareSemver = (left: string, right: string): number => {
  const a = parseSemver(left)
  const b = parseSemver(right)
  if (!a || !b) return left.localeCompare(right)
  if (a.major !== b.major) return a.major - b.major
  if (a.minor !== b.minor) return a.minor - b.minor
  if (a.patch !== b.patch) return a.patch - b.patch
  if (a.prerelease.length === 0 && b.prerelease.length === 0) return 0
  if (a.prerelease.length === 0) return 1
  if (b.prerelease.length === 0) return -1
  const count = Math.max(a.prerelease.length, b.prerelease.length)
  for (let i = 0; i < count; i++) {
    const partA = a.prerelease[i]
    const partB = b.prerelease[i]
    if (partA === undefined) return -1
    if (partB === undefined) return 1
    if (partA === partB) continue
    const numA = /^\d+$/.test(partA)
    const numB = /^\d+$/.test(partB)
    if (numA && numB) return Number(partA) - Number(partB)
    if (numA !== numB) return numA ? -1 : 1
    return partA < partB ? -1 : 1
  }
  return 0
}

export const isValidSemver = (raw: string): boolean => parseSemver(raw) !== null

export const resolveReleaseNoticeLocale = (language?: string | null): ReleaseNoticeLocale => {
  if (typeof language === 'string' && language.toLowerCase().startsWith('zh')) {
    return 'zh-CN'
  }
  return 'en'
}

// Add an entry here only for releases that should automatically open a one-time
// read-only notice tab after an upgrade. Versions absent from this list stay silent.
export const RELEASE_NOTICES: readonly ReleaseNoticeEntry[] = [
  {
    version: '0.32.0',
    content: {
      'zh-CN': {
        title: '更新说明 v0.32.0',
        markdown: [
          '# AutumnMark v0.32.0 更新说明',
          '',
          '- **翻译选中内容**。配置 AI 模型后，选中 Markdown 文本，右键选择“翻译选中内容”，或按 `Alt+Shift+T`（macOS 用 `Control+Shift+T`）。选中的文字会发送给所选模型。可边读边看译文，编辑时还能替换选中内容或把译文插入下方，支持撤销。',
          '- **查看修改记录**。在侧边栏打开“历史记录”，选择已保存的版本，默认就能看到版本之间增删了哪些内容。',
          '- **调整底部控件**。在“偏好设置 → 编辑器”中，可将侧边栏、源码模式和文档信息按钮放到底部状态栏、显示为角落微按钮，或隐藏。文档统计和图片信息也集中到了一处。',
          '- **查找与替换**。查找栏移到中间，再次按查找快捷键会突出显示查找栏。Windows 和 Linux 上，替换的默认快捷键从 `Ctrl+R` 改为 `Ctrl+H`，有序列表从 `Ctrl+G` 改为 `Ctrl+Shift+7`，无序列表从 `Ctrl+H` 改为 `Ctrl+Shift+8`。',
          '- **编辑细节**。切换到代码、只读或绘图标签页时，格式工具栏保持原位。修复了主键盘加号无法放大、空标题按退格键无法清除标记，以及在行内 HTML 中拖选时选区越界的问题。',
          '',
          '通过 **帮助 → 查看更新说明** 可再次打开本页。'
        ].join('\n')
      },
      en: {
        title: 'Release notes v0.32.0',
        markdown: [
          '# AutumnMark v0.32.0',
          '',
          '- **Translate selected text**. Configure an AI model, select Markdown text and choose **Translate selection** from the context menu or press `Alt+Shift+T` (`Control+Shift+T` on macOS). The selected text goes to the chosen model. Read the translation as it arrives. While editing, you can replace the selection or insert the translation below it and undo either change.',
          '- **Compare saved versions**. Select a version in **History** in the sidebar to see additions and deletions by default.',
          '- **Customize the editor**. Under **Preferences → Editor**, put the sidebar, source mode and document information buttons in a status bar, show small corner buttons or hide them. Document statistics and image details now appear together.',
          '- **Find and replace**. The Find bar is centered and highlights when you repeat the Find shortcut. On Windows and Linux, Replace moves from `Ctrl+R` to `Ctrl+H`, ordered lists from `Ctrl+G` to `Ctrl+Shift+7`, and bullet lists from `Ctrl+H` to `Ctrl+Shift+8`.',
          '- **Editing fixes**. The formatting toolbar stays in place on code, read-only and drawing tabs. Zooming in with the main keyboard plus key, clearing empty headings with Backspace and dragging selections inside inline HTML now work more reliably.',
          '',
          'Open **Help → What’s New** to read this page again.'
        ].join('\n')
      }
    }
  },
  {
    version: '0.30.28',
    content: {
      'zh-CN': {
        title: '更新说明 v0.30.28',
        markdown: [
          '# AutumnMark v0.30.28 更新说明',
          '',
          '感谢更新到 **AutumnMark v0.30.28**。本版本包含以下默认快捷键变更与编辑体验改进：',
          '',
          '## 重要变更：默认快捷键对齐 Typora',
          '',
          '| 功能 | 原默认快捷键 | 新默认快捷键 |',
          '| --- | --- | --- |',
          '| 切换源代码模式（Windows / Linux） | `Ctrl+E` | **`Ctrl+/`** |',
          '| 切换源代码模式（macOS） | `Command+Option+S` | **`Command+/`** |',
          '| 一至六级标题（Windows / Linux） | 无 / `Ctrl+Alt+1~6` | **`Ctrl+1` ~ `Ctrl+6`** |',
          '| 转为正文段落（Windows / Linux） | `Ctrl+Shift+0` | **`Ctrl+0`** |',
          '',
          '- 标题与段落快捷键现在也支持在**源代码模式**下直接使用。',
          '- 原 Windows / Linux 的 `Ctrl+1` ~ `Ctrl+0` 标签页切换默认改为未绑定，以避免与标题快捷键冲突。',
          '- **保留或改回旧快捷键**：如果你习惯继续使用 `Ctrl+E` 或其他组合，请打开 **偏好设置 → 快捷键**，搜索「源代码模式」修改为你习惯的按键；自定义配置会在后续升级中永久保留。',
          '',
          '## 编辑器体验改进',
          '',
          '- **多行选区转列表**：选中包含软换行的多行段落转为有序或无序列表时，会自动按行拆分为独立列表项，并保留未选中的前后段落。',
          '- **列表内软换行输入标记**：在列表项的软换行行首输入列表标记时，会正确拆分为同级列表项或同级列表，不再误嵌套为子列表。',
          '- **列表续行段落跳出**：在列表项的续行段落中按 `Enter` 或 `Shift+Tab` 可更顺畅地拆出或跳出当前列表。',
          '',
          '> 本页面为只读更新说明，直接关闭即可，不会提示保存。之后随时可通过顶部菜单 **帮助 → 查看更新说明** 重新打开。'
        ].join('\n')
      },
      en: {
        title: "What's New in v0.30.28",
        markdown: [
          "# What's New in AutumnMark v0.30.28",
          '',
          'Thanks for updating to **AutumnMark v0.30.28**. This release includes important default shortcut updates and list editing improvements:',
          '',
          '## Important Change: Default Shortcuts Aligned with Typora',
          '',
          '| Action | Previous Default | New Default |',
          '| --- | --- | --- |',
          '| Toggle Source Code Mode (Windows / Linux) | `Ctrl+E` | **`Ctrl+/`** |',
          '| Toggle Source Code Mode (macOS) | `Command+Option+S` | **`Command+/`** |',
          '| Headings 1–6 (Windows / Linux) | Unbound / `Ctrl+Alt+1–6` | **`Ctrl+1`–`Ctrl+6`** |',
          '| Convert to Paragraph (Windows / Linux) | `Ctrl+Shift+0` | **`Ctrl+0`** |',
          '',
          '- Heading and paragraph shortcuts now also work directly in **Source Code Mode**.',
          '- `Ctrl+1`–`Ctrl+0` tab switching on Windows and Linux is now unbound by default so heading shortcuts work without conflict.',
          '- **Prefer your previous shortcut?** Open **Preferences → Keybindings**, search for *Source Code Mode*, and rebind it to `Ctrl+E` (or any shortcut you prefer). Explicit custom bindings are always preserved across future updates.',
          '',
          '## Editor Improvements',
          '',
          '- **Multiline selection to list**: Converting a multiline soft-break selection to a list splits each selected line into its own list item while preserving surrounding unselected paragraphs.',
          '- **Unindented list markers on soft-wrapped lines**: Typing a list marker at the start of a soft-wrapped line inside a list item now splits into a sibling item or list instead of nesting a sublist.',
          '- **Exiting list continuation paragraphs**: Pressing `Enter` or `Shift+Tab` in list continuation paragraphs cleanly breaks or lifts out of the enclosing list.',
          '',
          "> This tab is a read-only release notice and can be closed without a save prompt. You can reopen it anytime from **Help → What's New**."
        ].join('\n')
      }
    }
  }
]

export const collectPendingReleaseNotices = (
  input: PendingReleaseNoticeInput
): ReleaseNoticeEntry[] => {
  const notices = input.notices ?? RELEASE_NOTICES
  const current = input.currentVersion.trim()
  if (!isValidSemver(current) || notices.length === 0) return []

  const lastSeen = input.lastSeenVersion.trim()
  if (lastSeen && isValidSemver(lastSeen)) {
    if (compareSemver(current, lastSeen) <= 0) return []
    return notices
      .filter((entry) =>
        isValidSemver(entry.version) &&
        compareSemver(entry.version, lastSeen) > 0 &&
        compareSemver(entry.version, current) <= 0
      )
      .sort((a, b) => compareSemver(b.version, a.version))
  }

  // Fresh profiles record the installed version silently instead of showing an upgrade notice.
  if (!input.hasExistingProfile) return []

  // Existing profiles without a recorded version upgraded from a release before this
  // mechanism existed, so every notice up through the current version is still unseen.
  return notices
    .filter((entry) => isValidSemver(entry.version) && compareSemver(entry.version, current) <= 0)
    .sort((a, b) => compareSemver(b.version, a.version))
}

const buildMultiVersionHeader = (
  newest: ReleaseNoticeEntry,
  oldest: ReleaseNoticeEntry,
  ordered: readonly ReleaseNoticeEntry[],
  locale: ReleaseNoticeLocale
): { title: string; intro: string } => {
  const versionList = ordered.map((entry) => `- **v${entry.version}**`).join('\n')
  if (locale === 'zh-CN') {
    return {
      title: `更新说明 v${oldest.version} – v${newest.version}`,
      intro: [
        `# AutumnMark 更新汇总（v${oldest.version} – v${newest.version}）`,
        '',
        `本次跨版本升级包含 **${ordered.length}** 个重要版本的更新说明（按版本由新到旧排列）：`,
        '',
        versionList
      ].join('\n')
    }
  }
  return {
    title: `What's New in v${oldest.version} – v${newest.version}`,
    intro: [
      `# AutumnMark Release Summary (v${oldest.version} – v${newest.version})`,
      '',
      `This multi-version upgrade includes **${ordered.length}** notable releases (newest first):`,
      '',
      versionList
    ].join('\n')
  }
}

export const buildReleaseNoticeDocument = (
  entries: readonly ReleaseNoticeEntry[],
  language?: string | null
): ReleaseNoticePayload | null => {
  if (entries.length === 0) return null
  const locale = resolveReleaseNoticeLocale(language)
  const ordered = [...entries].sort((a, b) => compareSemver(b.version, a.version))
  const newest = ordered[0]
  const oldest = ordered[ordered.length - 1]
  if (!newest || !oldest) return null
  if (ordered.length === 1) {
    return {
      version: newest.version,
      title: newest.content[locale].title,
      markdown: newest.content[locale].markdown
    }
  }
  const { title, intro } = buildMultiVersionHeader(newest, oldest, ordered, locale)
  const sections = ordered.map((entry) => entry.content[locale].markdown)
  return {
    version: newest.version,
    title,
    markdown: [intro, ...sections].join('\n\n---\n\n')
  }
}

export const getLatestReleaseNotice = (
  currentVersion: string,
  language?: string | null,
  notices: readonly ReleaseNoticeEntry[] = RELEASE_NOTICES
): ReleaseNoticePayload | null => {
  const eligible = isValidSemver(currentVersion)
    ? notices.filter((entry) => isValidSemver(entry.version) && compareSemver(entry.version, currentVersion) <= 0)
    : [...notices]
  if (eligible.length === 0) return null
  const newest = [...eligible].sort((a, b) => compareSemver(b.version, a.version))[0]
  return newest ? buildReleaseNoticeDocument([newest], language) : null
}
