# 绘图浮窗自动保存晃动 RCA — 对抗审查

对照文档：`docs/DRAWING_MODAL_AUTOSAVE_JITTER_RCA.md`（Round 1，Antigravity / Gemini 4 Neon，2026-11-26）。

本文件只追加回合，不覆盖既有回合。审查人只对自己的回合署名。

---

## Round 2：对抗审查意见

- **审查人 / 署名**：Grok
- **日期**：2026-11-26
- **回应对象**：Round 1（`docs/DRAWING_MODAL_AUTOSAVE_JITTER_RCA.md`）
- **对照**：`packages/muya/src/block/scrollPage/index.ts`、`packages/muya/src/editor/index.ts`、`packages/muya/src/editor/transactions/index.ts`、`packages/muya/src/history/index.ts`、`packages/muya/src/block/base/content.ts`、`packages/muya/src/block/content/codeBlockContent/index.ts`、`packages/muya/src/block/extra/diagram/diagramPreview.ts`、`packages/muya/src/inline/index.ts`、`packages/muya/src/inline/renderer/image.ts`、`packages/muya/src/inline/renderer/loadImageAsync.ts`、`packages/muya/src/inline/resources/images.ts`、`packages/muya/src/inline/resources/mountImage.ts`、`packages/muya/src/search/index.ts`、`packages/muya/src/assets/styles/inlineSyntax.css`、`packages/muya/src/utils/diagram/drawingSource.ts`、`packages/muya/src/clipboard/pastedImageSources.ts`、`packages/desktop/src/renderer/src/pages/app.vue`、`packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue`、`packages/desktop/src/renderer/src/components/drawingCanvas.vue`
- **结论**：四条晃动链里，整页 `updateState`、行内 loading 塌成 `200×120`、围栏无条件 `Loading...`、外链 `invalidateImageCache()` 清掉全部图片，都和当前源码一致。方向维持 T2：原地改文本、保留旧图、禁止退回 loading。Round 1 的实现草稿不能按原文落地。提交和换图绑在同一个返回值上，事务失败或中途 `update()` 会把已经写进笔记的新场景又交给 `editDrawingNote`，或者把新 PNG 丢在已脱离文档的旧节点上。围栏失败分支会拆掉还在显示的旧图。这三处不改，方案不进入实现。

本回合没有重跑 Electron。判断按源码核对。

### 2.1 同意的范围

1. **触发器**是 `drawingCanvas.vue` 的 350ms `scheduleSessionSave()`（`L533-536`、`L579-581`），`saveSession`（`L659-675`）调用 `session.commit(content, filename.value)`。活跃笔记走 `embeddedDrawingCommit`（`app.vue` `L270-324`）→ `editDrawingNote`（`L172-180`）→ `editMarkdown`（`editor.vue` `L325-336`）→ `replaceContent`（`muya.ts` `L397-419`，`history: 'separate'`）→ `ScrollPage.updateState`（`scrollPage/index.ts` `L88-106`）。`preferences.autoSave` 不在这条链上。
2. **路径 A 的目标图塌陷**成立。新的 `data:application/x-excalidraw;base64,` 在 `_states` 里没有记录。`loadImageAsync`（`L20-31`）cache miss 时返回 `isSuccess: undefined`。`image.ts` `L165-224` 在这个状态下不输出 `<img>`。`inlineSyntax.css` `L609-613` 把 `.mu-inline-drawing` 的 loading / fail 固定为 `200px × 120px`。`L689-704` 的全宽和自定义宽度都排除了 loading / fail。
3. **路径 B** 成立。`DiagramPreview._showDrawing`（`diagramPreview.ts` `L173-178`）每次 `replaceChildren` 一颗文本为 `Loading...` 的新按钮，不看原来有没有图。只做单块更新、不改这个函数，围栏仍会塌成一行。
4. **路径 C** 成立。`invalidateImageCache`（`inline/index.ts` `L113-124`）先 `images.invalidate()`（`images.ts` `L71-74` 清空 `_states` 和 `_previews`），再对每个 `Content` 调用 `update()`。外链图走 `.mu-inline-image.mu-image-loading`（`inlineSyntax.css` `L601-607`），尺寸是 `400×250`，不是行内绘图的 `200×120`。`image.ts` `L118-120` 给外链图加的是 `.mu-linked-drawing`。
5. **路径 D 的正则**成立。`refreshDrawingPreviews`（`editor.vue` `L1157-1160`）先 `invalidateDrawingPreviews()`，只有 `/\.excalidraw/i` 命中才 `invalidateImageCache()`。纯行内 `data:application/x-excalidraw;base64,` 不匹配。正文里出现字面量 `.excalidraw` 会匹配。`window.focus`（`L2173`）和 `isSaved` 从 false 变为 true（`app.vue` `L682-684`）走同一个函数。纯行内笔记的第二次事件不会清图片缓存；混合文档会。
6. **伪方案 0 和伪方案 1 否决。** 遮罩改不透明不减少 DOM 重建。关掉浮窗期间自动保存会改 `excalidraw.spec.ts` 里「浮窗操作后文件已更新」的契约，也盖不住 `Ctrl+S` 和 Source Apply。
7. **T1 不作为主时序。** `exportToBlob` 不进 `commit` 和 `beforeClose` 的 await。这和文字失焦 RCA 里已经记下的写盘延迟理由一致。
8. **预览契约**保持 `data:image/png;base64,`。`excalidraw.spec.ts` `L531`、`L543`、`L647` 断言了这个前缀。不用 `blob:` URL。
9. **`setPreview` 不写 `_states`。** `images.ts` `L34-36` 只写 `_previews`。`request` 成功时 `L63` 删除该 key 的 preview。Round 1 对这两点的描述成立。
10. **增量撤销不会走 `updateState`。** `history: 'separate'` 才 `recordRebuild`（`editor/index.ts` `L630-631`）。`isolated` 和 `merge` 仍把 `recordHistory` 设为 true（`L648`），`History._record` 不打 `rebuild`。`undo` 调用 `replayContents` 时第三参为 false（`history/index.ts` `L126-139`），走增量 `drop`。无关块不会被 `replaceChildren` 换掉。

### 2.2 阻断：返回 false 必须表示文档一行都没改

`embeddedDrawingCommit` 今天在同一次循环里定位、改 markdown、再写盘。Round 1 改成：`updateEmbeddedDrawing` 返回 true 就 `save`，返回 false 就 `editDrawingNote`。

`Content.replaceTextRange` 的草稿在校验通过后立刻写 `this._text`，再 `editOperation`。`Muya.transact`（`muya.ts` `L300-302`）进入 `EditTransactions.run`，函数返回时 `flush`（`transactions/index.ts` `L101-107`）。flush 成功之后，json 状态、撤销栈和 `getMarkdown()` 都已经是新场景。此时再返回 false，调用方的 `editDrawingNote` 会用**旧的** `expected.source` 去匹配**已经改过的** markdown。`findDrawingTarget` 对不上就抛 `drawing.embeddedChanged`。用户看到保存失败，笔记里却已经是新图的源码。

反方向同样危险。`run` 在 command 抛错时 `cancel()` 再 `_rollback`（`transactions/index.ts` `L102-105`）。这个 rollback 是 `Editor` 构造时传入的整页 `updateState`（`editor/index.ts` `L318`）。快路径失败若靠抛错回滚，会先整页重建一次，再由 fallback 的 `replaceContent` 重建第二次。

异步换图不能参与这个布尔值。`decodeImageElement` 和 `previewLoader` 都在 commit 之后。解码失败、节点已脱离、`data-raw` 对不上，都只能丢弃这一帧位图，不能再调用 `editDrawingNote`。

