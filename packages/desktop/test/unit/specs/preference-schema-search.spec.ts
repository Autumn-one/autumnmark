import { expect, it, vi } from 'vitest'
import { preferenceDefinitions } from '@/prefComponents/registry'
import { editorGroups, generalGroups } from '@/prefComponents/categories'
import { getCategory, getTranslatedSearchContent, matchesSearch } from '../../../src/renderer/src/prefComponents/sideBar/config'
import { experiments } from '@/services/experiments'
import { defaultExperiments } from '@shared/types/experiments'

vi.mock('../../../src/renderer/src/i18n', async() => {
  const { default: locale } = await import('../../../static/locales/zh-CN.json')
  return {
    t: (key: string) => key.split('.').reduce<unknown>((value, part) =>
      (value as Record<string, unknown>)[part], locale)
  }
})

it('always exposes the formal sync and license categories regardless of experiments state', () => {
  const hasCategory = (label: string) => getCategory().some(category => category.label === label)
  const syncAliases = ['WebDAV', 'S3', '同步', 'Sync', 'NAS', 'folderSync']
  const licenseAliases = ['捐赠', '授权', '注册码', 'License', 'Donation']
  const syncMatches = getTranslatedSearchContent().filter(entry => entry.routeCategory === 'sync')
  const licenseMatches = getTranslatedSearchContent().filter(entry => entry.routeCategory === 'license')
  const findsIndicator = getTranslatedSearchContent().some(entry =>
    entry.key === 'hiddenBottomRightButtons' && matchesSearch(entry, '同步状态'))
  expect(hasCategory('sync')).toBe(true)
  expect(hasCategory('license')).toBe(true)
  expect(findsIndicator).toBe(true)
  for (const alias of syncAliases) expect(syncMatches.some(entry => matchesSearch(entry, alias))).toBe(true)
  for (const alias of licenseAliases) expect(licenseMatches.some(entry => matchesSearch(entry, alias))).toBe(true)
  experiments.value = { ...defaultExperiments(), showEntry: true }
  try {
    expect(hasCategory('sync')).toBe(true)
    expect(hasCategory('license')).toBe(true)
  } finally {
    experiments.value = defaultExperiments()
  }
})

it('finds the relative image copy location by its key and label', () => {
  const entries = getTranslatedSearchContent()
  for (const query of ['imageRelativeDirectoryBase', 'Copy image relative to']) {
    const result = entries.filter(entry => matchesSearch(entry, query))
    expect(result).toContainEqual(expect.objectContaining({
      key: 'imageRelativeDirectoryBase',
      routeCategory: 'images'
    }))
  }
})

it('indexes startup restoration controls alongside existing preferences', () => {
  const entries = getTranslatedSearchContent()
  for (const key of ['startUpAction', 'restoreLayoutState', 'restoreEditors', 'restoreViewState', 'rememberDocumentScrollPosition']) {
    expect(entries.find(entry => entry.key === key)).toMatchObject({
      routeCategory: 'general',
      categoryEn: 'General › Startup and recovery',
      description: expect.any(String)
    })
  }
})

it('routes the fancy-list search result to Markdown preferences', () => {
  const entry = getTranslatedSearchContent().find(entry => entry.key === 'fancyLists')
  expect(entry).toMatchObject({
    routeCategory: 'markdown',
    categoryEn: 'Markdown › Lists'
  })
})

it('finds CJK compatibility by its key, label and CommonMark explanation', () => {
  const entry = getTranslatedSearchContent().find(entry => entry.key === 'cjkEmphasis')
  expect(entry).toMatchObject({
    routeCategory: 'markdown'
  })
  if (!entry) return
  for (const query of ['cjkEmphasis', 'CJK emphasis', 'CommonMark']) {
    expect(matchesSearch(entry, query)).toBe(true)
  }
})

