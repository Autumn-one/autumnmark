import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { once } from 'node:events'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { readZipEntries, slidePictures } from '../pptx'
import { launchWithMarkdown, sendIpcToRenderer } from './helpers'

async function exportSlides(app: ElectronApplication, page: Page, dark: boolean, filename = 'science.pptx') {
  const target = test.info().outputPath(filename)
  await app.evaluate(({ dialog }, path) => {
    dialog.showSaveDialog = async() => ({ canceled: false, filePath: path })
  }, target)
  await page.evaluate(() => {
    window.electron.ipcRenderer.on('mt::export-success', (_event, result) => {
      Reflect.set(window, 'pptxDestination', result.filePath)
    })
  })
  await sendIpcToRenderer(app, 'mt::show-export-dialog', 'pptx')
  const dialog = page.locator('.print-settings-dialog')
  if (dark) {
    await dialog.locator('#tab-theme').click()
    await dialog.locator('#pane-theme .el-select').click()
    await page.getByRole('option', { name: 'Modern Dark' }).click()
  }
  await dialog.locator('.button-primary').click()
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'pptxDestination')), { timeout: 30000 }).toBe(target)
  return readZipEntries(await readFile(target))
}

test('PPTX embeds visible KaTeX and chemical formulas plus mixed SVG and WebP images', async() => {
  test.setTimeout(90000)
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 30"><rect width="50" height="30" fill="red"/></svg>'
  const markdown = [
    '## Science', 'Energy $E=mc^2$ and $\\frac{a}{b}$ in text.',
    '$$\n\\sqrt{1+x^2}\n$$', '$$\\ce{2H2 + O2 -> 2H2O}$$',
    '## Pictures', 'Before ![red](data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64') + ') after',
    '![blue](blue%20tile.webp)'
  ].join('\n\n')
  const { app, page, filePath } = await launchWithMarkdown(markdown, { preferences: { language: 'en' } })
  try {
    const webp = await page.evaluate(() => {
      const canvas = document.createElement('canvas')
      canvas.width = 40
      canvas.height = 20
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Canvas missing')
      ctx.fillStyle = 'blue'
      ctx.fillRect(0, 0, 40, 20)
      return canvas.toDataURL('image/webp')
    })
    await writeFile(join(dirname(filePath), 'blue tile.webp'), Buffer.from(webp.split(',')[1], 'base64'))
    const entries = await exportSlides(app, page, true)
    const slides = [...entries].filter(([name]) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
      .map(([, data]) => data.toString()).join('\n')
    expect(slides).toContain('E=mc²')
    expect(slides).toContain('Before')
    expect(slides).toContain('after')
    expect(slides).not.toContain('[Image:')
    const pictures = slidePictures(entries)
    expect(pictures).toHaveLength(5)
    for (const { data, xml } of pictures) {
      expect(data.toString('ascii', 1, 4)).toBe('PNG')
      const stats = await page.evaluate(async url => {
        const image = new Image()
        image.src = url
        await image.decode()
        const canvas = document.createElement('canvas')
        const width = canvas.width = image.naturalWidth
        const height = canvas.height = image.naturalHeight
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('Canvas missing')
        ctx.drawImage(image, 0, 0)
        const pixels = ctx.getImageData(0, 0, width, height).data
        let ink = 0
        let edge = 0
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i + 3] < 128) continue
          if (pixels[i] > 200 && pixels[i + 1] > 200 && pixels[i + 2] > 200) ink++
          const x = (i / 4) % width
          const y = Math.floor(i / 4 / width)
          if (x === 0 || x === width - 1 || y === 0 || y === height - 1) edge++
        }
        return { width, height, ink, edge }
      }, 'data:image/png;base64,' + data.toString('base64'))
      if (xml.includes('descr="red"')) {
        expect(stats.width).toBeGreaterThan(1000)
        expect(stats.width / stats.height).toBeCloseTo(5 / 3, 2)
        expect(stats.edge).toBeGreaterThan(0)
      } else if (xml.includes('descr="blue"')) expect(stats).toMatchObject({ width: 40, height: 20 })
      else {
        expect(stats.ink, xml).toBeGreaterThan(100)
        expect(stats.edge, xml).toBe(0)
      }
    }
  } finally {
    await app.close()
  }
})