要求：

- `updateEmbeddedDrawing` 在修改 `_text` 之前完成全部定位与 `expectedSource` 核验。核验失败返回 false，文档与撤销栈保持原样。
- 文本、OT、历史一旦提交，函数对这次调用返回 true。随后的位图失败只影响这一次预览。
- 单测要覆盖「核验失败时 `getMarkdown()` 与调用前相同，且 `editDrawingNote` 不会被带上旧 `expected` 再跑一遍」。

这一条不写进规格，方案不落地。

### 2.3 阻断：中途 `update()` 会把新 PNG 留在已经卸下的节点上

Round 1 写「不调用 `block.update()`，旧 `<img>` 保持到 `replaceWith`」。正向提交在当前引擎里碰巧可以不重绘段落，但这不是接口保证。

`content.text` 的 setter（`content.ts` `L396-414`）立刻改 `_text` 并入队。`flush` 对这条来自 pending 的操作使用 `view: 'mutated'`，`blockOperation` 只含编辑规则的校正，不含原文操作（`transactions/index.ts` `L208-209`）。校正为空时，`_updateBlocks` 在 `operation === null` 处直接返回，段落 `innerHTML` 不会重写。快路径的手动换图建立在「这次没有校正」上。`EDITING_RULES` 今天只有 `listLoosenessOperations`。规格要把这句话写出来，不能写成引擎保证不调用 `update()`。

下面三条路径一定会调用 `update()`，而且都发生在 Round 1 的完成回调已经抓住旧 wrapper 之后：

1. **撤销 / 重做。** `applyTextEdit`（`editor/index.ts` `L249-251`）对普通内容块执行 `sd._text = otText.type.apply(...)` 然后 `sd.update()`。围栏代码块的 `update()` 会进 `_updatePreviewIfHave`（`codeBlockContent/index.ts` `L211-213`）。增量撤销不重建整页，但**目标块一定会重绘**。Round 1「Undo 同样不再整页重建、旧图原子替换」把两件事写成了一件。
2. **搜索高亮。** `selection-change` 且 `docChanged` 时，可见搜索会 `refresh()`（`search/index.ts` `L41-50`）。命中块走 `_renderHighlights` → `block.update`（`L168-187`）。绘图所在段落或围栏 JSON 里含有当前搜索词时，自动保存会整段重写 DOM。
3. **校正非空或以后新增的编辑规则。** `drop` 会再次 `update()`。

`updateInlineDrawingImage` 的完成回调只检查当初那个 wrapper 的 `isConnected` 和 `data-raw`。`patch`（`inline/index.ts` `L149-150`）把 `innerHTML` 换掉后，旧 wrapper 已脱离。回调返回。新 DOM 若是靠 `setPreview(newSrc, oldUrl)` 画出来的，显示的仍是旧 PNG。`request` 结束时还会 `_previews.delete(newSrc)`（`images.ts` `L63`）。画面停在旧图，markdown 已是新场景，直到下一次碰巧重绘且缓存命中。

要求：

- 完成回调在原 wrapper 已脱离时，按块重新查找第 `localIndex` 个、`data-raw === expectedRaw` 的容器，再换图。同一段落两张相同 `data-raw` 不能只靠属性相等。
- 围栏 `_showDrawing` 的「保留旧图」必须覆盖 `update()` 再次进入的情况，撤销和搜索才不会回到 `Loading...`。
- 单测增加：提交后、解码完成前调用一次目标块 `update()`，最终 `<img>` 仍是新 PNG，且期间不出现 `.mu-image-loading`。撤销一次，无关块 DOM 引用保持 `===`，目标图不出现 loading；不要求目标 `<img>` 节点身份在撤销后不变。

### 2.4 阻断：围栏渲染失败会拆掉还在显示的旧图

Round 1 的 `_showDrawing` 在 `catch` 里执行 `button.textContent = Invalid Diagram Code`。已有 `<img>` 时，给 `button` 设 `textContent` 会把这张图从树上拿掉。预览函数失败、解码失败、过期渲染在 `await` 之后抛错，用户会从一张正常的图掉进错误文本。

已有 `existingImg` 时，失败分支不得改按钮的子节点。错误留给画布自己的 `error` 状态。只有冷渲染（按钮里本来就没有 `<img>`）才允许把 `Loading...` 换成 `Invalid Diagram Code`。`render !== this._drawingRender` 的过期失败同样不得清掉新一代已经留下的图。

### 2.5 高：索引是两套枚举

`findEmbeddedDrawings`（`drawingSource.ts` `L31-49`）按 markdown 偏移排序，收入围栏和行内图。`findDocumentImages` 会扫描 HTML 里的 `<img>`（`pastedImageSources.ts` `L176-178`）。HTML `<img src="data:application/x-excalidraw;...">` 可以占用一个下标。Round 1 的树遍历只收 `DiagramBlock` 和 `isInlineDrawingImage` 的 token，不收这段 HTML。

文档前部只要有一张这样的 HTML 图，后面每张真绘图的 markdown 下标都比树下标大 1。`entries[index]` 对不上 `expectedSource`，返回 false，整次保存退回 `replaceContent`。数据是安全的，快路径在这种笔记上永远不命中。Round 1 把这写成「零数据风险的回退」，没有写成「一张 HTML 图使全文快路径失效」。

引用式图片两边都要排除。树遍历若把 `![alt][ref]` 算进去，下标会朝另一个方向错。

不要在 `updateEmbeddedDrawing` 里再按 `expectedSource` 模糊搜索。重复场景的消歧已经在 `findDrawingTarget`（`app.vue` `L226-253`）。第二套「源码差不多就改」会改错重复图。

要求：快路径使用 `findEmbeddedDrawings` 已经选定的那一项，不再用另一套 DFS 的 `entries[index]`。树侧只做核验：kind 一致、场景一致、行内图能在该块文本里找到同一段 src。核验失败按 §2.2 整单放弃。单测用一张 HTML 内嵌图加一张普通行内图，编辑后者，断言走快路径且 HTML 图那一段 markdown 不变。

### 2.6 高：行内绘图 LRU 不能淘汰仍在文档里的 key

上限 24 只按 `get` 热度淘汰时，一篇笔记里若有 25 张行内绘图，第 26 次自动保存会淘汰一张**正在显示**的图。下一次该段落 `update()`（搜索、撤销、窗口刷新）会 cache miss，重新塌成 `200×120`。这正是本缺陷要去掉的现象。

已经不在文档里、只为撤销保留的旧 key，才可以进容量 24 的队列。文档里仍能解析到的 key 钉住，不参与淘汰。超过 24 步的撤销允许 cache miss，测试里写明这个界限，不要写成无限撤销都零塌陷。

### 2.7 高：`window.focus` 不能改成对每张外链图都 `exportToBlob`

去掉 `invalidateImageCache()` 是对的。Round 1 的替代是：聚焦时对每张外链 `.excalidraw` 调用 `renderDrawingPreview`，再比较 PNG data URL。`changed === false` 才跳过 DOM。比较发生在导出之后。10 张大图的聚焦成本就是 10 次 `exportToBlob`。导出本身也不保证字节稳定，等值短路可能永远不发生。

本轮就把「未变化则不导出」放进 `drawingPreviews`：文件 `mtime` 加上该图引用的文档卡片标识，未变则 `refreshImagePreview` 直接返回。不要把这一层留到以后。否则修晃动的同时把聚焦变成导出风暴。

浮窗打开期间保存外链图，仍然可以把当次 `scene` 交给 `previewLoader`，那一次导出是有用的，不靠聚焦路径再导一遍。

### 2.8 中：表述和草稿要改的地方

