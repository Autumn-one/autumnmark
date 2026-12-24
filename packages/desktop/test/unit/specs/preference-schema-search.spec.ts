import { expect, it, vi } from 'vitest'
import { preferenceDefinitions } from '@/prefComponents/registry'
import { editorGroups, generalGroups } from '@/prefComponents/categories'
import { getTranslatedSearchContent, matchesSearch } from '../../../src/renderer/src/prefComponents/sideBar/config'

vi.mock('../../../src/renderer/src/i18n', async() => {
  const { default: locale } = await import('../../../static/locales/zh-CN.json')
  return {
    t: (key: string) => key.split('.').reduce<unknown>((value, part) =>
      (value as Record<string, unknown>)[part], locale)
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
  ['阅读模式', 'defaultOpenMode'], ['MyMemory', 'translationService'],
  ['待办', 'splitPreviewTaskToggle'], ['checkbox', 'splitPreviewTaskToggle'],
  ['双栏', 'editorLayout'], ['恢复全部窗口', 'startUpAction'],
  ['Base64', 'imageInsertAction'], ['紧凑内嵌', 'imageInsertAction'],
  ['PicList', 'imageUploader'], ['piclistUrl', 'piclistUrl'],
  ['Content Display', 'compactMode'], ['内容显示', 'compactCodeMaxLines']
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
