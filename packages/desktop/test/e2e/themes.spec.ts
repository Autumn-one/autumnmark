import { expect, test } from '@playwright/test'
import { featuredThemes } from '../../src/common/theme'
import type { ElectronApplication, Page } from 'playwright'
import { launchWithMarkdown, clickMenuById, selectEditorTheme, setSourceMarkdown } from './helpers'

test('Pine Ink is the default light theme and renders its paper and heading colors', async() => {
  const markdown = [
    'Introduction', '# Title', '## Section', '### Subsection', '#### Detail', '##### Note',
    '###### Colophon', '# Another title', 'Setext title\n============'
  ].join('\n\n')
  const { app, page } = await launchWithMarkdown(markdown, {
    preferences: { language: 'en', followSystemTheme: false }
  })
  try {
    const preferences = await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))
    expect(preferences).toMatchObject({ theme: 'pine-ink', lightModeTheme: 'pine-ink', darkModeTheme: 'violet-diary', localThemes: [] })
    const theme = await app.evaluate(({ Menu }) => Menu.getApplicationMenu()?.getMenuItemById('fixed-theme')?.label)
    expect(theme).toContain('松风明月')
    const background = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--editorBgColor').trim())
    await expect.poll(background).toBe('#faf7ef')
    const editor = page.locator('.mu-container')
    const titles = editor.locator('h1')
    await expect(titles).toHaveCount(3)
    for (const title of await titles.all()) {
      await expect(title).toHaveCSS('color', 'rgb(255, 245, 220)')
      await expect(title).toHaveCSS('background-image', /radial-gradient/)
      await expect(title).toHaveCSS('border-radius', '13px')
      await expect.poll(() => title.evaluate(el => getComputedStyle(el, '::after').backgroundImage))
        .toMatch(/repeating-radial-gradient/)
    }
    const section = editor.locator('h2')
    await expect(section).toHaveCSS('color', 'rgb(33, 62, 50)')
    await expect(section).toHaveCSS('background-image', /radial-gradient/)
    await expect.poll(() => section.evaluate(el => getComputedStyle(el, '::before').backgroundImage))
      .toMatch(/linear-gradient/)
    const subsection = editor.locator('h3')
    await expect(subsection).toHaveCSS('color', 'rgb(33, 69, 55)')
    await expect.poll(() => subsection.evaluate(el => getComputedStyle(el, '::before').borderTopColor))
      .toBe('rgb(171, 121, 65)')
    await expect(editor.locator('h4')).toHaveCSS('color', 'rgb(38, 76, 61)')
    await expect(editor.locator('h5')).toHaveCSS('color', 'rgb(57, 87, 74)')
    await expect(editor.locator('h6')).toHaveCSS('color', 'rgb(107, 88, 65)')
    await expect(editor.locator('h6')).toHaveCSS('font-weight', '600')
    const openingSettings = app.waitForEvent('window')
    await clickMenuById(app, 'openThemeSettings')
    const settings = await openingSettings
    await expect(settings.locator('.theme-card').first().getByRole('heading', { name: '松风明月', exact: true })).toBeVisible()
  } finally {
    await app.close()
  }
})