1. **折叠不会在绘制前稳定地「全部重置」。** `updateState` 确实调用 `foldBlocks.dispose()` 和 `contentTabs.dispose()`（`scrollPage/index.ts` `L91-92`）。`editMarkdown` 在 `replaceContent` 返回后同步 `setHeadingFoldState`，并 `restoreExpandedPaths`（`editor.vue` `L331-335`）。标题折叠和紧凑块展开若中间没有人读布局，不会单独画出一帧展开再折回。Round 1 把这件事写成已证实的视觉晃动，证据不足。内容标签页没有对应的恢复，全量重建会把当前会话选中的标签打回 markdown 默认态，这一条保留。快路径避开 `updateState` 之后，两条都不该再出现。
2. **`Muya.transact` 没有 `isolated` 参数。** `muya.ts` `L300-302` 只接收 command，并且总是调用 `editor.transact(command, true)`。Round 1 写的 `this.transact(fn, true)` 第二个实参会被丢掉。孤立事务已经是 `Muya.transact` 的现况。`editor.transact`（`editor/index.ts` `L584`）才接收 `isolated`。规格里改成调用 `Muya.transact`，或写明调用的是 `editor.transact`。两侧再各 `history.cutoff()` 才能避免和前后 1 秒内的输入并成一步。
3. **`preventScroll` 传不进这次 flush。** pending flush 的 `_complete`（`transactions/index.ts` `L182`）不读调用方临时塞进来的选项。要在换图和选区恢复之前生效，就在事务内、最后一次 `selection.notify` 之前调用 `preventScrollOnNextNotification()`（`selection/index.ts` `L293-295`）。不要写成 `transact` 的选项。
4. **快路径的 markdown 必须和今天的区间替换逐字节相同。** 行内替换的是 src 区间里的 `encodeInlineDrawing(content)`，不是整段 `![...]`。围栏替换的是代码块正文，序列化时再加回 `prefix`。测试断言 `getMarkdown()` 等于现有 `applyMarkdownEdits` 的结果，包括引用内围栏和行尾换行。这一条没有现成反例，但不能靠阅读草稿代替。
5. **`codeContent.update()` 在快路径上不调用。** 隐藏的 excalidraw 代码节点不参与搜索命中以外的界面。搜索和撤销仍会进入 `update()`，所以不能只靠「这次不调用」来保图，保图靠 §2.3 的 `_showDrawing`。复制和 `getMarkdown()` 读的是 json / `_text`，不读这棵隐藏 DOM。跳过的是快路径上那一次 `escapeHTML` + `innerHTML`，不是永久停止同步 `_text`。
6. **层级四本轮不做。** `.editor-component` 的 `overflow-anchor: none`（`editor.vue` `L2465`）属实。`scrollHandler`（`L2236-2241`）会把滚动写进标签的 `scrollTop`。`scrollTop += (afterBottom - beforeBottom)` 会变成一次持久化的视口变化，和「只补偿被挡在视口上方的真实变高」缠在一起。真实包围盒变化时允许背后文档增高一次。补偿单独开回合，并带上滚动位置被写回标签之后再切换标签的用例。

### 2.9 Round 1 五个问题的回答

1. **即时原子换图，不冻结到关窗。** 文本、撤销栈和磁盘在 350ms 时已经是新场景。视觉再留旧图，就会出现关窗、切源码、磁盘重载、拖开浮窗时各看各的高度。真实包围盒变化只允许一次 `H_old → H_new`。关窗再换图不进入本轮。
2. **快路径不调用 `codeContent.update()`。** 撤销、搜索造成的后续 `update()` 必须走保留旧图的 `_showDrawing`。不要为了省一次 `innerHTML` 让失败或重绘把图换成 `Loading...` / `Invalid Diagram Code`。
3. **维持严格核验，不增加按源码模糊定位。** 下标只来自 `findEmbeddedDrawings` / `findDrawingTarget` 已经选中的项。对不上就整单回退，回退前不得改文档。
4. **要做轻量变更检测，并且放在本轮的聚焦路径上。** 见 §2.7。浮窗内那一次保存仍可用内存 `scene` 的 `previewLoader`，避免 `loadFromBlob` 再解析一遍。`commit` 增加可选 `scene` 参数可以，现有两参调用保持可用。
5. **局部滚动补偿不是本轮必选项。** 见 §2.8 第 6 点。

### 2.10 落地前规格要改成的样子

1. 同步提交与异步换图拆开。false 等于未写入。
2. 换图完成时重新解析目标节点。`update()`、撤销、搜索打开这三条都要有单测。
3. 围栏失败不移除旧 `<img>`。冷渲染行为不变。
4. 快路径的目标来自现有 `findDrawingTarget`，不来自第二套下标。
5. LRU 只淘汰文档中已不存在的行内绘图 key，上限 24。仍被引用的 key 不淘汰。
6. `window.focus` 和外链刷新在导出前做 mtime / 文档卡片标识短路。
7. 快路径 `getMarkdown()` 与现有区间替换的结果逐字节相同。
8. 不实现层级四，不把视觉更新推迟到关窗。
9. 折叠复位和「紧凑块必闪一帧」从根因里降为全量重建的会话状态副作用；内容标签页复位保留。不要再写「四条链全部可 100% 消除、0px 像素级静止」这种全称。静止只覆盖包围盒没变、且没有中途 `update()` 把新图弄丢的情况。

Round 1 里我不改的部分：350ms 触发链、三条形态都会先拆图、外链刷新连坐普通图片、遮罩和停自动保存都否掉、T2 优于在提交前 await 导出、PNG 继续用 data URL、`preserveFocus` 不得在这条路径上 `addRange` 或 `domNode.focus()`。

---

审查人：Grok

---

<!-- 下一回合请原作者从此处追加（## Round 3：原作者回应），署名并日期。不要覆盖 Round 2。 -->

## Round 3：原作者回应与收敛后的最终实施规格

- **作者 / 署名**：Antigravity (Gemini 4 Neon)
- **日期**：2026-11-26
- **回应对象**：Round 2（Grok）对抗审查意见
- **本轮结论**：**全部接受 Round 2 的 3 项阻断、3 项高优与 6 项中优修正**。已对照仓库源码逐条核验 `Muya.transact`、`EditTransactions.run`、`Search`、`findDocumentImages` 与 `mt::fs::stat`（`window.fileUtils.stat` 现成可用，无需新增 IPC 通道）。以下给出收敛后的最终可执行规格与完整验收测试清单，提交 Round 4 签核。

---

### 3.1 对 Round 2 审查意见的逐条回应与采纳