test('PPTX embeds remote images offline and keeps a failed image URL out of the deck', async() => {
  test.setTimeout(90000)
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAAEnQAABJ0Ad5mH3gAAAAdSURBVDhPY5Cb8P8/JZgBXYBUPGrAqAGjBgwWAwAsZKwfgyie3AAAAABJRU5ErkJggg==',
    'base64'
  )
  const server = createServer((req, res) => {
    if (req.url === '/image') res.writeHead(200, { 'Content-Type': 'application/octet-stream' }).end(png)
    else res.writeHead(404).end()
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const host = 'http://127.0.0.1:' + (server.address() as AddressInfo).port
    const markdown = [
      '## Images', '![first](' + host + '/image) ![again](' + host + '/image)',
      '![](' + host + '/missing?token=private)', '$$\\badcommand$$', '$$a+b$$'
    ].join('\n\n')
    const { app, page } = await launchWithMarkdown(markdown)
    try {
      const entries = await exportSlides(app, page, false)
      const pictures = slidePictures(entries)
      expect(pictures).toHaveLength(3)
      expect(pictures.filter(pic => pic.data.equals(png))).toHaveLength(2)
      const xml = [...entries].filter(([name]) => name.startsWith('ppt/slides/')).map(([, data]) => data.toString()).join('')
      expect(xml).toContain('[Image: unavailable]')
      expect(xml).toContain('\\badcommand')
      expect(xml).not.toContain('token=private')
      expect(xml).not.toContain(host)
    } finally {
      await app.close()
    }
  } finally {
    server.close()
  }
})