test('featured themes can be found by badge and applied with six styled heading levels', async() => {
  test.setTimeout(120000)
  const markdown = [
    'Intro', '# 海风来信', '## 沿着旧码头散步', '### 灯塔下的书店', '#### 明信片的背面',
    '##### 寄信的时间', '###### 页边小记'
  ].join('\n\n')
  const { app, page } = await launchWithMarkdown(markdown, {
    preferences: { language: 'zh-CN', followSystemTheme: false }
  })
  try {
    const openingSettings = app.waitForEvent('window')
    await clickMenuById(app, 'openThemeSettings')
    const settings = await openingSettings
    const cards = settings.locator('.theme-card')
    await expect(cards.locator('.theme-featured')).toHaveCount(featuredThemes.length)
    for (const query of ['鬼灭之刃', 'Demon Slayer', '鬼滅の刃']) {
      await settings.locator('.theme-search input').fill(query)
      await expect(cards.locator('h5')).toHaveText(['藤花夜行'])
    }
    await settings.locator('.theme-search input').fill('雏田')
    await expect(cards.locator('h5')).toHaveText(['向阳而立'])
    await settings.locator('.theme-search input').fill('一尾')
    await expect(cards.locator('h5')).toHaveText(['终谷之痕'])
    await settings.locator('.theme-search input').fill('仙逆')
    await expect(cards.locator('h5')).toHaveText(['一战天道', '雾海丹心', '藤家人头堡', '二战天道'])
    await settings.locator('.theme-search input').fill('咒术回战')
    await expect(cards.locator('h5')).toHaveText(['无量空处'])
    await settings.locator('.theme-search input').fill('君麻吕')
    await expect(cards.locator('h5')).toHaveText(['砂海骨林', '骨上生花'])
    await settings.locator('.theme-search input').fill('完美世界')
    await expect(cards.locator('h5')).toHaveText(['双石大战', '荒天帝 · 独断万古', '柳神 · 一叶三千界', '石毅 · 重瞳开天', '重瞳者', '火桑花开', '独战七神', '魔女'])
    await settings.locator('.theme-search input').fill('荒天帝')
    await expect(cards.locator('h5')).toHaveText(['荒天帝 · 独断万古', '独战七神'])
    await settings.locator('.theme-search input').fill('石毅')
    await expect(cards.locator('h5')).toHaveText(['双石大战', '石毅 · 重瞳开天', '重瞳者'])
    await settings.locator('.theme-search input').fill('犬夜叉')
    await expect(cards.locator('h5')).toHaveText(['穿越时空的思念', '星落桔梗'])
    for (const query of ['MÄR', '魔兵传奇']) {
      await settings.locator('.theme-search input').fill(query)
      await expect(cards.locator('h5')).toHaveText(['魔兵传奇 · 童话之门', '桃乐丝 · 西风魔女'])
    }
    for (const [query, name] of [
      ['宇智波鼬', '月下鸦影'], ['Itachi', '月下鸦影'],
      ['宇智波斑', '血月降临'], ['Madara', '血月降临'],
      ['剑锋传奇', '剑风传奇'], ['格斯', '剑风传奇'], ['Berserk', '剑风传奇'],
      ['修魔海', '雾海丹心'], ['李慕婉', '雾海丹心'], ['Wang Lin', '雾海丹心'],
      ['柳神', '柳神 · 一叶三千界'], ['Willow God', '柳神 · 一叶三千界'],
      ['截天术', '魔女'], ['天狐仙子', '魔女'], ['重瞳开天', '石毅 · 重瞳开天'], ['重瞳者', '重瞳者'], ['Twin Shi', '双石大战'],
      ['火灵儿', '火桑花开'], ['Huo Linger', '火桑花开'],
      ['艾伦', '艾伦 · 向前'], ['Eren', '艾伦 · 向前'],
      ['百宝', '魔兵传奇 · 童话之门'], ['Dorothy', '桃乐丝 · 西风魔女'], ['桃乐丝', '桃乐丝 · 西风魔女'],
      ['顶上战争', '顶上余烬'], ['独断万古', '荒天帝 · 独断万古'], ['Huang Tiandi', '荒天帝 · 独断万古'], ['七神下界', '独战七神'], ['Death Note', '雨中钟声'], ['不破爱花', '绝园的暴风雨'], ['Blast of Tempest', '绝园的暴风雨'], ['小右', '寄生兽 · 共生'], ['Parasyte', '寄生兽 · 共生'],
      ['鲁路修', '零之镇魂曲'], ['Code Geass', '零之镇魂曲'],
      ['八门凯', '八门遁甲 · 夜凯'], ['Might Guy', '八门遁甲 · 夜凯'],
      ['七龙珠', '金色觉醒'], ['Kikyo', '星落桔梗'], ['陆雪琪', '一舞惊鸿'], ['Haku', '白 · 雾中初雪'], ['再不斩', '白 · 雾中初雪']
    ]) {
      await settings.locator('.theme-search input').fill(query)
      await expect(cards.locator('h5')).toHaveText([name])
    }
    await settings.locator('.theme-search input').fill('精选')
    await expect(cards.locator('h5')).toHaveText([
      '松风明月', '海棠花笺', '晴空航邮', '落樱春信', '月下樱笺', '行星图志', '木叶初晴', '木叶忍卷', '山河两断',
      '湘南夏日', '八月物语', '梅利远航', '一战天道', '砂海骨林', '骨上生花', '向阳而立',
      '顶上余烬', '金色觉醒', '一舞惊鸿', '穿越时空的思念', '自由之翼', '魔兵传奇 · 童话之门', '寄生兽 · 共生', '白 · 雾中初雪',
      '暮紫日记', '星轨夜航', '鎏金剧场', '赤曜行星', '星河旋臂', '晓夜鸦影', '旋臂之夜', '星辰十二宫', '晓月写轮', '月下鸦影', '血月降临', '和解之印', '终谷之痕',
      '雾海丹心', '藤家人头堡', '二战天道', '无量空处', '剑风传奇', '双石大战', '荒天帝 · 独断万古', '柳神 · 一叶三千界', '石毅 · 重瞳开天', '重瞳者', '火桑花开', '独战七神', '魔女', '雨中钟声', '星落桔梗', '藤花夜行', '月牙天冲', '艾伦 · 向前', '桃乐丝 · 西风魔女', '绝园的暴风雨', '零之镇魂曲',
      '八门遁甲 · 夜凯'
    ])
    const editor = page.locator('.mu-container')
    for (const [name, color, dark] of [
      ['艾伦 · 向前', 'rgb(255, 243, 220)', true],
      ['桃乐丝 · 西风魔女', 'rgb(255, 240, 215)', true],
      ['魔兵传奇 · 童话之门', 'rgb(255, 245, 215)', false],
      ['零之镇魂曲', 'rgb(255, 229, 179)', true],
      ['寄生兽 · 共生', 'rgb(255, 246, 223)', false],
      ['白 · 雾中初雪', 'rgb(19, 54, 70)', false],
      ['海棠花笺', 'rgb(96, 34, 42)', false],
      ['晴空航邮', 'rgb(20, 59, 135)', false],
      ['落樱春信', 'rgb(94, 32, 58)', false],
      ['月下樱笺', 'rgb(255, 243, 217)', false],
      ['行星图志', 'rgb(255, 245, 218)', false],
      ['木叶初晴', 'rgb(36, 48, 68)', false],
      ['木叶忍卷', 'rgb(255, 247, 232)', false],
      ['湘南夏日', 'rgb(19, 41, 65)', false],
      ['八月物语', 'rgb(255, 255, 255)', false],
      ['梅利远航', 'rgb(89, 48, 25)', false],
      ['雾海丹心', 'rgb(255, 240, 206)', true],
      ['藤家人头堡', 'rgb(255, 240, 215)', true],
      ['一战天道', 'rgb(22, 47, 75)', false],
      ['二战天道', 'rgb(240, 248, 255)', true],
      ['无量空处', 'rgb(244, 250, 255)', true],
      ['剑风传奇', 'rgb(248, 233, 210)', true],
      ['魔女', 'rgb(255, 219, 159)', true],
      ['荒天帝 · 独断万古', 'rgb(255, 226, 162)', true],
      ['柳神 · 一叶三千界', 'rgb(255, 243, 204)', true],
      ['石毅 · 重瞳开天', 'rgb(255, 229, 178)', true],
      ['火桑花开', 'rgb(255, 229, 187)', true],
      ['双石大战', 'rgb(255, 241, 205)', true],
      ['砂海骨林', 'rgb(255, 249, 234)', false],
      ['骨上生花', 'rgb(20, 45, 41)', false],
      ['向阳而立', 'rgb(53, 44, 70)', false],
      ['顶上余烬', 'rgb(16, 57, 81)', false],
      ['重瞳者', 'rgb(255, 236, 190)', true],
      ['独战七神', 'rgb(255, 225, 162)', true],
      ['雨中钟声', 'rgb(246, 239, 227)', true],
      ['金色觉醒', 'rgb(255, 203, 22)', false],
      ['星落桔梗', 'rgb(255, 244, 244)', true],
      ['一舞惊鸿', 'rgb(16, 55, 94)', false],
      ['藤花夜行', 'rgb(255, 242, 217)', true],
      ['星轨夜航', 'rgb(243, 249, 255)', true],
      ['鎏金剧场', 'rgb(255, 223, 156)', true],
      ['赤曜行星', 'rgb(255, 244, 227)', true],
      ['星河旋臂', 'rgb(251, 247, 255)', true],
      ['晓夜鸦影', 'rgb(255, 242, 222)', true],
      ['旋臂之夜', 'rgb(255, 247, 246)', true],
      ['星辰十二宫', 'rgb(255, 243, 214)', true],
      ['晓月写轮', 'rgb(255, 243, 244)', true],
      ['月下鸦影', 'rgb(255, 249, 240)', true],
      ['血月降临', 'rgb(255, 241, 222)', true],
      ['八门遁甲 · 夜凯', 'rgb(255, 244, 230)', true],
      ['山河两断', 'rgb(21, 45, 39)', false],
      ['终谷之痕', 'rgb(255, 245, 221)', true],
      ['和解之印', 'rgb(245, 249, 255)', true]
    ] as const) {
      const card = cards.filter({ has: settings.getByRole('heading', { name, exact: true }) })
      await expect(card.frameLocator('iframe').locator('h1')).toHaveCSS('color', color)
      await card.getByRole('button', { name: `应用 · ${name}`, exact: true }).click()
      await expect(settings.locator('.theme-slot strong')).toHaveText(name)
      await expect(settings.locator('.theme-slot .theme-featured')).toHaveText('精选')
      await expect(editor.locator('h1')).toHaveCSS('color', color)
      expect(await page.locator('body').evaluate(body => body.classList.contains('dark'))).toBe(dark)
      const levels = await editor.locator('.mu-atx-heading').evaluateAll(headings => headings.map(heading => ({
        color: getComputedStyle(heading).color,
        decorated: getComputedStyle(heading).backgroundImage !== 'none' ||
          ['::before', '::after'].some(pseudo => getComputedStyle(heading, pseudo).content !== 'none')
      })))
      expect(new Set(levels.map(level => level.color)).size, name).toBe(6)
      expect(levels.every(level => level.decorated)).toBe(true)
    }
  } finally {
    await app.close()
  }
})