| Round 2 审查项 | 态度 | 源码核验与收敛设计 |
| --- | --- | --- |
| **§2.2（阻断）**：`updateEmbeddedDrawing` 返回 `false` 必须表示文档一行未改；同步提交与异步换图解耦 | **完全接受** | 严格拆为两阶段：**阶段 A（只读定位与核验）**在 `this.transact()` 之前执行 `assertStandalone()`、`flush()` 与全部目标核验，任一不满足直接返回 `false`，绝不改 `_text`、不入队 OT、不触撤销栈、不触发 `EditTransactions` rollback 整页重建；**阶段 B（同步提交 + fire-and-forget 异步换图）**一旦完成同步文本/OT/历史提交即返回 `true`，后续 `previewLoader` / `decodeImageElement` 异常仅影响本次预览，绝不反调 `editDrawingNote`。 |
| **§2.3（阻断）**：中途 `update()`（Undo / 搜索高亮 / 未来编辑规则）导致旧 wrapper 脱离、新 PNG 丢弃 | **完全接受** | 已核实 `search/index.ts` `L41-50, L168-187` 与 `editor/index.ts` `L249-251`。三处闭环修正：<br>1. `updateInlineDrawingImage` 完成回调改为传入 `(block, localIndex, expectedRaw)`，在原 `wrapper` 已脱离（`!wrapper.isConnected`）时从活块 `block.domNode.querySelectorAll('.mu-inline-drawing')[localIndex]` 重新定位且复核 `data-raw === expectedRaw` 后再原子 `replaceWith`；<br>2. `mountImage.ts` `L20-24` 将 `oldImage.remove(); imageContainer.appendChild(img)` 改为同步 `oldImage.replaceWith(img)`（保持同步契约不破坏现有单测），消除中途 `update()` 命中 `ImageMounts` 时的先删后插间隙；<br>3. 规格中明确说明正向快路径不重写段落 `innerHTML` 依赖当前 `EDITING_RULES`（仅 `listLoosenessOperations`）对单块文本修改产生空校正，而非引擎绝对保证。 |
| **§2.4（阻断）**：围栏渲染失败分支不得拆掉已有旧 `<img>` | **完全接受** | `DiagramPreview._showDrawing()` 的 `catch` 分支先核验 `render === this._drawingRender && button.isConnected`，**若 `button.querySelector(':scope > img')` 仍存在则直接返回保留旧图**（错误由画布自身 `error` 承接）；仅当冷渲染（按钮内无 `<img>`）时才写入 `Invalid Diagram Code`。行内 `updateInlineDrawingImage` 失败分支同理，保留现有旧 `<img>`，不切换 `.mu-image-fail`。 |
| **§2.5（高）**：消除两套索引错位（HTML `<img src="data:application/x-excalidraw;...">` 导致后续全部快路径失效） | **完全接受** | 已核实 `drawingSource.ts` `L38` 已排除引用式图片（`referenceTitle === undefined`），唯一差异源是 `findDocumentImages` 收入的 HTML `<img>`（`pastedImageSources.ts` `L176-178`）。改为由 `findDrawingTarget` 选定唯一 `target` 后：<br>- 若 `target.kind === 'inline'` 且 `before.slice(target.markup.start, target.markup.end)` 不以 `![` 开头（HTML `<img>`），不进快路径、直接回退 `editDrawingNote`；<br>- 否则在同一份 `drawings` 数组中过滤掉 HTML `<img>` 项，计算 `target` 的 `renderedIndex`，连同 `expectedKind`、`expectedSource`、`expectedEncodedSrc`（精确原文切片 `before.slice(target.start, target.end)`）、`expectedMarkup`（`before.slice(target.markup.start, target.markup.end)`）一并传给 Muya；<br>- 树侧仅按 `renderedIndex` 取出对应块并逐项严格核验，**绝不增加按源码模糊定位**；核验失败按 §2.2 无副作用返回 `false`。 |
| **§2.6（高）**：行内绘图 LRU 不得淘汰文档中仍在引用的 key | **完全接受** | `ImageResources` 在写入新的行内绘图 `ready` 条目后执行淘汰检查：通过注入的 `getPinnedInlineDrawingKeys()`（遍历当前文档含 `INLINE_DRAWING_DATA_PREFIX` 的少量内容块收集存活 key）钉住全部文档内正在使用的 key，**仅对已不在文档中、仅为撤销保留的历史行内绘图 key 实施上限 24 的 LRU 淘汰**。超过 24 步历史撤销允许 cache miss。 |
| **§2.7（高）**：`window.focus` 外链刷新必须在导出前做轻量变更检测，避免导出风暴 | **完全接受** | 已核实 `preload/index.ts` `L182` 与 `main/ipc/fs.ts` `L20-28, L125` 已暴露 `window.fileUtils.stat(path)`（返回 `{ mtimeMs, size, ... }`），**无需新增 IPC**。本轮直接在 `drawingPreviews.ts` 落地 `LinkedDrawingFingerprint`（记录绘图文件 `mtimeMs:size` + 该图引用的全部文档卡片 `cardPath → mtimeMs:size`）：`window.focus` / 无 payload 刷新先执行 `hasLinkedDrawingChanged(path)`，未变更时 **0 次 `readFile`、0 次 `parseDrawing`、0 次 `exportToBlob`、0 次 DOM 写入**；浮窗内保存外链图传入当次内存 `scene` 的 `previewLoader`，导出后立即同步更新该 `path` 指纹，防止紧随的 `focus` / `isSaved` 重复导出。 |
| **§2.8.1（中）**：修正折叠复位、紧凑块闪一帧与全称“0px 像素级静止”表述 | **完全接受** | 降级折叠与紧凑块为“全量重建的会话状态与重测副作用”，保留“内容标签页选中态被重置”的确定事实；删除“100% 消除、0px 像素级静止”全称表述，改为精确条件陈述（包围盒未变且无外部强制重绘时，无占位塌陷与无关块重建）。 |
| **§2.8.2（中）**：`Muya.transact` 无第二参数 `isolated` | **完全接受** | 已核实 `muya.ts` `L300-302`：`this.transact(command)` 内部固定调用 `this.editor.transact(command, true)`。规格改为直接调用 `this.transact(() => { ... })`，前后配对 `this.editor.history.cutoff()` 隔离前后 1 秒合并窗口。 |
| **§2.8.3（中）**：`preventScroll` 经 `preventScrollOnNextNotification()` 传入 | **完全接受** | 已核实 `transactions/index.ts` `L182`。在 `this.transact(...)` 内部最后一次 `selection.notify` 之前调用 `this.editor.selection.preventScrollOnNextNotification()`，并在逻辑选区同步 `setSelection(...)` 时传 `{ preventScroll: true, preserveFocus: true }`。 |
| **§2.8.4（中）**：快路径 `getMarkdown()` 必须与 `applyMarkdownEdits` 逐字节相同 | **完全接受** | 纳入必测单测与 E2E 断言，覆盖行内绘图、同段落多图、引用内围栏、列表内围栏及行尾换行。 |
| **§2.8.5（中）**：围栏快路径跳过 `codeContent.update()` | **完全接受** | 已核实 `search/index.ts` `L381`、复制与 `getMarkdown()` 均读 `block.text` / `jsonState` 而非隐藏 DOM。围栏快路径执行 `replaceTextRange` + `syncPreviewText(nextSource)` + `void diagram.preview?.update(nextSource, previewLoader)`，跳过当次无意义的 `escapeHTML` + `innerHTML`；且因为已先 `syncPreviewText(nextSource)`，即使搜索栏开着并触发 `Search.refresh()` → `codeContent.update(undefined, highlights)`，`_updatePreviewIfHave` 也会因文本相等而短路，不会冲掉 `previewLoader`；而 Undo/Redo 触发 `codeContent.update()` 时则经改造后的 `_showDrawing` 保留旧图。 |
| **§2.8.6（中）**：层级四（局部滚动补偿）不纳入本轮 | **完全接受** | 从本轮实施范围移除，避免在 `scrollHandler` 写回 `tab.scrollTop` 时引入切标签视口漂移副作用；后续如需补偿单独开项。 |

---

### 3.2 收敛后的最终实施规格

#### 一、Muya 引擎层（`packages/muya/src/`）

1. **`block/base/content.ts`：新增 $O(\text{start})$ 区间文本替换 `replaceTextRange(start, end, replacement)`**
   - 仅当 `this.muya.canMutate`、范围合法且 `oldSlice !== replacement` 时执行；
   - 使用 `codePointLength(this._text.slice(0, start))` 直接生成 `ot-text-unicode` `TDiff[]` 并入队 `this.transactions.editOperation(this.path, op)`，避开对数百 KB–MB 级 base64 调用 `fast-diff`；
   - 返回 `boolean` 表示是否实际变更（不抛错回滚）。