test('PPTX restores inline HTML/Muya styles, formatted titles, tables, alerts, and syntax-highlighted code', async() => {
  test.setTimeout(90000)
  const markdown = [
    '# 研讨会 <span style="color:#c0392b">春季计划</span>',
    '报告人 <u>陈晓</u> 和 *Lin*',
    '## 重点 <mark>项目</mark> 与 [资料](https://example.org/plan)',
    '普通 **加粗** *斜体* ~~废弃~~ <u>下划线</u> <mark>标记</mark> ==高亮==',
    'H<sub>2</sub>O 与 X<sup>3</sup>，还有 H~2~O 与 X^3^。',
    '建议 <span style="color:#d32f2f;background-color:#fff176;font-size:24px;font-family:Georgia">Plan A</span> 正常，`a == b`。',
    '> [!TIP]\n> 注意 <mark>日期</mark> 与 **重点**。',
    '| 内容 | 公式 | 数量 |\n|:--|:--:|--:|\n| <u>甲</u> | CO<sub>2</sub> | <span style="color:#d32f2f">42</span> |',
    '```ts\nconst result = count > 5 ? "yes" : "no"\nconsole.log(result)\n```'
  ].join('\n\n')

  const { app, page } = await launchWithMarkdown(markdown, {
    preferences: { language: 'en', highlightSyntax: true, superSubScript: true }
  })
  try {
    const lightEntries = await exportSlides(app, page, false, 'styled-light.pptx')
    const lightXml = [...lightEntries]
      .filter(([name]) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
      .map(([, data]) => data.toString('utf8'))
      .join('\n')

    expect(lightXml).toContain('<a:srgbClr val="C0392B"/>')
    expect(lightXml).toContain('<a:srgbClr val="D32F2F"/>')
    expect(lightXml).toContain('<a:highlight><a:srgbClr val="FFF176"/></a:highlight>')
    expect(lightXml).toContain('sz="1800"')
    expect(lightXml).toContain('typeface="Georgia"')
    expect(lightXml).toContain('baseline="-40000"')
    expect(lightXml).toContain('baseline="30000"')
    expect(lightXml).toContain('<a:hlinkClick')
    expect(lightXml).toContain('<a:tbl>')
    expect(lightXml).toContain('<a:srgbClr val="F0FDF4"/>')
    expect(lightXml).toContain('<a:srgbClr val="7C3AED"/>')
    expect(lightXml).not.toContain('==高亮==')
    expect(lightXml).not.toContain('X^3^')

    const darkEntries = await exportSlides(app, page, true, 'styled-dark.pptx')
    const darkXml = [...darkEntries]
      .filter(([name]) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
      .map(([, data]) => data.toString('utf8'))
      .join('\n')

    expect(darkXml).toContain('<a:srgbClr val="052E16"/>')
    expect(darkXml).toContain('<a:srgbClr val="C084FC"/>')
    expect(darkXml).toContain('<a:srgbClr val="0F172A"/>')
  } finally {
    await app.close()
  }
})

test('PPTX paginates multi-line large titles, oversized styled blocks, and long wrapped code without losing content', async() => {
  test.setTimeout(90000)
  const sentence = '这段带颜色的文字较长，需要根据实际可用空间自动换页。'
  const longCode = Array.from({ length: 12 }, (_, i) =>
    `const number${i} = 'Some long sentence in the document. Some long sentence in the document. Some long sentence in the document. '`
  ).join('\n')
  const markdown = [
    '## <span style="font-size:48px">大型演示文稿里的标题应当能自动换行并且不盖住分隔线与后文</span>',
    '正文的第一句话，验证是否被标题遮挡。',
    '## 大号正文',
    `<span style="color:#c55d24;font-size:48px">${sentence.repeat(5)}</span>`,
    '## 长代码',
    '```ts\n' + longCode + '\n```',
    '## <u>列表标题</u>',
    `- <span style="color:#ff0000;font-size:48px">${sentence.repeat(4)}</span>\n- <mark>结束</mark>`
  ].join('\n\n')

  const { app, page } = await launchWithMarkdown(markdown, {
    preferences: { language: 'en', highlightSyntax: true, superSubScript: true }
  })
  try {
    const entries = await exportSlides(app, page, false, 'stress-light.pptx')
    const slideNames = [...entries.keys()]
      .filter(name => /^ppt\/slides\/slide\d+\.xml$/.test(name))
      .sort((a, b) => Number(/\d+/.exec(a)?.[0] ?? 0) - Number(/\d+/.exec(b)?.[0] ?? 0))
    expect(slideNames.length).toBeGreaterThanOrEqual(7)

    const slide1Xml = entries.get(slideNames[0])?.toString('utf8') ?? ''
    const titleBox = /<p:sp>[\s\S]*?<a:off x="\d+" y="(\d+)"\/><a:ext cx="\d+" cy="(\d+)"\/>[\s\S]*?大型演示文稿里的标题/.exec(slide1Xml)
    const dividerBox = /<p:sp>[\s\S]*?<a:off x="\d+" y="(\d+)"\/><a:ext cx="\d+" cy="22860"\/>/.exec(slide1Xml)
    expect(titleBox).not.toBeNull()
    expect(dividerBox).not.toBeNull()
    if (titleBox && dividerBox) {
      expect(Number(dividerBox[1])).toBeGreaterThan(Number(titleBox[1]) + Number(titleBox[2]))
    }

    const allXml = slideNames.map(name => entries.get(name)?.toString('utf8') ?? '').join('\n')
    for (let i = 0; i < 12; i++) {
      expect(allXml).toContain(`number${i}`)
    }
    expect(allXml).toContain('<a:srgbClr val="C55D24"/>')
    expect(allXml).toContain('<a:srgbClr val="7C3AED"/>')
    expect(allXml).toContain('<a:t>结束</a:t>')
  } finally {
    await app.close()
  }
})