test('Konoha and Akatsuki scale the cover art and wrap long headings without hiding the emblems', async() => {
  const markdown = [
    'Intro', '第七班任务录\n===', '两枚铃铛，三名下忍，只有互相配合才能通过考验\n---',
    '### 规则里的破绽', '#### 木桩旁的午休', '##### 迟到的合格通知', '###### 任务后记'
  ].join('\n\n')
  const { app, page } = await launchWithMarkdown(markdown, { preferences: { followSystemTheme: false } })
  try {
    const editor = page.locator('.mu-container')
    for (const id of ['konoha-dawn', 'akatsuki-night']) {
      await selectEditorTheme(page, id)
      const cover = editor.locator('h1.mu-setext-heading')
      const section = editor.locator('h2.mu-setext-heading')
      await expect(cover).toHaveCSS('background-image', /radial-gradient/)
      await expect.poll(() => section.evaluate(el => getComputedStyle(el, '::after').clipPath)).toMatch(/^path\(/)
      for (const width of [320, 700]) {
        await editor.evaluate((el, pixels) => {
          el.style.boxSizing = 'content-box'
          el.style.width = pixels + 'px'
        }, width)
        const art = await cover.locator('.mu-content').evaluate(el => {
          const style = getComputedStyle(el, '::before')
          return { path: style.clipPath, scale: new DOMMatrix(style.transform).a }
        })
        expect(art.path).toMatch(/^path\(/)
        expect(art.scale).toBeCloseTo(Math.min(1, width / 665))
        const levels = await editor.locator('.mu-setext-heading, .mu-atx-heading').evaluateAll(nodes =>
          nodes.map(el => ({
            size: parseFloat(getComputedStyle(el).fontSize),
            overflow: el.scrollWidth - el.clientWidth
          }))
        )
        expect(levels).toHaveLength(6)
        for (const [index, level] of levels.entries()) {
          expect(level.overflow).toBeLessThanOrEqual(1)
          if (index > 0) expect(level.size).toBeLessThan(levels[index - 1].size)
        }
      }
    }
  } finally {
    await app.close()
  }
})

test('Kimimaro leaves room for long headings by shrinking the landscape after the title', async() => {
  const story = [
    '序', '柳之舞\n---', '### 椿之舞', '## 穿过山谷，在雨里等一朵山茶开', '### 那一枚停在刀锋上的柳叶'
  ].join('\n\n')
  const { app, page } = await launchWithMarkdown(story, {
    preferences: { theme: 'kimimaro', followSystemTheme: false, themeMotion: 'off' }
  })
  try {
    const editor = page.locator('.editor-wrapper .mu-container')
    const short = editor.locator('h2.mu-setext-heading')
    const long = editor.locator('h2.mu-atx-heading')
    await expect(short).toHaveCSS('font-family', /Kimimaro Brush/)
    await expect.poll(() => short.evaluate(el => getComputedStyle(el, '::after').backgroundImage)).toContain('data:image/webp')
    for (const width of [700, 320]) {
      await editor.evaluate((el, pixels) => {
        el.style.boxSizing = 'content-box'
        el.style.width = pixels + 'px'
      }, width)
      const headings = await editor.locator('h2, h3').evaluateAll(nodes => nodes.map(el => ({
        size: parseFloat(getComputedStyle(el).fontSize),
        ornament: getComputedStyle(el, '::before').backgroundImage.includes('data:image/svg'),
        landscape: parseFloat(getComputedStyle(el, '::after').width),
        overflow: el.scrollWidth - el.clientWidth
      })))
      for (const heading of headings) {
        expect(heading.ornament).toBe(true)
        expect(heading.overflow).toBeLessThanOrEqual(1)
      }
      const [chapter, section, longer] = headings
      expect(chapter.size).toBeGreaterThan(section.size)
      expect(chapter.landscape).toBeGreaterThan(longer.landscape)
    }
    await expect(long.locator('.mu-content')).toHaveCSS('white-space', 'normal')
    await expect.poll(() => long.evaluate(el => parseFloat(getComputedStyle(el, '::after').width))).toBe(0)
  } finally {
    await app.close()
  }
})

test('illustrated themes keep their heading hierarchy in narrow and wide columns', async() => {
  const markdown = [
    'Intro', '山野手记\n===', '春日的山谷\n---', '### 沿溪而上', '#### 石桥旁的花影',
    '##### 手绘路线', '###### 页边小记', '> 日出之前', '- [x] 下载地图', '| 地点 |\n| --- |\n| 石桥 |'
  ].join('\n\n')
  const { app, page } = await launchWithMarkdown(markdown, {
    preferences: { followSystemTheme: false }
  })
  try {
    const editor = page.locator('.mu-container')
    const headings = editor.locator('.mu-setext-heading, .mu-atx-heading')
    await expect(headings).toHaveCount(6)
    for (const id of ['moonlit-sakura', 'planetary-atlas', 'spiral-night']) {
      await selectEditorTheme(page, id)
      await expect(editor.locator('.mu-block-quote')).toBeVisible()
      await expect(editor.locator('.mu-table-inner')).toBeVisible()
      await expect(editor.locator('.mu-task-list-item .mu-paragraph')).toHaveCSS('text-decoration-line', 'line-through')
      for (const width of [320, 640]) {
        await editor.evaluate((el, pixels) => {
          el.style.boxSizing = 'content-box'
          el.style.width = pixels + 'px'
        }, width)
        const levels = await headings.evaluateAll(nodes => nodes.map(node => {
          const style = getComputedStyle(node)
          return {
            size: parseFloat(style.fontSize),
            weight: parseFloat(style.fontWeight),
            image: style.backgroundImage,
            rule: style.backgroundSize,
            marker: getComputedStyle(node, '::before').content
          }
        }))
        expect(levels[0].image).toContain('radial-gradient')
        expect(levels[1].rule).toContain('100% 1px')
        expect(levels[2].image).toContain('linear-gradient')
        expect(levels[2].rule).not.toContain('100%')
        for (const [index, level] of levels.entries()) {
          expect(level.marker).not.toBe('none')
          if (index === 0) continue
          expect(level.size).toBeLessThan(levels[index - 1].size)
          expect(level.weight).toBeLessThan(levels[index - 1].weight)
        }
      }
    }
  } finally {
    await app.close()
  }
})

test('Airmail ends the dashed rule at the last line of each H3 and tints H4', async() => {
  const markdown = [
    '海风来信', '### 写给你的明信片', '#### 背面的小字', '### 去山顶的红色邮筒寄信，再赶最后一班渡轮回家'
  ].join('\n\n')
  const { app, page } = await launchWithMarkdown(markdown, {
    preferences: { theme: 'airmail', followSystemTheme: false }
  })
  try {
    const editor = page.locator('.mu-container')
    await expect(editor.locator('h4')).toHaveCSS('background-color', 'rgb(227, 239, 255)')
    const headings = editor.locator('h3')
    await expect(headings).toHaveCount(2)
    await headings.last().evaluate(async el => {
      await document.fonts.ready
      const text = el.querySelector('.mu-content')
      if (!text) throw new Error('Expected heading content')
      // CJK glyph widths vary with the fallback fonts installed on the runner.
      const textWidth = text.getBoundingClientRect().width
      el.style.maxWidth = `calc(${textWidth * 0.65}px + 1.32em)`
    })
    for (const [index, heading] of (await headings.all()).entries()) {
      await expect(heading).toHaveCSS('background-image', 'none')
      const rule = await heading.locator('> .mu-content').evaluate(content => {
        const lines = Array.from(content.getClientRects()).filter(rect => rect.width > 0)
        const lastLine = lines.at(-1)
        const title = content.parentElement
        if (!title || !lastLine) throw new Error('Expected a visible heading')
        const style = getComputedStyle(content, '::after')
        return {
          lines: lines.length,
          image: style.backgroundImage,
          width: parseFloat(style.width),
          expectedWidth: lastLine.right - title.getBoundingClientRect().left
        }
      })
      expect(rule.lines).toBe(index + 1)
      expect(rule.image).toContain('repeating-linear-gradient')
      expect(rule.width).toBeCloseTo(rule.expectedWidth, 0)
    }
  } finally {
    await app.close()
  }
})

test('the split source pane keeps its theme background and syntax colors', async() => {
  const { app, page } = await launchWithMarkdown('# Heading\n\nPlain text\n', {
    preferences: { language: 'en', editorLayout: 'split', theme: 'pine-ink', followSystemTheme: false }
  })
  try {
    const source = page.locator('.split-view .source-code')
    const previewPane = page.locator('.split-preview-pane')
    const text = source.locator('.CodeMirror-line').filter({ hasText: 'Plain text' })
    await expect(source).toHaveCSS('background-color', 'rgb(250, 247, 239)')
    await expect(text).toHaveCSS('color', 'rgb(48, 60, 53)')
    await expect(source.locator('.cm-header').filter({ hasText: 'Heading' })).toHaveCSS('color', 'rgb(37, 93, 79)')
    await expect(source.locator('.CodeMirror-cursor').first()).toHaveCSS('border-left-color', 'rgb(48, 60, 53)')
    await expect(previewPane).toHaveCSS('background-color', 'rgb(250, 247, 239)')

    await selectEditorTheme(page, 'light')
    await expect(source).toHaveCSS('background-color', 'rgb(255, 255, 255)')
    await expect(text).toHaveCSS('color', 'rgb(77, 77, 77)')

    await selectEditorTheme(page, 'graphite')
    await expect(source).toHaveCSS('background-color', 'rgb(247, 247, 247)')
    await expect(text).toHaveCSS('color', 'rgb(0, 0, 0)')

    await selectEditorTheme(page, 'violet-diary')
    await expect(source).toHaveCSS('background-color', 'rgb(34, 30, 46)')
    await expect(previewPane).toHaveCSS('background-color', 'rgb(34, 30, 46)')
    await expect(text).toHaveCSS('color', 'rgb(255, 255, 255)')

    await selectEditorTheme(page, 'night-orbit')
    await expect(source).toHaveCSS('background-color', 'rgb(11, 19, 38)')
    await expect(text).toHaveCSS('color', 'rgb(196, 211, 235)')
    await expect(source.locator('.cm-header').filter({ hasText: 'Heading' })).toHaveCSS('color', 'rgb(112, 229, 239)')
  } finally {
    await app.close()
  }
})

test('Violet Diary is a built-in dark theme with distinct section and subsection headings', async() => {
  const markdown = '# 山间手记\n\n## 雾起之前\n\n### 溪边小径\n\n归途随记\n----'
  const { app, page } = await launchWithMarkdown(markdown, {
    preferences: { language: 'en', followSystemTheme: false }
  })
  try {
    await selectEditorTheme(page, 'violet-diary')
    await expect(page.locator('body')).toHaveClass(/(^|\s)dark(\s|$)/)
    const editor = page.locator('.mu-container')
    const section = editor.locator('h2.mu-atx-heading')
    await expect(section).toHaveCSS('font-size', '27px')
    await expect(section).toHaveCSS('background-image', /radial-gradient/)
    await expect(editor.locator('h2.mu-setext-heading')).toHaveCSS('font-size', '27px')
    const subsection = editor.locator('h3')
    await expect(subsection).toHaveCSS('font-size', '20px')
    await expect.poll(() => subsection.evaluate(el => getComputedStyle(el, '::before').borderTopColor))
      .toBe('rgb(218, 174, 213)')
    const preferences = await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))
    expect(preferences).toMatchObject({ theme: 'violet-diary', localThemes: [] })
    const openingSettings = app.waitForEvent('window')
    await clickMenuById(app, 'openThemeSettings')
    const settings = await openingSettings
    await expect(settings.locator('.theme-card.is-active').getByRole('heading', { name: '暮紫日记', exact: true })).toBeVisible()

    await selectEditorTheme(page, 'rose-pine-moon')
    await expect(section).toHaveCSS('background-image', 'none')
  } finally {
    await app.close()
  }
})