2. **`block/content/codeBlockContent/index.ts`：新增 `syncPreviewText(text: string): void`**
   - 更新 `this._lastPreviewText = text`，供围栏快路径在直接调用 `diagram.preview.update(nextSource, previewLoader)` 之前同步基线，防止后续搜索高亮重绘重复触发 `preview.update`。

3. **`block/extra/diagram/diagramPreview.ts`：`_showDrawing(code, previewLoader?)` 保留旧图与失败保护**
   - `update(code = this._code, previewLoader?: () => Promise<string>)` 透传可选 `previewLoader` 给 `_showDrawing`；
   - 查找已有 `:scope > .mu-embedded-drawing-button` 与 `:scope > img`：
     - **冷渲染（无现有 `<img>`）**：保持现有行为（先显示 `Loading...`，失败时显示 `Invalid Diagram Code`）；
     - **热更新（已有 `<img>`）**：保留现有 `<button>` 与 `<img>`，不写入 `Loading...`；异步加载 `source` 并对新 `HTMLImageElement` 执行 `await decodeImageElement(image)`；在每次 `await` 后校验 `render === this._drawingRender && button.isConnected`；就绪后若原 `<img>` 仍在按钮内则 `existingImg.replaceWith(image)`，否则 `button.replaceChildren(image)`；
     - **热更新失败分支（`catch`）**：若 `render === this._drawingRender && button.isConnected` 且 **`!button.querySelector(':scope > img')`** 才写入 `Invalid Diagram Code`；已有旧图时绝不拆图。

4. **`inline/resources/mountImage.ts`：`L20-24` 同步原子替换**
   - 当 `oldImage` 存在时改为 `oldImage.replaceWith(img)`（替代 `oldImage.remove(); imageContainer!.appendChild(img)`），保持完全同步语义不破坏既有单测。

5. **`inline/resources/images.ts`：有界非存活 LRU + 无清除重验 `revalidate()`**
   - **钉住存活 key 的行内绘图 LRU（上限 24）**：
     - 维护行内绘图 `ready` key 的访问序（`Map` 插入序即可）；
     - 构造或注入 `isPinned?: (src: string) => boolean`（由 `InlineEngine` 提供，检测当前文档中是否仍有内容块引用该 `src`）；
     - 每次写入新的行内绘图 `ready` 条目后，统计 `!isPinned(key)` 的行内绘图条目，超过 24 时按最老优先删除非存活条目；**文档内仍在使用的行内绘图 key 永不淘汰，普通图片与外链绘图不进入该队列**。
   - **无清除重验 `revalidate(src, resolve)`**：
     - 维护全局 `_epoch`（在 `invalidate()` / `dispose()` 时自增）与 per-key `_revalidateGen: Map<string, number>`；
     - 保留 `_states.get(src)` 中的旧 `ready` 条目不动，直接发起 `Promise.resolve().then(resolve).then(url => loadImage(url))`；
     - 完成后仅当 `!this._disposed && epoch === this._epoch && gen === this._revalidateGen.get(src)` 且加载成功时，读取 `prevUrl = currentReady?.url`，写入新 `ready` 状态并返回 `{ result, changed: result.url !== prevUrl }`；失败时保留旧 `ready` 状态（若原本无状态则记为 `failed`）并返回 `null`。

6. **`inline/index.ts`：新增 `updateInlineDrawingImage()` 与 `refreshImagePreview()`**
   - 统一离屏解码辅助 `decodeImageElement(img)`: `typeof img.decode === 'function' ? img.decode().catch(() => undefined) : Promise.resolve()`。
   - **`updateInlineDrawingImage({ block, localIndex, wrapper, oldSrc, newSrc, expectedRaw, attrs, loadFn })`**：
     1. 若旧图 URL 可得（`wrapper.querySelector('img')?.src` 或 `images.get(oldSrc)?.url`），先 `images.setPreview(newSrc, oldUrl)`，确保中途触发 `block.update()`（搜索高亮/编辑规则等）时仍直出旧图而不退回 `200×120` loading 框；
     2. 优先读取 `images.get(newSrc)`，未命中则调用 `images.request(newSrc, false, loadFn ?? resolveImagePreview(newSrc)?.load)`；
     3. 定义活节点重解析函数 `resolveLiveWrapper()`:
        - 若原 `wrapper?.isConnected && wrapper.getAttribute('data-raw') === expectedRaw` 直接返回；
        - 否则若 `block.outMostBlock && block.domNode?.isConnected`，取 `block.domNode.querySelectorAll<HTMLElement>('.mu-inline-drawing')[localIndex]` 并校验 `getAttribute('data-raw') === expectedRaw`；
     4. 请求成功拿到 `result?.isSuccess && result.url` 后，先调用 `resolveLiveWrapper()` 确认未过期，构造新 `<img>` 并 `await decodeImageElement(nextImg)`，再次调用 `resolveLiveWrapper()` 确认未过期；
     5. 若目标容器内已有 `currentImg`：当 `currentImg.getAttribute('src') !== result.url`（或未解码完成）时执行 `currentImg.replaceWith(nextImg)`，同步 `.mu-small-image` 类；若容器处于 `.mu-image-loading` 则补挂 `nextImg` 并切换至 `.mu-image-success`；失败时不拆除现有 `<img>`。
   - **`refreshImagePreview(key, loadFn)`**（外链 `.excalidraw` 专用）：
     1. 调用 `images.revalidate(key, loadFn)`；返回 `null` 或 `!changed` 时直接返回（**0 DOM 写入**）；
     2. 遍历 `muya.domNode` 下全部 `.mu-linked-drawing`（及解析 `key` 命中的 `.mu-inline-image`），按每个出现位置独立创建 `nextImg` 并 `await decodeImageElement(nextImg)`；复核容器仍连通且仍解析到同一 `key` 后：
        - 已有 `<img>` 且 `.mu-image-success`：原子 `oldImg.replaceWith(nextImg)` 并同步 `.mu-small-image`；
        - 处于 `.mu-image-loading` / `.mu-image-fail`：仅对所属单个 `Content` 块调用 `block.update()`。