it('includes auxiliary controls and searches real labels, descriptions and stable IDs', () => {
  const entries = getTranslatedSearchContent()
  for (const key of ['treePathExcludePatterns', 'customCss', 'imageFolderPath', 'imageUploader']) {
    expect(entries.some(entry => entry.key === key)).toBe(true)
  }
  const task = entries.find(entry => entry.key === 'autoCheck')
  expect(task).toBeDefined()
  if (!task) return
  expect(matchesSearch(task, 'parent subtasks')).toBe(true)
  expect(matchesSearch(task, 'autoCheck')).toBe(true)
  expect(matchesSearch(task, 'encoding')).toBe(false)
})

it('keeps search paths aligned with the settings groups', () => {
  expect(generalGroups.files).toEqual(['save', 'versions', 'pandoc'])
  expect(editorGroups.editor).toContain('display')
  const entries = getTranslatedSearchContent()
  for (const [key, category] of Object.entries({
    compactMode: '编辑 › 内容显示',
    compactVideoMaxHeight: '编辑 › 内容显示',
    embedVideos: '图片与视频 › 视频',
    showPandocConvert: '文件与保存 › 格式转换',
    documentHistoryEnabled: '文件与保存 › 文档版本',
    themeSystemPrompt: '主题',
    texMathGfm: 'Markdown › 数学公式'
  })) {
    expect(entries.find(entry => entry.key === key)?.category).toBe(category)
  }
  expect(preferenceDefinitions.preferHeadingStyle).toBeUndefined()
})

it.each([
  ['主题动效', 'themeMotion'], ['轻柔', 'themeMotion'], ['输入时暂停', 'themeMotionPauseTyping'],
  ['仅标题', 'themeMotion'], ['标题和背景', 'themeMotion'], ['动画与声音', 'themeExperiences'],
  ['互动特效', 'themeExperiences'], ['鼠标轨迹', 'themeEffect-hover'], ['写作反馈', 'themeEffect-writing'],
  ['文字选中特效', 'themeEffect-selection'], ['选中样式', 'themeEffect-selection'], ['选中文字', 'themeEffect-selection'],
  ['中键绽放', 'themeEffect-middle'], ['写作彩蛋', 'themeEffect-writing'], ['音量', 'themeAudio'],
  ['阅读模式', 'defaultOpenMode'], ['MyMemory', 'translationService'],
  ['待办', 'splitPreviewTaskToggle'], ['checkbox', 'splitPreviewTaskToggle'],
  ['右下角', 'editorBottomBarStyle'], ['角落微按钮', 'editorBottomBarStyle'],
  ['右下角', 'hiddenBottomRightButtons'], ['状态栏', 'hiddenBottomRightButtons'],
  ['主题声音', 'hiddenBottomRightButtons'], ['全文封面', 'hiddenBottomRightButtons'],
  ['文档统计', 'hiddenBottomRightButtons'], ['Theme switcher', 'hiddenBottomRightButtons'],
  ['双栏', 'editorLayout'], ['恢复全部窗口', 'startUpAction'],
  ['Base64', 'imageInsertAction'], ['紧凑内嵌', 'imageInsertAction'],
  ['PicList', 'imageUploader'], ['piclistUrl', 'piclistUrl'],
  ['Content Display', 'compactMode'], ['内容显示', 'compactCodeMaxLines'],
  ['工具栏大小', 'topFormatToolbarSize'], ['特大', 'topFormatToolbarSize'], ['toolbar size', 'topFormatToolbarSize']
])('finds %s in option and group labels', (query, key) => {
  const results = getTranslatedSearchContent().filter(entry => matchesSearch(entry, query))
  expect(results.map(entry => entry.key)).toContain(key)
})

it('targets the controlling select when dependent settings are hidden', () => {
  for (const key of ['splitSourcePosition', 'splitPreviewTaskToggle', 'splitPreviewHighlight', 'splitPreviewHighlightStyle', 'splitPreviewHighlightEdgeColor']) {
    expect(preferenceDefinitions[key].fallback).toBe('editorLayout')
  }
  for (const key of ['translationModel', 'translationPrompt']) {
    expect(preferenceDefinitions[key].fallback).toBe('translationService')
  }
})