test('Violet Diary retains a saved custom theme with a distinct name in the menu and settings', async() => {
  const local = {
    version: 1 as const,
    id: 'local:rose-pine-moon:12345678-1234-4567-8234-123456789012',
    name: '暮紫日记',
    base: 'rose-pine-moon',
    values: { accent: '#efabc8' },
    css: ':root { --editorColor: #e5dbea; }'
  }
  const { app, page } = await launchWithMarkdown('# Violet Diary', {
    preferences: { language: 'en', theme: local.id, darkModeTheme: local.id, followSystemTheme: false, localThemes: [local] }
  })
  try {
    const label = await app.evaluate(({ Menu }) => Menu.getApplicationMenu()?.getMenuItemById('fixed-theme')?.label)
    expect(label).toContain('暮紫日记 · Custom')
    await clickMenuById(app, 'previewThemes')
    const picker = page.locator('.theme-picker')
    await expect(picker.locator('[data-theme-id="violet-diary"] .ginkgo-leaf')).toHaveCount(1)
    await expect(picker.locator(`[data-theme-id="${local.id}"] .name`)).toHaveText('暮紫日记 · Custom')
    await expect(picker.locator(`[data-theme-id="${local.id}"] .ginkgo-leaf`)).toHaveCount(0)
    await picker.locator('aside header .close-picker').click()
    const preferences = await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))
    expect(preferences).toMatchObject({ theme: local.id, darkModeTheme: local.id, localThemes: [local] })

    const openingSettings = app.waitForEvent('window')
    await clickMenuById(app, 'openThemeSettings')
    const settings = await openingSettings
    const cards = settings.locator('.theme-card')
    await expect(cards.getByRole('heading', { name: '暮紫日记', exact: true })).toHaveCount(1)
    await expect(cards.filter({ has: settings.getByRole('heading', { name: '暮紫日记 · Custom', exact: true }) }))
      .toHaveClass(/is-active/)
    await expect(settings.locator('.theme-slot strong')).toHaveText('暮紫日记 · Custom')
    await expect(settings.locator('.theme-slot .theme-featured, .theme-card.is-active .theme-featured')).toHaveCount(0)
  } finally {
    await app.close()
  }
})