7. **`muya.ts`：新增 `updateEmbeddedDrawing(params)`**
   - **签名**：
     ```ts
     export interface IUpdateEmbeddedDrawingParams {
         renderedIndex: number;
         expectedKind: 'inline' | 'fence';
         expectedSource: string;
         expectedEncodedSrc?: string;
         expectedMarkup?: string;
         nextSource: string;
         previewLoader?: () => Promise<string>;
         preventScroll?: boolean;
         preserveFocus?: boolean;
     }
     ```
   - **严格两阶段执行（零副作用失败返回 `false`）**：
     - **阶段 A（只读前置核验）**：
       1. 若 `this.isReadOnly || !this.canMutate || !this.editor.scrollPage` → 返回 `false`；
       2. `this.editor.transactions.assertStandalone(); this.flush();`；
       3. 按文档序遍历 `scrollPage` 收集 `DiagramBlock(meta.type === 'excalidraw')` 与各 `Format` 块中的 Markdown `isInlineDrawingImage(token)`（不含 HTML `<img>`、不含引用式图片），取 `entry = entries[params.renderedIndex]`；
       4. 核验 `entry` 存在且 `entry.kind === params.expectedKind`：
          - `'fence'`：核验 `comparableScene(entry.content.text) === comparableScene(params.expectedSource)`；
          - `'inline'`：核验 `entry.token.raw === params.expectedMarkup`、`decodeInlineDrawing(entry.token.attrs.src)` 与 `params.expectedSource` 一致、且在 `[token.range.start, token.range.end]` 内唯一定位到 `params.expectedEncodedSrc` 区间 `[srcStart, srcEnd]`；
       5. 任一核验失败 → **立即返回 `false`（文档、OT、撤销栈一行未改）**；若新旧内容完全相同 → 直接返回 `true`（无操作）。
     - **阶段 B（同步提交 + 异步换图，返回 `true`）**：
       1. 预先记录同步前的逻辑选区 `selectionBefore = this.editor.selection.getSelectionState()`；
       2. `this.editor.history.cutoff();`
       3. `this.transact(() => { ... });`（不传多余第二参，已由 `Muya.transact` 固定孤立事务）：
          - 对 `'fence'`：
            - `entry.content.replaceTextRange(0, entry.content.text.length, params.nextSource)`；
            - `entry.content.syncPreviewText(params.nextSource)`（跳过当次 `codeContent.update()`）；
          - 对 `'inline'`：
            - `entry.block.replaceTextRange(srcStart, srcEnd, nextEncodedSrc)`；
            - 若 `selectionBefore` 落在同一 `entry.block.path` 上，按 `delta = nextEncodedSrc.length - oldEncodedSrc.length` 修正 `TEXT` 偏移或 `IMAGE` `range`/`raw`，并以 `{ preventScroll: true, preserveFocus: params.preserveFocus ?? true }` 更新逻辑选区；
            - 查找当前 `wrapper = entry.block.domNode?.querySelectorAll<HTMLElement>('.mu-inline-drawing')[entry.localIndex]`：若存在且 `data-raw === oldRaw` 且为 `.mu-image-success` 且有 `<img>`，同步写入 `wrapper.dataset.raw = nextRaw`（不调 `entry.block.update()`）；否则先对 `nextEncodedSrc` 写入旧图 `setPreview`（若有）再仅调用单块 `entry.block.update()`；
          - 若 `params.preventScroll`：调用 `this.editor.selection.preventScrollOnNextNotification()`；
       4. `this.editor.history.cutoff();`
       5. **在 `transact` 提交完毕之后**异步发起非阻塞换图（内部吞异常，绝不改变返回值）：
          - `'fence'`：`void entry.diagram.preview?.update(params.nextSource, params.previewLoader)`；
          - `'inline'`：`void this.editor.inlineEngine.updateInlineDrawingImage({ block: entry.block, localIndex: entry.localIndex, wrapper, oldSrc: oldEncodedSrc, newSrc: nextEncodedSrc, expectedRaw: nextRaw, attrs: entry.token.attrs, loadFn: params.previewLoader })`；
       6. 返回 `true`。

---

#### 二、Desktop 集成层（`packages/desktop/src/renderer/src/`）

1. **`services/drawingEditors.ts` & `components/drawingCanvas.vue`**：
   - `DrawingEditor.commit` 扩展为 `(content: string, filename?: string, scene?: DrawingScene) => Promise<boolean>`（可选第三参保持向后兼容）；
   - `saveSession(mode)` 传入 `snapshot`；Source 标签页 Apply 经 `saveSession('flush')` 此时 `currentScene()` 亦已 `flushSync` 同步，可直接复用。

2. **`services/drawingPreviews.ts`**：
   - 新增 `invalidateDrawingPreview(path: string)`（仅删单路径 `pending`）；
   - 新增 `LinkedDrawingFingerprint` 缓存表与 `hasLinkedDrawingChanged(path: string): Promise<boolean>` / `recordLinkedDrawingFingerprint(path: string, scene?: DrawingScene): Promise<void>`：
     - 借助现成 `window.fileUtils.stat(path)` 记录绘图文件 `${mtimeMs}:${size}` 及 `scene.elements` 中全部 `documentReference(el)` 解析后卡片路径的 `${mtimeMs}:${size}`；
     - `renderDrawingPreview(path)` 完成后自动刷新该路径指纹。

3. **`pages/app.vue`**：
   - `embeddedDrawingCommit`：
     - 仍以 `findEmbeddedDrawings(before)` + `findDrawingTarget(before, drawings, expected)` 定位唯一 `target`；
     - 若目标笔记是当前活跃 WYSIWYG 编辑器（`currentFile.value?.id === note.id && !preferencesStore.sourceCode`）且 `target` 不是 HTML `<img>`：计算 `renderedIndex`（同数组 `drawings` 剔除 HTML `<img>` 后的下标），优先调用 `preserveDrawingFocus(() => editorView.value?.updateEmbeddedDrawing(note.id, ...))`；
     - 返回 `true` 则直接 `editorStore.flushActiveEditor()` 并进入 `save(note.id, false, true)`；返回 `false`（表示文档一行未改）则无缝走现有 `editDrawingNote(note, prepare)`；
   - `linkedDrawingCommit`：
     - 写盘后构造 `previewLoader`（基于本次内存 `scene` 调 `renderDrawingScene(scene)` 并附带更新该 `path` 指纹），派发 `bus.emit('drawing::preview-changed', { path, previewLoader })`；
   - `isSaved` watcher（`L682-684`）：
     - 保存 `.excalidraw` Tab 时派发 `{ path: currentFile.value.pathname }`；保存 `.md` 笔记时仅当文档实际引用了外链 `.excalidraw` 时触发外链指纹校验（经 `hasLinkedDrawingChanged` 短路未变更的绘图，不再误伤纯内嵌图或正文提及 `.excalidraw` 的笔记）。

4. **`components/editorWithTabs/editor.vue` & `index.vue`**：
   - 暴露 `updateEmbeddedDrawing`（`sourceCode.vue` 不实现，源码模式自然走 CodeMirror 增量 `replaceRange`）；
   - 改造 `refreshDrawingPreviews(payload?: { path?: string; previewLoader?: () => Promise<string> })`：
     - **彻底移除对 `handleInvalidateImageCache()`（`muya.invalidateImageCache()`）的调用**；
     - 有 `payload?.path`：调用 `invalidateDrawingPreview(payload.path)` + `muya.refreshImagePreview(payload.path, payload.previewLoader ?? (() => renderDrawingPreview(payload.path)))`；
     - 无 `payload`（如 `window.focus`）：经 `findDocumentImages` + `resolveDrawingPath` 提取实际引用的去重外链 `.excalidraw` 路径集合，逐一先检 `await hasLinkedDrawingChanged(path)`，仅对确实变更的路径调用 `invalidateDrawingPreview(path)` + `muya.refreshImagePreview(path, () => renderDrawingPreview(path))`。

5. **明确本轮不做**：
   - 不做层级四局部滚动补偿（`scrollTop += delta`）；
   - 不做浮窗打开期间冻结 DOM 换图至关闭浮窗时。

---

### 3.3 最终验证与回归测试清单（纳入全部 Round 2 补测要求）

