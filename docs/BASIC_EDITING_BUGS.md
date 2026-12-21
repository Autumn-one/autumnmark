# 基础编辑缺陷审查

在提交 `8aa5b717` 的 Muya 所见即所得编辑器中确认了 13 个问题。优先关注前四项，分别涉及整表删除、选区外格式修改、输入错位和未选文字被覆盖。

## 验证方式

使用 [Muya E2E 测试页](../packages/muya/e2e/host/main.ts) 和 Playwright 驱动 Windows 上的 Chrome 159.0.8154.112。各用例独立加载初始内容，连续两轮得到相同结果。按键用例使用浏览器键盘事件，菜单及查找操作调用桌面端使用的 Muya 方法，粘贴通过 `clipboard.pasteHandler` 传入仅含 `text/plain` 的剪贴板事件。调用 `muya.flush()` 后核对 Markdown 和选区。未覆盖 Electron 菜单分发、源码模式或大文件分段编辑。

下文用 `\n` 表示换行，省略导出文件末尾固定的一个换行。选区从 0 开始，左闭右开。代码链接指向上述提交，路径相对于仓库根目录。

## 01　文首非空表格在首格开头按一次 Backspace 就被删除

将以下表格作为文档唯一内容。在 `A` 前放置光标，不选中单元格，按一次 Backspace。

```markdown
| A   | B   |
| --- | --- |
| 1   | 2   |
```

**实测** 整张表被替换为空段落，导出只剩一个换行。撤销可恢复表格。在表格前增加一个普通段落后，同样操作只会将光标移到上段末尾。

**预期** 无选区且表格非空时保留表格和四个单元格的内容。