test('GitBook Teal styles prose and keeps the table and code typography', async() => {
  const markdown = [
    '# Title', '## Section', 'Some **emphasis**', '> Quote', '- [x] Task',
    '| Column |\n| --- |\n| **Cell** |', '```js\nconst n = 1\n```'
  ].join('\n\n')
  const { app, page } = await launchWithMarkdown(markdown, {
    preferences: { theme: 'light', followSystemTheme: false }
  })
  try {
    const editor = page.locator('.mu-container')
    await expect(editor.locator('h1')).toHaveCSS('text-align', 'center')
    await expect(editor.locator('h2')).toHaveCSS('background-color', 'rgb(17, 151, 125)')
    await expect(editor.locator('.mu-paragraph strong')).toHaveCSS('color', 'rgb(17, 151, 125)')
    await expect(editor.locator('blockquote')).toHaveCSS('background-color', 'rgb(245, 247, 249)')
    await expect(editor.locator('td strong')).toHaveCSS('color', 'rgb(77, 77, 77)')
    await expect(editor.locator('td strong')).toHaveCSS('font-family', /Open Sans/)
    await expect(editor.locator('.mu-code-block')).toHaveCSS('font-family', /DejaVu Sans Mono/)
    await expect.poll(() => editor.locator('.mu-checkbox-checked').evaluate(
      el => getComputedStyle(el, '::before').backgroundColor
    )).toBe('rgb(21, 172, 142)')
    await selectEditorTheme(page, 'graphite')
    await expect(editor.locator('h1')).not.toHaveCSS('text-align', 'center')
  } finally {
    await app.close()
  }
})