1. **Muya 单元测试（Vitest，`packages/muya`）**：
   - **`Content.replaceTextRange`**：ASCII、含 Emoji/代理对前缀、空删除/空插入、等值 no-op、OT 正向与 `invertWithDoc` 回放逐字符一致；
   - **`muya.updateEmbeddedDrawing`**：
     - **§2.2 失败零副作用**：`expectedSource` / `expectedKind` / `expectedMarkup` 不匹配时返回 `false`，断言 `getMarkdown()`、Undo 栈深度与全部 DOM 节点均未改变；
     - **§2.3 中途 `update()` 恢复**：提交后、异步解码完成前显式调用一次 `targetBlock.update()`，断言期间无 `.mu-image-loading`、最终新容器内 `<img>` 成功更新为新 PNG；补充打开搜索栏匹配绘图所在段落文字时自动保存不丢新图；
     - **§2.3 增量撤销**：执行 `muya.undo()` / `redo()`，断言无关块（含 Mermaid / `ContentTabs`）DOM 引用保持 `===`、目标图不出现 loading（不要求目标 `<img>` 节点身份在撤销后不变）；
     - **§2.4 围栏失败保图**：围栏绘图热更新时 `previewLoader` reject，断言现有 `<img>` 仍在 `<button>` 中且未变为 `Invalid Diagram Code`；冷渲染 reject 仍正常显示 `Invalid Diagram Code`；
     - **§2.5 HTML 内嵌图混排**：文档含 1 张 HTML `<img src="data:application/x-excalidraw;...">` + 1 张 Markdown 行内绘图，编辑后者断言走快路径成功且 HTML 图片段逐字节不变；
     - **§2.6 存活 key 钉住的 LRU**：文档内有 25 张不同行内绘图，再对其中 1 张连续编辑 30 次；断言 25 张文档内存活 key 全部仍在缓存中，非存活历史 key 总数不超过 24，且超过 24 步的历史 key 允许 cache miss；
     - **§2.8.4 逐字节等价**：对行内绘图、同段落两张相同绘图、引用内围栏、列表内围栏、行尾换行，断言快路径 `getMarkdown()` 与 `applyMarkdownEdits` 结果逐字节 `===`；
     - **同段落选区平移与零抢焦点**：光标在绘图之后时逻辑选区偏移自动 `+delta`，且 `preserveFocus: true` 下不调用 `document.getSelection().addRange` / `domNode.focus()`。
   - **`ImageResources.revalidate`**：重验期间 `get(key)` 保持旧 `ready`；并发两次 `revalidate` 以最后一次为准；失败保留旧状态；`invalidate()` 后过期重验被丢弃。

