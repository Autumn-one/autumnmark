# 大文档分页审查 · 10 个已复现的缺陷

审查基线为 `release/v0.32.0` 的 [8aa5b717](https://github.com/Autumn-one/autumnmark/commit/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a)。**优先处理 01，已通过保存后的文件回读确认输入丢失。** 02 会选错引用地址，03 会漏替换，04–09 涉及分页解析和大纲，10 涉及 PDF 打印前的 HTML。

以下证据来自 Windows 下的 Vitest 函数级复现。01–09 使用真实临时文件和项目的磁盘分页函数，页码从 0 开始，区间右端不包含在内。04–06 调用 `_prepareWindow` 的同步解析回退路径。10 检查送往打印的标题 HTML。未模拟完整 Electron 界面或生成 PDF 文件。文末附有与编号对应的可执行用例。

## 01　清空分屏源码切片后继续输入，保存只保留了删除

**复现与结果**　在 224,000 字节的 Markdown 中，用 `selectMarkdownViewport` 选出范围 `[99760, 100848)`，起点位于第 1 页内部。仅清空当前源码切片，保持同一窗口版本，再输入 `NEW`。两次 `updateSource` 依次收到空串和 `NEW`，但两次草稿相同。将第二份草稿交给 `writeLargeFile` 后回读，文件为 222,912 字节，内容恰好等于原文删除该范围后的结果。预期为 222,915 字节，插入点应有 `NEW`。

**问题代码**　[largeFileViewport.ts:4699–4703](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/renderer/src/components/editorWithTabs/largeFileViewport.ts#L4699-L4703) 的 `editSource` 把当前切片交给 `_edit`。第一次删除后，[largeFileViewport.ts:4789–4797](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/renderer/src/components/editorWithTabs/largeFileViewport.ts#L4789-L4797) 通过 `range.endOffset = rangeEdit.endOffset` 将范围收缩到 `[99760, 99760)`。第二次输入进入 [largeFileText.ts:812–831](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/renderer/src/components/editorWithTabs/largeFileText.ts#L812-L831) 的 `applyRenderedRangeEdits`。

```ts
if (
  end > start ||
  (range.startOffset === range.endOffset && offset === range.startOffset && !slices.length)
) {
  const left = rawMarkdownOffset(raw, start)
  const right = rawMarkdownOffset(raw, end)
  slices.push({ page, start: left, end: right, text: raw.slice(left, right) })
}
```

这里的 `offset` 是页首。空区间在页内时，两个条件同时失败，随后 `if (!slices.length) return { pages, endOffset: range.endOffset }` 原样返回旧页。[largeFileViewport.ts:4773–4797](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/renderer/src/components/editorWithTabs/largeFileViewport.ts#L4773-L4797) 仍把 `rendered` 传给 `updateSource`，源码显示值和保存补丁由此分离。

## 02　标题后紧接的引用定义被跳过，跨页链接解析到第二个地址

**复现与结果**　开头写 `[read][guide]`，隔开 224,000 字节后写 `# Title\n[guide]: /right\n\n[guide]: /wrong\n`。全文 `ReferenceDefinitionIndex` 取第一个定义 `/right`。请求第 0–1 页的外部引用时，`definitionsAfter` 只含 `[guide]: /wrong`。

**问题代码**　[markdownContextIndex.ts:405–422](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/shared/markdownContextIndex.ts#L405-L422) 在每行末尾执行 `this._mayDefine = !!definition`。标题行使它变为 `false`，紧接的第一条定义无法通过 `this._mayDefine && !this._insideList`。[markdownContextIndex.ts:383–387](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/shared/markdownContextIndex.ts#L383-L387) 遇到空行才重新放行，第二条定义成为索引中的首条。[largeFileViewport.ts:2719–2728](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/renderer/src/components/editorWithTabs/largeFileViewport.ts#L2719-L2728) 把这个结果作为窗口后的引用定义传入编辑器。

## 03　源码查找能命中单独的 CR 换行，全部替换却返回零次

**复现与结果**　在文末写入 `left\rright`，用两行纯文本 `left\nright` 查找并全部替换成 `NEW`，关闭正则和全词匹配。查找结果为 1 处，范围 `[224000, 224010)`。替换准备返回 `{ status: 'ready', changes: [], count: 0 }`。预期替换同一处。

**问题代码**　[searchProjection.ts:46–51](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/shared/searchProjection.ts#L46-L51) 的查找快照使用 `page.replace(/\r\n?/g, '\n')`，包含单独的 CR。[largeFileViewport.ts:4199–4203](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/renderer/src/components/editorWithTabs/largeFileViewport.ts#L4199-L4203) 将源码模式下长度不超过 256 的非正则查询交给 `kind: 'replace'`。[bufferedEdit.ts:90–102](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/shared/bufferedEdit.ts#L90-L102) 只执行 `(await load(index)).text.replace(/\r\n/g, '\n')`，保留了单独的 CR，扫描器收到的文本与查找时不同。

## 04　列表后的代码围栏被反向识别，后续正文进入代码块

**复现与结果**　以 `- item\n\n ~~~js\n# Invisible\n~~~\n\n` 开头，起始围栏前有一个空格。随后放入 144,000 字节段落和 `# Real`。全文大纲只有 `Real`，分页大纲只有 `Invisible`。第 1–3 页的 `openingFence` 为 `~~~`，窗口首块为 `code-block`，窗口内没有识别出 `# Real`。

**问题代码**　[markdownContextIndex.ts:383–394](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/shared/markdownContextIndex.ts#L383-L394) 遇空行直接返回。下一行以空格开头，`else if (!line.startsWith(' ') && !line.startsWith('\t')) this._insideList = false` 没有执行。围栏检查要求 `!this._insideList`，所以跳过了已经退出列表的起始围栏。后面的顶格 `~~~` 反被当作开头，[largeFileViewport.ts:2515–2520](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/renderer/src/components/editorWithTabs/largeFileViewport.ts#L2515-L2520) 再把它拼到后续窗口前。

## 05　窗口从 HTML 注释中间开始时，注释内文本变成标题

**复现与结果**　用 `<!--` 开始多行注释，放入 144 个短段落，在 `-->` 前写 `# Invisible`，注释后写 `# Real`。全文解析和分页大纲都只识别 `Real`。从第 1 页开始解析三页时，窗口状态树出现了 `# Invisible` 和 `# Real` 两个标题。每行都短于 1,000 个字符。

**问题代码**　[markdownContextIndex.ts:353–356](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/shared/markdownContextIndex.ts#L353-L356) 用 `_htmlEnd` 跳过注释正文，但 [markdownContextIndex.ts:130–135](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/shared/markdownContextIndex.ts#L130-L135) 的页首记录只保存 `fence`、`table`、`mediaStartPage`，[markdownContextIndex.ts:298–309](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/shared/markdownContextIndex.ts#L298-L309) 的 `context()` 也没有返回注释状态。[largeFileViewport.ts:2515–2518](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/renderer/src/components/editorWithTabs/largeFileViewport.ts#L2515-L2518) 只补围栏、表头或列表前缀，因此窗口解析器看不到 `<!--`。

## 06　跨页块公式里的井号行被当成正文标题

**复现与结果**　开启 `texMathDollars`。在独占一行的两处 `$$` 之间写 36,000 行 `x+y` 和一行 `# Invisible`，闭合后写 `# Real`。全文解析只产生 `Real` 标题。分页大纲和第 1–3 页窗口都额外产生了 `Invisible`。

**问题代码**　[bufferedOutline.ts:103–113](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/shared/bufferedOutline.ts#L103-L113) 创建索引时只传入 `_options.frontMatter !== false` 作为语法选项。[markdownContextIndex.ts:390–422](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/shared/markdownContextIndex.ts#L390-L422) 处理围栏、HTML 和定义后把公式内的井号行作为 `'root'` 上报，[bufferedOutline.ts:231–240](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/shared/bufferedOutline.ts#L231-L240) 将其加入标题数组。[largeFileViewport.ts:2515–2518](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/renderer/src/components/editorWithTabs/largeFileViewport.ts#L2515-L2518) 的窗口前缀也没有公式起始符。全文解析器在 [markdownToState.ts:460–466](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/state/markdownToState.ts#L460-L466) 将该内容归入 `math-block`。

## 07　YAML 元数据超过第一页时，注释被列入大纲

**复现与结果**　打开 Front Matter 支持，以 `---\n# Invisible\n` 开头，追加 5,000 行 `#yaml comment`，再闭合元数据并写入 `# Real`。全文大纲为 `['Real']`，分页大纲为 `['Invisible', 'Real']`。本例所有元数据行都很短。

**问题代码**　[markdownContextIndex.ts:130–141](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/shared/markdownContextIndex.ts#L130-L141) 仅在 `page === 0 && this._frontMatter` 时调用 `getFrontMatterInfo(text).src`。[frontMatter.ts:19–39](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/utils/marked/frontMatter.ts#L19-L39) 需要一次匹配到结束标记，否则返回原文。第一页缺少结束标记时，索引立即按正文处理，后续页也没有继续收集元数据。

## 08　超长行末尾的注释结束符被丢弃，后续标题从大纲消失

**复现与结果**　首行为 `<!--`，下一行写 70,000 个 `x` 并在同一行末尾追加 `-->`，然后写空行和 `# Real`。全文大纲为 `['Real']`，分页大纲为空。与 05 不同，本例出错的是大纲索引自身。

**问题代码**　[markdownContextIndex.ts:312–323](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/shared/markdownContextIndex.ts#L312-L323) 在 `this._pendingLine.length + content.length > 64 * 1024` 时清空整行并设置 `_lineTooLong`。[markdownContextIndex.ts:326–356](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/shared/markdownContextIndex.ts#L326-L356) 在 `if (tooLong)` 分支提前返回，未执行 `if (line.toLowerCase().includes(this._htmlEnd)) this._htmlEnd = null`。后面的正常标题仍被当作注释内容跳过。

## 09　跨页表格后的分隔线把表头误升为二级标题

**复现与结果**　让 `| a | b |` 位于第 0 页末尾，表格对齐行和数据行位于第 1 页，数据行后直接接一行 `---`。全文大纲只有 `Real`，分页大纲多出 `| a | b |`。

**问题代码**　[markdownContextIndex.ts:405–421](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/shared/markdownContextIndex.ts#L405-L421) 将候选表头同时作为普通行上报，[bufferedOutline.ts:249–253](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/shared/bufferedOutline.ts#L249-L253) 将其存入 `_paragraph`。[markdownContextIndex.ts:364–378](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/shared/markdownContextIndex.ts#L364-L378) 确认表格后直接返回，未通知大纲清除该段落。表格结束后，[bufferedOutline.ts:231–246](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/shared/bufferedOutline.ts#L231-L246) 先执行 `paragraph && setextUnderline.exec(line)`，再检查分隔线，于是 `---` 被当成表头的 Setext 下划线。

## 10　分页 PDF 导出把内容选项卡标题中的竖线打印出来

**复现与结果**　在 `<!-- tabs -->` 与 `<!-- /tabs -->` 之间放置 `## | Alpha` 和正文。对同一份多页输入调用 `renderHtmlWithHeadings(false, true, true)`，未压缩时得到 `<h2>Alpha</h2>`，经过 PDF 注释压缩后得到 `<h2>| Alpha</h2>`。

**问题代码**　[pdfExportRenderer.ts:52–56](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/renderer/src/pdfExportRenderer.ts#L52-L56) 和 [pdfExportRenderer.ts:96–101](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/renderer/src/pdfExportRenderer.ts#L96-L101) 都调用 `compactPdfComments`。[pdfCommentCompaction.ts:39–45](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/shared/pdfCommentCompaction.ts#L39-L45) 对行首 `<!--` 统一执行 `pieces.push(markdown.slice(copyFrom, cursor), '<!-- -->')`，同时抹掉了两种选项卡标记。[contentTabs.ts:9–22](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/utils/marked/extensions/contentTabs.ts#L9-L22) 只有识别到完整分组才会把标题替换为 `heading!.label`。[exportHtml.ts:130–135](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/renderer/src/util/exportHtml.ts#L130-L135) 负责渲染该打印片段。

## 复核用例

以下用例断言上文记录的**异常现象**。10 项通过表示在该基线上复现了 10 个缺陷。将代码块临时保存为 `packages/desktop/test/unit/specs/paged-review.spec.ts`，在仓库根目录运行 `corepack pnpm -C packages/desktop exec vitest run test/unit/specs/paged-review.spec.ts`。测试数据写入系统临时目录，结束后自动清理。

```ts
import { expect, it } from 'vitest'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { getMarkdownOutline } from '@muyajs/core/state/markdownOutline'
import { parseMarkdownWithSourceOffsets as parse } from '@muyajs/core/state/markdownToState'
import { ReferenceDefinitionIndex } from '@muyajs/core/inline/referenceDefinitions'
import { MarkdownToHtml } from '@muyajs/core/state/markdownToHtml'
import { BufferedOutlineScanner } from '@shared/bufferedOutline'
import { compactPdfComments } from '@shared/pdfCommentCompaction'
import { DocumentSearchScanner } from '@shared/documentSearch'
import { buildSearchProjection } from '@shared/searchProjection'
import { LargeFileViewport } from '@/components/editorWithTabs/largeFileViewport'
import { selectMarkdownViewport } from '@/components/editorWithTabs/largeFileText'
import {
  BufferedMarkdownSyntax,
  probeLargeMarkdown,
  readLargeFilePages,
  prepareLargeFileEdit,
  writeLargeFile
} from 'main_renderer/filesystem/largeFile'

const fill = 'para 123456789\n\n'.repeat(14000)
const pad = 'x'.repeat(998) + '\n\n'
const options = { frontMatter: true, texMathDollars: true }

async function checkFile(input, check) {
  const dir = await mkdtemp(path.join(tmpdir(), 'am-review-'))
  try {
    const pathname = path.join(dir, 'test.md')
    await writeFile(pathname, input)
    const source = { pathname, ...(await probeLargeMarkdown(pathname)) }
    const pages = await readLargeFilePages(source, 0, 8)
    expect(pages.length).toBeGreaterThan(3)
    expect(pages.map((p) => p.text).join('') === input).toBe(true)
    await check(source, pages, new BufferedMarkdownSyntax(source))
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

it('01', async () => {
  await checkFile(fill, async (source, pages) => {
    const visible = pages.slice(0, 3)
    const text = visible.map((p) => p.text).join('')
    const { state, offsets } = parse(text, {})
    const range = selectMarkdownViewport(state, offsets, text.length, 100000, 1530, 25.6, 60, {
      mode: 'source'
    })
    const { startOffset: a, endOffset: b } = range
    expect([a, b]).toEqual([99760, 100848])
    const drafts = []
    const shown = []
    const viewport = new LargeFileViewport({
      editor: () => undefined,
      publish: () => {},
      update: (_, draft) => drafts.push(draft),
      updateSource: (value) => shown.push(value),
      error: (error) => {
        throw error
      }
    })
    Object.assign(viewport, {
      _file: { id: 'test', largeFileVersion: pages[0].version, lineEnding: 'lf' },
      _pages: visible.map((disk) => ({ disk, text: disk.text, normalized: disk.text })),
      _source: true,
      _sourceRevision: 7,
      _renderedRange: range
    })
    viewport.editSource(7, '')
    viewport.editSource(7, 'NEW')
    expect(shown).toEqual(['', 'NEW'])
    expect(drafts).toHaveLength(2)
    expect(drafts[1]).toBe(drafts[0])
    const dest = path.join(path.dirname(source.pathname), 'saved.md')
    await writeLargeFile(source, dest, drafts[1])
    const saved = await readFile(dest, 'utf8')
    expect(saved === fill.slice(0, a) + fill.slice(b)).toBe(true)
    expect(saved.includes('NEW')).toBe(false)
  })
})

it('02', async () => {
  const input = '[read][guide]\n\n' + fill + '# Title\n[guide]: /right\n\n[guide]: /wrong\n'
  await checkFile(input, async (_, pages, syntax) => {
    const full = new ReferenceDefinitionIndex().collect(parse(input, {}).state)
    expect(full.get('guide').href).toBe('/right')
    const ctx = await syntax.context(0, 1, ['guide'])
    expect(ctx.definitionsAfter).toEqual(['[guide]: /wrong'])
  })
})

it('03', async () => {
  await checkFile(fill + 'left\rright', async (source, pages) => {
    const opts = { query: 'left\nright', caseSensitive: true, wholeWord: false, regexp: false }
    const { text, spans } = await buildSearchProjection(pages.map((p) => p.text))
    const scanner = new DocumentSearchScanner(
      opts,
      { index: 0, start: 0, context: 0 },
      undefined,
      spans
    )
    expect(scanner.scan(text, true)).toMatchObject({
      count: 1,
      first: { start: 224000, end: 224010 }
    })
    const result = await prepareLargeFileEdit(
      source,
      '',
      { kind: 'replace', ...opts, replacement: 'NEW' },
      [],
      new AbortController().signal
    )
    expect(result).toEqual({ status: 'ready', changes: [], count: 0 })
  })
})

const inputs = {
  '04': '- item\n\n ~~~js\n# Invisible\n~~~\n\n' + pad.repeat(144) + '# Real\n' + pad.repeat(100),
  '05': '<!--\n' + pad.repeat(144) + '# Invisible\n-->\n\n# Real\n' + pad.repeat(100),
  '06': '$$\n' + 'x+y\n'.repeat(36000) + '# Invisible\n$$\n\n# Real\n' + pad.repeat(100),
  '07': '---\n# Invisible\n' + '#yaml comment\n'.repeat(5000) + '\n\n---\n\n# Real\n' + fill,
  '08': '<!--\n' + 'x'.repeat(70000) + '-->\n\n# Real\n' + fill,
  '09': 'a'.repeat(65525) + '\n\n| a | b |\n|---|---|\n| c | d |\n---\n\n# Real\n' + fill
}
const observed = {
  '04': ['Invisible'],
  '05': ['Real'],
  '06': ['Invisible', 'Real'],
  '07': ['Invisible', 'Real'],
  '08': [],
  '09': ['| a | b |', 'Real']
}
for (const [id, input] of Object.entries(inputs)) {
  it(id, async () => {
    await checkFile(input, async (source, pages, syntax) => {
      const headings = (state) => state.filter((n) => n.name === 'atx-heading').map((n) => n.text)
      expect(getMarkdownOutline(input, options).headings.map((h) => h.content)).toEqual(['Real'])
      const scan = new BufferedOutlineScanner(options).addPages(
        pages.map((p) => p.text),
        true
      )
      expect(scan.items.map((h) => h.content)).toEqual(observed[id])
      if (Number(id) > 6) return
      expect(headings(parse(input, options).state)).toEqual(['# Real'])
      const view = await new LargeFileViewport({})['_prepareWindow'](
        pages.slice(1, 4),
        new Map(),
        { options },
        { parse: async () => null },
        () => true,
        {
          styled: true,
          readPages: (a, b) => readLargeFilePages(source, a, b),
          readContext: (a, b, labels, mode) => syntax.context(a, b, labels, '', undefined, mode)
        }
      )
      const local = view.parsed.prepared.state
      if (id === '04') {
        expect(view.parsed.context.openingFence).toBe('~~~')
        expect(local[0].name).toBe('code-block')
        expect(headings(local)).toEqual([])
      } else {
        expect(headings(local)).toEqual(['# Invisible', '# Real'])
      }
    })
  })
}

it('10', async () => {
  const input = '<!-- tabs -->\n\n## | Alpha\n\nText\n\n<!-- /tabs -->\n\n' + 'x'.repeat(225000)
  const render = async (text) =>
    (await new MarkdownToHtml(text).renderHtmlWithHeadings(false, true, true)).html
  expect(await render(input)).toContain('<h2>Alpha</h2>')
  expect(await render(compactPdfComments(input))).toContain('<h2>| Alpha</h2>')
})
```