test.describe('Theme switching', () => {
  let app: ElectronApplication
  let page: Page

  test.beforeAll(async() => {
    const launched = await launchWithMarkdown('# Theme test\n\nHello theme world.\n')
    app = launched.app
    page = launched.page
  })

  test.afterAll(async() => {
    if (app) await app.close()
  })

  test('Switch to a dark theme adds body.dark', async() => {
    await selectEditorTheme(page, 'dracula')
    await expect(page.locator('body')).toHaveClass(/(^|\s)dark(\s|$)/)
  })

  test('Switch to a light theme removes body.dark', async() => {
    await selectEditorTheme(page, 'light')
    await page.waitForFunction(() => !document.body.classList.contains('dark'), null, {
      timeout: 5000
    })
    expect(await page.evaluate(() => document.body.classList.contains('dark'))).toBe(false)
  })

  test('Switch back to dark theme re-applies body.dark', async() => {
    await selectEditorTheme(page, 'nord')
    await expect(page.locator('body')).toHaveClass(/(^|\s)dark(\s|$)/)
  })

  // Item 282 — Prism code-block syntax highlighting token colors follow the
  // active theme. The @muyajs/core engine runs prism.highlightElement over the
  // code block content (codeBlockContent/index.ts), emitting standard Prism
  // token classes (span.token.keyword, span.token.number, …). Each theme ships
  // a matching Prism CSS (assets/themes/prismjs/<theme>.theme.css) that colors
  // those tokens. We assert the keyword token color is themed (non-default) and
  // differs between a dark theme (dracula) and the light baseline. Real pixel
  // fidelity stays manual; this just proves the wiring is live and theme-aware.
  test('Prism code-block token color follows the active theme', async() => {
    await setSourceMarkdown(page, app, '```js\nconst answer = 42\n```\n')

    // The language grammar loads asynchronously, so the token spans only
    // appear once prism.highlightElement has run. Poll until a keyword token
    // (rendered for `const`) shows up inside the editor's code block.
    await page.waitForFunction(
      () => !!document.querySelector('.editor-component span.token.keyword'),
      null,
      { timeout: 15000 }
    )

    const readKeywordColor = async(): Promise<string> => {
      return await page.evaluate(() => {
        const el = document.querySelector(
          '.editor-component span.token.keyword'
        ) as HTMLElement | null
        return el ? getComputedStyle(el).color : ''
      })
    }

    await selectEditorTheme(page, 'dracula')
    await expect(page.locator('body')).toHaveClass(/(^|\s)dark(\s|$)/)
    let darkColor = ''
    await expect
      .poll(
        async() => {
          darkColor = await readKeywordColor()
          return darkColor
        },
        { timeout: 10000 }
      )
      .not.toBe('rgb(0, 0, 0)')
    expect(darkColor).not.toBe('')

    await selectEditorTheme(page, 'light')
    await page.waitForFunction(() => !document.body.classList.contains('dark'), null, {
      timeout: 5000
    })
    let lightColor = ''
    await expect
      .poll(
        async() => {
          lightColor = await readKeywordColor()
          return lightColor
        },
        { timeout: 10000 }
      )
      .not.toBe('rgb(0, 0, 0)')
    expect(lightColor).not.toBe('')

    expect(lightColor).not.toBe(darkColor)
  })
})