**问题代码** [`packages/muya/src/block/content/tableCell/index.ts:194–218`](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/block/content/tableCell/index.ts#L194-L218) 的 `backspaceHandler` 在没有前一内容块时直接满足第一个条件，跳过了 [表格判空](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/block/gfm/table/index.ts#L96-L102)。随后第 217 行执行 `this.table.replaceWith(newParagraphBlock);`。

```text
if (
    !previousContentBlock
    || (previousContentBlock.blockName !== 'table.cell.content'
        && this.table.isEmpty())
) {
```

## 02　从下向上跨列表项加粗会改到文末

加载 `- abc\n- def\n- ghi\n\nafter`。从第二项 `e` 后向上拖至第一项 `a` 后，选中 `bc` 和 `de`，执行加粗 `muya.format('strong')`。

**实测** 得到 `- abc\n- de**f**\n- **ghi**\n\n**after**`。选中的文字未加粗，第二项余下的 `f`、第三项及列表外的段落却全部加粗。

**预期** 与正向选中同一范围的实测结果一致，即 `- a**bc**\n- **de**f\n- ghi\n\nafter`。

**问题代码** [`packages/muya/src/muya.ts:819–836`](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/muya.ts#L819-L836) 的 `_orderedSelectionRange` 只比较最外层块。两个列表项属于同一列表，比较结果相等，反向选择也被当成正向。[`packages/muya/src/muya.ts:783–798`](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/muya.ts#L783-L798) 的 `_formatAcrossBlocks` 从第二项开始执行 `leaf = leaf.nextContentInContext() ?? null;`，沿文档顺序向后遍历，无法再遇到作为终点的第一项。

```text
const anchorOut = anchorLeaf.outMostBlock;
const focusOut = focusLeaf.outMostBlock;
const forward = anchorOut && focusOut ? sp.offset(anchorOut) <= sp.offset(focusOut) : true;
```

## 03　取消列表后输入会改写前文的同名段落

加载 `same\n\n- one\n- same`。把光标放在第二个列表项的 `sa` 和 `me` 之间，再次执行无序列表命令 `muya.updateParagraph('ul-bullet')` 取消列表，输入 `X`。

**实测** 光标回到首段的偏移 2，结果为 `saXme\n\none\n\nsame`。

**预期** 结果应为 `same\n\none\n\nsaXme`。把原文首段改成 `other` 后对照操作，输入正确落在末段。

**问题代码** [`packages/muya/src/muya.ts:1918–1922`](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/muya.ts#L1918-L1922) 的 `_unwrapToParagraphs` 用 `this._findContentByText(cursorText)` 恢复光标。[`packages/muya/src/muya.ts:1814–1820`](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/muya.ts#L1814-L1820) 从文档开头查找，命中第一个同名块即返回，没有限定在本次移出列表的块内。

```text
let leaf: Nullable<Content> = this.editor.scrollPage?.firstContentInDescendant();
while (leaf) {
    if (leaf instanceof Format && leaf.text === text)
        return leaf;
    leaf = leaf.nextContentInContext();
```

## 04　段内 Shift+Enter 后继续输入会覆盖选区后面的文字

在普通段落 `abcdef` 中选中 `bc`，按 Shift+Enter，再输入 `X`。

**实测** 换行后正文为 `a\ndef`，选区却变成 `[2, 4)`，选中了 `de`。输入后只剩 `a\nXf`。

**预期** 换行后光标应折叠在偏移 2，输入后得到 `a\nXdef`。

**问题代码** [`packages/muya/src/block/content/paragraphContent/index.ts:598–603`](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/block/content/paragraphContent/index.ts#L598-L603) 将按键交给 [`packages/muya/src/block/base/format.ts:1788–1797`](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/block/base/format.ts#L1788-L1797) 的 `shiftEnterHandler`。替换已移除原选区，设置光标时仍分别沿用原来的起点和终点，保留了原选区长度。

```text
const { start, end } = this.getCursor()!;
this.text
    = `${oldText.substring(0, start.offset)}\n${oldText.substring(end.offset)}`;
this.setCursor(start.offset + 1, end.offset + 1, true);
```

## 05　跨段选择后按 Shift+Enter 只删除选区，未插入软换行

加载两个段落 `abc\n\ndef`，从第一段 `a` 后选到第二段 `e` 后，按 Shift+Enter。

**实测** 只剩 `af`，光标在偏移 1。对同一选区按普通 Enter 得到 `a\n\nf`。

**预期** Shift+Enter 应在保留的 `a` 和 `f` 之间插入一个软换行，得到 `a\nf`。

**问题代码** [`packages/muya/src/clipboard/index.ts:129–139`](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/clipboard/index.ts#L129-L139) 的跨块键盘处理先阻止浏览器默认行为并删除选区，随后 `!event.shiftKey` 排除了 Shift+Enter，直接返回。此路径到不了 [`packages/muya/src/block/content/paragraphContent/index.ts:598–603`](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/block/content/paragraphContent/index.ts#L598-L603) 的软换行分支。

```text
if (key === 'Enter') {
    event.preventDefault();
    this.cutHandler();
    const block = this.muya.editor.activeContentBlock;
    if (!event.shiftKey && block instanceof Format)
        block.enterHandler(event);
    return;
```

## 06　代码块内按 Enter 不替换已选文字

在围栏代码块 `js` 的正文 `abcdef` 中选中 `bc`，按 Enter。

**实测** 代码正文变成 `a\nbcdef`，选中的 `bc` 被保留。

**预期** 新行应替换选区，得到 `a\ndef`。

**问题代码** [`packages/muya/src/block/content/codeBlockContent/index.ts:359–377`](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/block/content/codeBlockContent/index.ts#L359-L377) 的 `enterHandler` 只读取 `const { start } = this.getCursor()!;`。拼接时左右两段都以 `start.offset` 为界，右段从选区起点开始复制。

```text
this.text
    = `${text.substring(0, start.offset)
    }\n${
        autoIndent ? `${indent + indentation}\n` : ''
    }${indent
    }${text.substring(start.offset)}`;
```

## 07　在代码行缩进之前按 Enter 会把原行缩进翻倍

在 `js` 围栏代码块内输入 `abc\n    def`，第二行有 4 个前导空格。把光标放在第二行最左侧、第一个空格之前，按 Enter。

**实测** 得到 `abc\n\n        def`，原来的 4 个空格变为 8 个。光标落在这 8 个空格中间，输入 `X` 会得到 `    X    def`。

**预期** 在行前插入空行后，原行仍为 4 个空格加 `def`。

**问题代码** [`packages/muya/src/block/content/codeBlockContent/index.ts:34–39`](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/block/content/codeBlockContent/index.ts#L34-L39) 的 `getIndentSpace` 匹配整行缩进，包含光标右侧的空格。[`packages/muya/src/block/content/codeBlockContent/index.ts:363–372`](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/block/content/codeBlockContent/index.ts#L363-L372) 先插入 `indent`，再拼接仍带全部缩进的 `text.substring(start.offset)`。本例没有选区。

```text
function getIndentSpace(text: string, offset: number) {
    const [lineStart, lineEnd] = lineBounds(text, offset);
    const match = /^(\s*)\S/.exec(text.slice(lineStart, lineEnd));

    return match ? match[1] : '';
}
```

## 08　清除链接格式后，链接后面的选中文字退出选区

选中整个段落 `a [bc](url) def`，执行清除格式 `muya.format('clear')`，再输入 `X`。

**实测** 清除后正文为 `a bc def`，选区只有 `[0, 4)`，即 `a bc`。输入后剩下 `X def`。

**预期** 保留全部可见文字的选区 `[0, 8)`，输入后只剩 `X`。对 `a **bc** def` 做同样操作，选区能覆盖完整正文。

**问题代码** [`packages/muya/src/block/base/format.ts:126–132`](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/block/base/format.ts#L126-L132) 的 `linkOffset` 对链接之后的端点仍返回 `anchorLen - dis`。此处链接从 2 开始，原选区终点为 15，返回值为 `2 - (15 - 2) = -11`，实际只去掉了 7 个标记字符。[`packages/muya/src/block/base/format.ts:182–184`](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/block/base/format.ts#L182-L184) 调用该函数，[`packages/muya/src/block/base/format.ts:1926–1933`](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/block/base/format.ts#L1926-L1933) 将错误偏移加到选区终点。

```text
function linkOffset(dis: number, anchorLen: number) {
    if (dis < 1)
        return 0;
    if (dis <= 1 + anchorLen)
        return -1;
    return anchorLen - dis;
}
```

## 09　输入带属性的 HTML 开始标签后按 Enter 会丢失属性

在空段落逐字键入 `<div id="demo">`，在右尖括号后按 Enter。不要直接加载为现成的 HTML 块。

**实测** 自动生成 `<div>\n\n</div>`，原本的 `id="demo"` 消失。输入 `<section class="wrap">` 也丢失了 `class` 属性。

**预期** 保留用户键入的开始标签，生成 `<div id="demo">\n\n</div>`。

**问题代码** [`packages/muya/src/block/content/paragraphContent/index.ts:57`](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/block/content/paragraphContent/index.ts#L57) 的 `HTML_BLOCK_REG` 允许标签带属性，[`packages/muya/src/block/content/paragraphContent/index.ts:98–101`](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/block/content/paragraphContent/index.ts#L98-L101) 只返回 `{ kind: 'html', tagName }`。[`packages/muya/src/block/content/paragraphContent/index.ts:368–380`](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/block/content/paragraphContent/index.ts#L368-L380) 的 `_enterConvert` 根据标签名重建开始标签，未使用原文。

```text
const { tagName } = match;
const state = {
    name: 'html-block',
    text: `<${tagName}>\n\n</${tagName}>`,
};
```

## 10　表头以单个反斜杠结尾时，按 Enter 写入字面量 undefined

在空段落键入 `|A|B|\`，最后一个字符是单个反斜杠。在行末按 Enter。

**实测** 编辑器创建三列表格，第三个表头是 `\undefined`，导出的 Markdown 中也有这段额外文本。

**预期** 末尾的反斜杠没有后续字符可供转义，原文中不存在的 `undefined` 不应写入文档。

**问题代码** [`packages/muya/src/block/content/paragraphContent/index.ts:61`](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/block/content/paragraphContent/index.ts#L61) 的表格匹配没有要求末尾必须是竖线。[`packages/muya/src/block/content/paragraphContent/index.ts:353`](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/block/content/paragraphContent/index.ts#L353) 调用的 [`packages/muya/src/block/content/paragraphContent/index.ts:193–210`](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/block/content/paragraphContent/index.ts#L193-L210) 在最后一轮先追加反斜杠，再读 `text[++i]`。此时 `i === text.length`，越界值被字符串拼接转成了 `undefined`。

```text
for (i = 0; i < len; i++) {
    const char = text[i];
    if (/^[^|]$/.test(char))
        rowHeader[rowHeader.length - 1] += char;

    if (/\\/.test(char))
        rowHeader[rowHeader.length - 1] += text[++i];
```

## 11　粘贴纯文本 HTML 会跳出代码块，选中文字未被替换

在 `js` 围栏代码块正文 `abcdef` 中选中 `bc`，使用普通粘贴，剪贴板仅含纯文本 `<p>ok</p>`。

**实测** 代码块内容仍为 `abcdef`，围栏下方新增独立的 HTML 块 `<p>ok</p>`。

**预期** 代码块正文应为 `a<p>ok</p>def`，不新增块。在同一个 `js` 代码块中改贴 `<div>ok</div>`，实测得到 `a<div>ok</div>def`。

**问题代码** [`packages/muya/src/utils/paste.ts:312–332`](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/utils/paste.ts#L312-L332) 根据 [`packages/muya/src/config/index.ts:212–226`](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/config/index.ts#L212-L226) 中的标签名单，把完整的 `<p>…</p>` 片段归为 `'code'`。[`packages/muya/src/clipboard/paste.ts:692–716`](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/clipboard/paste.ts#L692-L716) 仅在 `if (/html|text/.test(copyType))` 内判断 `anchorBlock.blockName === 'codeblock.content'`。本例绕过了字面量插入，转入 [`packages/muya/src/clipboard/paste.ts:639–655`](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/clipboard/paste.ts#L639-L655) 的 `applyHtmlBlockPaste`，直接在整个代码块后插入新块。

```text
const newBlock = ScrollPage.loadBlock(state.name).create(muya, state);
wrapperBlock?.parent?.insertAfter(newBlock, wrapperBlock);

removeEmptyOriginWrapper(originWrapperBlock);
```

## 12　向表格单元格中粘贴一个空格会直接删除选中文字

加载 `|abcdef|B|\n|---|---|\n|1|2|`，在首格内只选中文字 `bc`，粘贴一个半角空格。保持文本选区，不框选单元格。

**实测** 首格变为 `adef`，光标偏移为 1。粘贴两端带空格的 `X` 时得到 `aXdef`。

**预期** 选区位于单元格中间，替换后应分别得到 `a def` 和 `a X def`。

**问题代码** [`packages/muya/src/clipboard/paste.ts:704–707`](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/clipboard/paste.ts#L704-L707) 识别出全空格文本并交给 `applyLiteralPaste`。[`packages/muya/src/clipboard/paste.ts:594–601`](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/clipboard/paste.ts#L594-L601) 在拼接前对剪贴板片段调用 `trim()`，把要插入正文中间的空格也删掉了。

```text
if (anchorBlock.blockName === 'table.cell.content')
    markdown = markdown.trim().replace(/\n/g, '<br/>');

anchorBlock.text
    = content.substring(0, start.offset)
        + markdown
        + content.substring(end.offset);
```

## 13　正则表达式配合全词替换会修改单词内部的文字

在普通文档中输入 `cat catalog dog hotdog`。同时启用正则表达式和全词匹配，查找 `cat|dog`，全部替换为 `X`。

**实测** 命中 `[0, 3)`、`[4, 7)`、`[12, 15)`、`[19, 22)` 共四处，结果为 `X Xalog X hotX`。

**预期** 仅替换独立的 `cat` 和 `dog`，得到 `X catalog X hotdog`。

**问题代码** 桌面端 [`packages/desktop/src/renderer/src/components/search/index.vue:757–761`](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/desktop/src/renderer/src/components/search/index.vue#L757-L761) 同时传入两个选项。[`packages/muya/src/utils/search.ts:125–144`](https://github.com/Autumn-one/autumnmark/blob/8aa5b717fd52cc5dc204e0ff5ed8349a7b8a696a/packages/muya/src/utils/search.ts#L125-L144) 的 `createProjectedStringMatcher` 直接在表达式两端拼接词边界，生成 `\bcat|dog\b`。第一个分支只要求左边界，第二个只要求右边界，因此 `catalog` 的前缀和 `hotdog` 的后缀也被替换。

```text
if (isWholeWord)
    regStr = `\\b${regStr}\\b`;

const regexp = createSearchRegExp(regStr, flag, !!isRegexp);
```