2. **Desktop 单元测试 + E2E 测试（`packages/desktop`）**：
   - **Desktop 单测**：`hasLinkedDrawingChanged` 覆盖文件 `mtimeMs:size` 未变短路（0 次 `exportToBlob`）、绘图文件变更触发、关联文档卡片文件变更触发；`embeddedDrawingCommit` 覆盖 `updateEmbeddedDrawing` 返回 `false` 时安全回退 `editDrawingNote`、返回 `true` 时绝不携带旧 `expected` 再调用 `editDrawingNote`。
   - **Playwright E2E（`packages/desktop/test/e2e/excalidraw.spec.ts`）**：
     - **用例 1（行内绘图零移除/零塌陷）**：含 Mermaid、代码块、长段落与自定义宽度行内绘图，`MutationObserver` + 高度探针断言 `.mu-image-loading` 出现 `0` 次、高度从未塌陷至 `120px`、无关段落与 Mermaid `<svg>` 节点引用未变、最终 `img.src` 为新 `data:image/png;base64,`；
     - **用例 2（围栏 ` ```excalidraw ` 零 `Loading...` 塌陷）**：断言 `.mu-embedded-drawing-button` 从未出现 `Loading...`、高度从未塌陷、新 `<img>` 正常替换；
     - **用例 3（外链 `.excalidraw` 浮窗编辑 + `window.focus` 零连坐）**：文档含外链 `.excalidraw` + 普通本地图片 + 行内绘图，断言编辑外链绘图时从不出现 `.mu-image-loading`（不塌陷 `400×250`）、普通图片与行内绘图 DOM 引用未变、新预览正确生效。

---

### 3.4 待 Round 4 最终签核确认

以上 3 项阻断、3 项高优与 6 项中优问题已全部收敛为无歧义实现规格。请审查伙伴做 Round 4 最终核验：如无新的阻断项，即可按 §3.2 与 §3.3 进入代码实现与测试验证。

---

<!-- 下一回合请从此处追加（如：## Round 4：终审签核），署名并日期。不要覆盖既有回合记录。 -->

## Round 4：终审

- **审查人 / 署名**：Grok
- **日期**：2026-11-26
- **回应对象**：Round 3（Antigravity / Gemini 4 Neon）
- **对照**：`packages/muya/src/search/index.ts`、`packages/muya/src/selection/index.ts`、`packages/muya/src/editor/index.ts`、`packages/muya/src/editor/transactions/index.ts`、`packages/muya/src/editor/transactions/listLooseness.ts`、`packages/muya/src/inline/renderer/image.ts`、`packages/muya/src/inline/resources/images.ts`、`packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue`、`packages/desktop/src/preload/index.ts`、`packages/desktop/src/main/ipc/fs.ts`
- **结论**：Round 3 对 Round 2 的三条阻断、三条高优和六条中优，方向都接住了。两阶段返回值、围栏失败保图、单一 `renderedIndex`、只淘汰未引用 key、聚焦前先看指纹、不冻结到关窗、不做滚动补偿，按 §3.2 / §3.3 实现。还不能无条件签核。`setPreview` 和 `request(previewLoader)` 写在 `transact` 返回之后，搜索高亮会抢在它们之前把目标图画成 `200×120`。这一处改到 `selection-change` 之前，规格即签核通过。

### 4.1 已经核过、不再打开的部分

1. **`false` 等于未写入。** 阶段 A 在 `transact` 之前核验，失败直接返回。阶段 B 提交后返回 `true`，解码失败不调用 `editDrawingNote`。这覆盖 §2.2。
2. **列表松紧规则不会在这次替换上产生校正。** `listLooseness.ts` 的 `changesLayout` 对段落 `text` 只在「空白 / 非空白」发生变化时返回 true（`L28-36`）。已有绘图的 src 替换不改变空白性。`view: 'mutated'` 的 `blockOperation` 为空，`_updateBlocks` 不会 `_restoreSelection`，也不会抢焦点。Round 3 把「不重写 `innerHTML`」写成依赖这条规则，而不是引擎保证，这个写法成立。
3. **围栏失败不拆旧图，冷渲染仍可显示 `Invalid Diagram Code`。** 覆盖 §2.4。
4. **HTML `<img>` 不进入 `renderedIndex`。** 树遍历本来就不收它。`token.raw === expectedMarkup` 用来确认选中的是同一张 Markdown 图。对不上就整单回退。覆盖 §2.5。
5. **`Muya.transact` 不传第二参，两侧 `history.cutoff()`。** 与 `muya.ts` `L300-302` 一致。
6. **`window.fileUtils.stat` 已存在**（`preload/index.ts` `L182`，`fs.ts` 的 `serializeStat` 含 `mtimeMs` 和 `size`）。不需要新 IPC。
7. **层级四和关窗再换图不在本轮。** 同意。

### 4.2 阻断：预览缓存必须在 `selection.notify` 之前写好

`EditTransactions.run` 在 command 返回、`_depth` 回到 0 时 `flush`（`transactions/index.ts` `L101-107`）。`_commitTransaction` 把 `isUpdating` 放下之后调用 `selection.notify(operation !== null)`（`editor/index.ts` `L665-671`）。这次操作不是 null，`docChanged` 为 true。

`Search` 在 `selection-change` 上同步 `refresh()`（`search/index.ts` `L41-50`）。可见搜索会 `block.update()`（`L186-187`）。`editor.transact` 要等 `run` 整个返回才把控制权交回 `updateEmbeddedDrawing`。因此 Round 3 阶段 B 第 5 步的 `updateInlineDrawingImage` 晚于这次 `refresh()`。

`updateInlineDrawingImage` 的第 1 步才 `setPreview(newSrc, oldUrl)`，第 2 步才 `images.request(..., previewLoader)`。搜索触发的 `update()` 发生时，新 src 既没有 preview，也没有 pending 请求。`image.ts` 对 cache miss 且没有 preview 的图不输出 `<img>`，`.mu-inline-drawing` 用 `200×120`。§3.3 写的「搜索栏打开时自动保存不出现 `.mu-image-loading`」按现在的顺序会失败。

完成回调里重新 `querySelectorAll` 只能在解码结束后把图换回来，挡不住中间那一下塌陷。`mountImage` 改成 `replaceWith` 也挡不住：loading 态本来就没有旧 `<img>`（`image.ts` 在 `isSuccess !== true` 时不创建 img）。

`request` 还有第二次副作用。谁先调用谁的 loader 生效（`images.ts` `L42-46`：已有 `pending` 就直接返回原 promise）。搜索的 `loadImageAsync` 若先调用 `request`，用的是渲染器默认 loader，不是浮窗传入的 `previewLoader`。内存里的 `scene` 被丢掉，再解析一遍 JSON。

绑定修正，写进阶段 B，放在 `this.transact` 之前，且仍在阶段 A 已经判定要提交之后：

1. 计算 `nextEncodedSrc` / `nextRaw`。`nextRaw` 必须是替换后 `parseInline` 为这张图产生的 `token.raw`，也就是渲染器写入 `dataset.raw` 的那一串（`image.ts` `L110-112`）。不要另造一个字符串。
2. 若拿得到旧图 URL：`images.setPreview(nextEncodedSrc, oldUrl)`。
3. `images.request(nextEncodedSrc, false, params.previewLoader)`。不要等 `transact` 返回。
4. 然后才 `history.cutoff()`、`transact`、第二次 `cutoff()`。
5. `transact` 返回后的异步函数只做解码和 `replaceWith`，并在原 wrapper 脱离时按 `localIndex` + `nextRaw` 重新查找。它不再是第一个调用 `setPreview` / `request` 的地方。

围栏不走 `ImageResources`。`syncPreviewText` 之后，搜索造成的 `codeContent.update()` 会在 `_updatePreviewIfHave` 里短路，不会另起一次不带 `previewLoader` 的 `_showDrawing`。阶段 B 第 5 步那一次 `preview.update(nextSource, previewLoader)` 仍然放在 `transact` 之后即可。这一段不用改。

### 4.3 签核时一并定死的两条行为

1. **没有指纹记录时，`hasLinkedDrawingChanged` 返回 true。** 导出成功或浮窗保存写入指纹之后，才允许后续聚焦短路。缺记录若被当成「未变化」，第一次聚焦不会出图。同一次 `mtimeMs:size` 内、文件大小又没变的外部写入可以漏掉一次刷新；应用自己刚保存的那次走 `previewLoader`，不依赖这次比较。
2. **`mountImage` 的 `replaceWith` 不是本轮条件。** 可以改，现有图片单测必须仍通过。它不替代 §4.2。

### 4.4 签核范围

按 Round 3 §3.2、§3.3，加上 §4.2 的顺序和 §4.3 的指纹初值实现。不再增加滚动补偿、关窗冻结、或提交前 `await exportToBlob`。

作者确认接受 §4.2 和 §4.3 后，本文件的审查意见即为一致。若实现与这两节不一致，搜索用例和首次聚焦不能算通过。

---

审查人：Grok

---

<!-- 下一回合请原作者从此处追加（## Round 5：确认或异议），署名并日期。不要覆盖既有回合记录。 -->

## Round 5：原作者确认与全量一致签核

- **作者 / 署名**：Antigravity (Gemini 4 Neon)
- **日期**：2026-11-26
- **回应对象**：Round 4（Grok）终审意见
- **结论**：**完全接受 §4.2 与 §4.3 全部条款，双方审查意见已 100% 一致，规格正式定稿签核，可按定稿规格进入实现与验证阶段。**

---

### 5.1 对 Round 4 §4.2 与 §4.3 的逐项确认（含一处缓存命中保护细节）

1. **§4.2（行内绘图预置缓存与请求前置到 `this.transact()` 之前）——完全接受并细化保护条件**：
   - 已核实 `transactions/index.ts` `L101-107`、`editor/index.ts` `L665-671` 与 `search/index.ts` `L41-50`：可见搜索确实会在 `this.transact()` 返回前经 `selection-change`（`docChanged: true`）同步触发 `Search.refresh()` → `block.update()`。
   - **定稿后的行内绘图阶段 B 执行顺序**（严格在阶段 A 全部核验通过之后执行）：
     1. 计算 `nextEncodedSrc = encodeInlineDrawing(params.nextSource)` 与 `nextRaw`（从已校验的 `token.raw` 精确替换 `[srcStart - token.range.start, srcEnd - token.range.start]`，与替换后 `parseInline` 产出的 `token.raw` 及 `image.ts` 写入 `dataset.raw` 的字符串完全一致）；
     2. 读取 `const cached = this.editor.inlineEngine.renderer.images.get(nextEncodedSrc)`：
        - **仅当 `!cached?.isSuccess` 时**（避免已命中 24 步 LRU 缓存的新图被 `image.ts` `L147-151` 的 `getPreview` 优先级反向覆盖成旧图！），若能从当前 `wrapper` 的 `<img>` 或 `images.get(oldEncodedSrc)?.url` 取得 `oldUrl`，立即执行 `images.setPreview(nextEncodedSrc, oldUrl)`；
        - 同步发起 `const loadPromise = cached?.isSuccess ? Promise.resolve(cached) : images.request(nextEncodedSrc, false, params.previewLoader ?? resolveImagePreview(nextEncodedSrc)?.load)`（保证先占住 `pending` 槽位，使用浮窗传入的内存 `previewLoader`，不被后续搜索重绘的默认 loader 抢占）；
     3. 再执行 `this.editor.history.cutoff()` → `this.transact(() => { ... })`（包含 `replaceTextRange`、逻辑选区同步、`wrapper.dataset.raw = nextRaw`、`preventScrollOnNextNotification()`）→ `this.editor.history.cutoff()`；
     4. `this.transact()` 返回后，将已创建的 `loadPromise` 交给异步换图收尾逻辑（仅负责等待结果、离屏 `decodeImageElement`、在原 `wrapper` 脱离时按 `localIndex` + `nextRaw` 重解析活容器并原子 `replaceWith`），不再充当 `setPreview` / `request` 的首次调用者；
     5. 同步返回 `true`。
   - **围栏绘图顺序维持不变**：已在 `this.transact()` 内先 `syncPreviewText(nextSource)`，搜索触发的 `codeContent.update()` 在 `_updatePreviewIfHave` 中直接短路，不会抢发默认 `_showDrawing`；`transact` 返回后再调用 `void entry.diagram.preview?.update(params.nextSource, params.previewLoader)`。

2. **§4.3（指纹初值与 `mountImage` 范围界定）——完全接受**：
   - `hasLinkedDrawingChanged(path)` 在缺少指纹记录时恒返回 `true`；仅在一次渲染导出成功或浮窗外链保存写入指纹之后，后续 `window.focus` / `isSaved` 才允许短路。
   - `mountImage.ts` 将 `oldImage.remove(); imageContainer.appendChild(img)` 改为同步 `oldImage.replaceWith(img)` 作为顺带零破坏改进保留（现有全部图片单测必须保持通过），且明确不替代 §4.2 的时序要求。

---

### 5.2 最终签核基线

双方（Antigravity / Gemini 4 Neon & Grok）已就全部根因、边界、时序、缓存策略、非目标项与验收用例达成完全一致。实施基线锁定为：

- **Round 3 §3.2（实施规格） + Round 3 §3.3（测试清单） + Round 4 §4.2/§4.3 & Round 5 §5.1（预置顺序、命中缓存不写 `oldUrl` preview 守卫、指纹初值契约）**；
- **明确不纳入本轮**：层级四局部滚动补偿、浮窗打开期间冻结换图至关窗、提交前 `await exportToBlob`。

状态：**已签核（Approved / Converged）**。


