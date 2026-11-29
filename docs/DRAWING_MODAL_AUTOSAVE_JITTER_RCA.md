# 绘图浮窗自动保存时背景文档晃动 — 根因分析与解决方案提案

> 本文档用于多轮对抗审查与方案收敛。各参与方请按回合在文末追加章节并明确署名，不覆盖既有回合记录。

---

## Round 1：根因分析与架构级修复方案提案

- **作者 / 署名**：Antigravity (Gemini 4 Neon)
- **日期**：2026-11-26
- **状态**：待对抗审查（Round 2）

---

### 1. 问题现象与前置上下文

在 Markdown 笔记中点击绘图打开**绘图浮窗**（`<el-dialog>` 承载 `drawingCanvas.vue`，`app.vue` `L48-66`），在画布中增删或修改元素后，约 `350ms` 触发自动保存并写回文档。此时透过半透明弹窗遮罩可以明显看到背后文档发生**剧烈晃动 / 上下跳动 / 闪白**。

> **与前序已修复缺陷的边界区分**：
> - 前序缺陷 `EMBEDDED_DRAWING_TEXT_FOCUS_LOSS_RCA.md` 解决了文字编辑中途触发保存导致 `<textarea class="excalidraw-wysiwyg">` 失焦销毁的问题；
> - 前序缺陷 `EMBEDDED_DRAWING_SCROLL_TOP_RCA.md`（提交 `314e1926`）通过 `ScrollPage.updateState()` 原子 `replaceChildren` 与 `Selection.getImageSelection()` 短路，解决了长文档 `scrollTop` 直接钳制滚回顶部的问题；
> - **本问题聚焦于“滚动条虽未滚回顶部，但每次修改保存背后文档仍肉眼可见地剧烈晃动”**：其本质正如现象所述——当前更新链路确实是通过**整页重建 / 移除旧 `<img>` → 退回固定尺寸占位或 `Loading...` → 异步重新渲染后再插回新 `<img>`** 实现的。

---

### 2. 完整根因解剖（覆盖全部 3 种绘图形态 + 1 个混合文档放大器）

绘图浮窗同时服务于 **3 种不同的绘图存储形态**。经逐行审计源码，这 3 种形态在自动保存时**全部存在“先移除图片/塌陷高度 → 异步重绘 → 再弹回”的破坏性更新路径**，同时还叠加了一项文档级真实几何变化因素：

#### 2.1 四条破坏性视觉晃动链（全部可 100% 消除）

| 路径 | 绘图形态 | 源码触发链 | “先移除再添加”导致晃动的具体机制 |
| --- | --- | --- | --- |
| **路径 A** | **行内内嵌绘图**（默认形态）<br>`![...](data:application/x-excalidraw;base64,...)` | `drawingCanvas.vue` `L533-536, L579-581, L659-698`<br>→ `embeddedDrawingCommit` (`app.vue` `L270-325`)<br>→ `editDrawingNote` (`app.vue` `L172-187`)<br>→ `editMarkdown` (`editor.vue` `L325-336`)<br>→ `muya.replaceContent` (`muya.ts` `L397-423`)<br>→ `ScrollPage.updateState` (`scrollPage/index.ts` `L88-106`) | **双重塌陷**：<br>1. **目标图先移除后重建**：新 base64 `src` 在 `ImageResources._states` 必然 cache miss（`loadImageAsync.ts` `L20`），`image.ts` `L167-169, L217-224` **不输出 `<img>` 元素**，仅输出 `<span class="mu-inline-image mu-inline-drawing mu-image-loading">`。<br>   查看 `inlineSyntax.css` `L609-613` 与 `L689-704`：loading 态不仅强制缩为 **`200px × 120px`**，且 `.mu-drawing-full-width:not(.mu-image-loading, .mu-image-fail)` 与 `.mu-drawing-sized:not(.mu-image-loading, .mu-image-fail)` **显式排除了 loading 态**！原本例如 `720px × 460px` 的绘图瞬间塌陷为 `200px × 120px`（后续内容上跳 ~`340px`）；等待异步 `parseDrawing(loadFromBlob)` + `exportToBlob` + `toDataUrl` + `loadImage` 完成（约 `30–150ms`，跨越 2–10 个渲染帧）后，`mountImage()`（`mountImage.ts` `L16-30`）再插入 `<img>` 弹回原高（后续内容下跳 ~`340px`）。<br>2. **全文档重建波及无关块**：`ScrollPage.updateState()` 销毁并新建整篇文档全部块实例与 DOM：<br>   - 文档中所有其他 Mermaid / PlantUML / Vega / Sequence / 围栏 Excalidraw 块同步写入 `Loading...`（`diagramPreview.ts` `L177, L214`）塌陷为单行，再异步重绘弹回；<br>   - `ContentTabs.dispose()` 与 `FoldBlocks.dispose()`（`scrollPage/index.ts` `L91-92`）清空运行期 `_groups` 状态，用户在当前会话中切换过的标签页或手动展开/收起的折叠块全部重置回 Markdown 默认态，造成整段文档高度突变；<br>   - `CompactBlocks`（`codeBlock/index.ts` `L51`、`compactBlocks.ts` `L60-70`）依赖 `ResizeObserver → rAF` 重测限高，紧凑代码块/图片出现 1 帧展开再折回；<br>   - `<video>`（`embeddedImages.ts` `L144-156`）重新挂载并重载元数据。 |
| **路径 B** | **传统围栏内嵌绘图**<br>```` ```excalidraw ... ``` ```` | 同上经 `embeddedDrawingCommit` → `muya.replaceContent` → `ScrollPage.updateState`，构造新 `DiagramBlock` → `DiagramPreview._showDrawing()`（`diagramPreview.ts` `L163-193`） | 除上述全文档重建问题外，`DiagramPreview._showDrawing()` `L173-178` **无条件同步执行**：<br>`button.textContent = 'Loading...'; target.replaceChildren(button);`<br>彻底移除旧 `<img>`，高度瞬间从数百像素塌陷为约 `18–24px` 的单行文本，等待 `await drawing.preview(code)` 完成后再 `button.replaceChildren(image)` 弹回！这意味着**即便去掉全文档重建、只做单块更新，直接调用现有 `DiagramPreview.update()` 也仍会剧烈塌陷晃动**。 |
| **路径 C** | **外链绘图**<br>`![...](./foo.excalidraw)` | `openLinkedDrawing` (`app.vue` `L431-458`) 打开同一浮窗 → `drawingCanvas.vue` 350ms 自动保存 → `linkedDrawingCommit` (`app.vue` `L330-348`) 写盘后派发 `bus.emit('drawing::preview-changed')` (`L345`) → `editor.vue` `L1157-1160` `refreshDrawingPreviews()` → `muya.invalidateImageCache()` (`inline/index.ts` `L113-124`) | `inlineEngine.invalidateImageCache()` 清空**整篇文档全部** `ImageResources._states` 与 `_previews`，随后 `scrollPage.breadthFirstTraverse` 对**文档内每一个 `Content` 块调用 `node.update()`**！<br>- 当前外链绘图（携带 `.mu-linked-drawing` 而非 `.mu-inline-drawing`，`image.ts` `L118-120`）命中 `inlineSyntax.css` `L601-607` 的 `.mu-inline-image.mu-image-loading`，瞬间移除 `<img>` 并变为 **`400px × 250px` 居中旋转占位框**（同样被 `:not(.mu-image-loading)` 剥离用户自定义宽度）；<br>- 文档内**所有无关普通图片、其他外链图、其他内嵌图**全部被连坐清缓存、一齐塌陷重载，整篇文档剧烈抖动！ |
| **路径 D** | **混合文档二次连坐放大器** | `app.vue` `L682-684` 监听 `currentFile.isSaved: false → true` 派发 `drawing::preview-changed` → `editor.vue` `L1159` 检查 `/\.excalidraw/i.test(currentFile.value?.markdown ?? '')` | 纯行内内嵌图（`data:application/x-excalidraw;base64,`）不匹配 `/\.excalidraw/i`；但只要笔记中同时存在外链 `.excalidraw` 引用——甚至**正文中仅仅提到 `.excalidraw` 字面量**——内嵌绘图每次保存使 `isSaved` 经历 `true → false → true` 时，就会在整页重建之后紧接着再触发一次全页 `invalidateImageCache()`，造成**二次全页抖动**。同样地，`window.addEventListener('focus', refreshDrawingPreviews)`（`editor.vue` `L2173`）在切回窗口时也会无差别全页清缓存。 |

#### 2.2 必须诚实区分的第五项因素：画布真实包围盒变化（$H_{\text{old}} \to H_{\text{new}}$）

Excalidraw 的 `exportToBlob`（`drawingScene.ts` `L217`）按所有未删除元素的**紧凑外接矩形（Tight Bounding Box）**裁剪导出 PNG：
- 若用户在已有图形内部修改颜色、移动元素、修改文字而不改变整体宽高比，导出 PNG 的渲染高度不变（$H_{\text{new}} = H_{\text{old}}$），消除 §2.1 后可做到 **0px 像素级静止**。
- 若用户从空白画布（`200×120`）画出第一个较高图形，或在现有图形下方新增元素导致宽高比真实变化，则在固定宽或自然尺寸下，该图最终渲染高度必然发生 $H_{\text{old}} \to H_{\text{new}}$ 的真实变化。
  - **现状**：$H_{\text{old}} \to 120\text{px（或 } 18\text{px）} \to H_{\text{new}}$（先剧烈塌陷消失、显示占位框/Loading，再反向剧烈弹回，且伴随全文档其他块一起闪跳）；
  - **修复目标**：消除所有塌陷、消失与无关块重建，仅发生**单次、原子化**的 $H_{\text{old}} \to H_{\text{new}}$ 位图切换（且当绘图上边缘位于视口上方时提供可选的局部滚动锚定补偿，防止视口内正文漂移）；同时在 §6 中将“浮窗打开期间是否进一步延后 DOM 位图切换至关闭浮窗时”列为独立权衡议题交由 Round 2 审查。

---

### 3. 备选架构对比与核心策略选择

在确定方案前，先显式排除两类治标或破坏契约的伪方案，并对比两种可行时序策略：

| 方案 | 评价 | 结论 |
| --- | --- | --- |
| **伪方案 0：把 `<el-dialog>` 遮罩改为 100% 不透明** | 掩耳盗铃：底层整页 DOM 撕裂、Mermaid/Prism CPU 浪费、`ContentTabs`/`FoldBlocks` 状态重置、滚动条跳动、关窗瞬间仍可能看到 Loading 全部仍在，且破坏浮窗半透明上下文设计。 | **否决** |
| **伪方案 1：关闭浮窗期间的自动保存，仅在关窗时写盘** | 破坏崩溃安全性，且违背现有产品与 E2E 契约（`excalidraw.spec.ts` `L343, L567, L667, L948, L1006, L1188, L1253` 均断言浮窗内操作后磁盘文件实时更新）；且用户按 `Ctrl+S` 或在 Source 标签页点 Apply 时浮窗同样打开，仍会晃动。 | **否决** |
| **时序方案 T1：先 `await exportToBlob + decode`，再更新文档与写盘** | 虽能避免 loading 态，但会把 `exportToBlob`（20–100ms）放进每次提交与 `beforeClose` 写盘的关键路径，拖长 `busy` 状态与关窗刷盘延迟（这也是此前 `EMBEDDED_DRAWING_TEXT_FOCUS_LOSS_RCA.md` Round 2 §3.4 反对在 commit 前 await 预热的核心理由），且无法覆盖 Undo/Redo 回放路径。 | **不作为主时序** |
| **推荐方案 T2（Stale-While-Revalidate + 单块原地更新 + 离屏预解码原子替换）** | 1. **立即原地更新单块文本与 OT/History 并写盘（0ms 额外写盘延迟）**；<br>2. **更新期间严格保留旧 `<img>` 原地不动**（绝不移除 `<img>`，绝不退回 `.mu-image-loading` 或 `Loading...`）；<br>3. **异步离屏渲染新 PNG 并用新 `HTMLImageElement` 完成 `img.decode()`** 后，校验版本/连通性，执行单步同步 **`oldImg.replaceWith(decodedImg)`** 原子换图！<br>4. 全路径统一覆盖行内内嵌图、围栏内嵌图、外链绘图、Source Tab Apply、`Ctrl+S` 与 Undo/Redo！ | **推荐采用** |

> **关键浏览器渲染细节（为什么必须预解码新 `<img>` 再 `replaceWith`，而非仅靠 `setImagePreview` + `innerHTML`）**：
> 1. 现有 `ImageResources.setPreview(src, url)` 不写入 `_states`，因此 `loadImageAsync()` 仍会 cache miss 并**重复发起一次 `exportToBlob` 请求**，完成后再由 `mountImage()` 删旧插新；
> 2. 即使写入 `_states` 命中缓存，通过 `domNode.innerHTML = html` 创建全新 `<img src="data:image/png;base64,...">` 时，Chromium 对 `data:` URI 的解码并不保证在 HTML 解析同帧同步完成，可能出现 **1 帧 `0×0` 塌陷闪动**（且 `inlineSyntax.css` `L546-548` 对 `.mu-inline-image .mu-image-container img` 只有 `max-width: 100%` 而无 `height: auto`，也不能盲目给 `<img>` 硬塞 HTML `width`/`height` 属性以免在窄容器下拉伸变形）；
> 3. **且不能改用 `blob:` URL 替代 `data:image/png;base64,...`**：`excalidraw.spec.ts` `L531, L543, L647` 明确断言 `await expect(preview).toHaveAttribute('src', /^data:image\/png;base64,/)`！
> 4. 而采用 **`const nextImg = document.createElement('img'); nextImg.src = pngDataUrl; await decodeImage(nextImg); oldImg.replaceWith(nextImg);`** 时：**挂载进活 DOM 的就是已经完成位图解码的同一个 `HTMLImageElement` 实例**（`nextImg.complete === true && nextImg.naturalWidth > 0`），既 100% 保留 `data:image/png;base64,...` 属性契约，又彻底杜绝 1 帧 `0×0` 塌陷与闪白！

---

### 4. 具体实施方案（4 层正交设计）

#### 层级一（Muya 引擎）：单块原地更新 `muya.updateEmbeddedDrawing()`，彻底绕开全文档 `replaceContent`

1. **新增 $O(\text{start})$ 区间文本替换原语 `Content.replaceTextRange(start, end, replacement)`**
   - **目标文件**：`packages/muya/src/block/base/content.ts`
   - **背景与风险规避**：现有 `block.text = nextText`（`content.ts` `L396-414`）会调用 `fast-diff` 对新旧文本做全文 diff。含文档卡片的 Excalidraw base64 往往达数百 KB 至数 MB，对其做 `fast-diff` 存在严重主线程卡顿风险。
   - **设计**：
     - 校验 `this.muya.canMutate`、范围合法性及 `oldText.slice(start, end) !== replacement`。
     - 捕获选区 `this.transactions.captureSelection()`，更新 `this._text`。
     - 直接按 `ot-text-unicode` 的码点偏移语义构造操作（与 `diffToTextOp` `packages/muya/src/utils/index.ts` `L356-385` 完全一致，使用 `codePointLength(oldText.slice(0, start))` 处理代理对/Emoji）：
       ```ts
       replaceTextRange(start: number, end: number, replacement: string): boolean {
           if (!this.muya.canMutate || start < 0 || end < start || end > this._text.length)
               return false;
           const deleted = this._text.slice(start, end);
           if (deleted === replacement)
               return false;
           this.transactions.captureSelection();
           const prefixLength = codePointLength(this._text.slice(0, start));
           this._text = this._text.slice(0, start) + replacement + this._text.slice(end);
           const op: TDiff[] = [];
           if (prefixLength > 0)
               op.push(prefixLength);
           if (deleted.length > 0)
               op.push({ d: deleted });
           if (replacement.length > 0)
               op.push(replacement);
           this.transactions.editOperation(this.path, op);
           return true;
       }
       ```
     - **收益**：即便是 2MB 的 base64 绘图，生成 OT 操作仅需 $< 0.1\text{ms}$。

2. **新增 `muya.updateEmbeddedDrawing(params)` 精准定位并原地更新目标块**
   - **目标文件**：`packages/muya/src/muya.ts`（及辅助定位模块）
   - **接口签名**：
     ```ts
     export interface IUpdateEmbeddedDrawingParams {
         index: number;
         expectedKind: 'inline' | 'fence';
         expectedSource: string;
         nextSource: string;
         previewLoader?: () => Promise<string>;
         preventScroll?: boolean;
         preserveFocus?: boolean;
     }
     ```
   - **文档序精准遍历与双重核验（绝不误改错误绘图）**：
     - 前置检查：`!this.isReadOnly && this.canMutate && this.editor.scrollPage`，先 `this.editor.transactions.assertStandalone(); this.flush();`。
     - 沿 `scrollPage` 做文档序深度优先遍历，收集全部活树内嵌绘图条目：
       - 若节点为 `DiagramBlock` 且 `meta.type === 'excalidraw'`：记为 `{ kind: 'fence', diagram, content: diagram.firstContentInDescendant() }`；
       - 若节点为 `Format`（`paragraph.content`、`atxheading.content`、`setextheading.content`、`table.cell.content`）且 `text.includes(INLINE_DRAWING_DATA_PREFIX)`：通过 `parseInline(block.text)` + `tokenEvents` 收集全部 `isInlineDrawingImage(token)`，记录 `{ kind: 'inline', block, localIndex, token }`（覆盖嵌套在加粗/斜体/链接/引用/列表/表格内的行内绘图，以及同一段落内多张相同绘图的区分）。
     - 取 `entry = entries[params.index]`，严格校验：
       - `entry` 存在且 `entry.kind === params.expectedKind`；
       - 对 `'fence'`：核验 `comparableScene(entry.content.text) === comparableScene(params.expectedSource)`；
       - 对 `'inline'`：核验 `decodeInlineDrawing(entry.token.attrs.src)` 与 `params.expectedSource` 等价，且能在 `entry.block.text` 的 `[token.range.start, token.range.end]` 内唯一定位到 `token.attrs.src` 的精确字节/字符区间 `[srcStart, srcEnd]`。
     - **任何核验不通过均返回 `false`**（例如 HTML `<img src="data:application/x-excalidraw;...">`、引用式图片或外部冲突导致的树结构偏差），由调用方无缝回退到既有 `editMarkdown` / `replaceContent`，**零数据风险**。
   - **事务、历史记录（Undo/Redo）与选区/焦点不变量**：
     - 使用独立事务：`this.editor.history.cutoff(); this.transact(() => { ... }, /* isolated */ true); this.editor.history.cutoff();`（参见 `editor/index.ts` `L653-661` 与 `history/index.ts` `L200-233`）。
       - **额外收益**：记录进 Undo 栈的是**增量 OT 操作（`rebuild: undefined`）**而非 `rebuild: true`，关闭浮窗后在笔记里按 `Ctrl+Z` / `Ctrl+Shift+Z` 撤销/重做绘图编辑时，也只增量更新该单个块，同样不再整页重建！
     - **选区偏移修正与零抢焦点**：
       - 在事务中若 `params.preventScroll`，调用 `this.editor.selection.preventScrollOnNextNotification()`（与 `replaceImageMarkup`、`Paragraph.setDrawingWidth`、`DiagramBlock.setDrawingWidth` 一致）。
       - 对 `'inline'`：替换 `[srcStart, srcEnd]` 会使 `block.text` 长度变化 `delta = nextEncodedSrc.length - oldEncodedSrc.length`。若当前逻辑选区 `selection = this.editor.selection.getSelectionState()` 落在同一 `block.path` 上：
         - 若为 `TEXT` 选区：对 `offset >= srcEnd` 的端点平移 `+delta`（落在 `(srcStart, srcEnd)` 内部则钳到 `srcStart + nextEncodedSrc.length`），调用 `this.editor.selection.setSelection(adjusted, { preventScroll: true, preserveFocus: params.preserveFocus })`（**`preserveFocus: true` 跳过原生 `addRange()` 与 `domNode.focus()`，绝不破坏 Excalidraw 焦点**）；
         - 若为 `IMAGE` 选区：同路径且 `range.start >= srcEnd` 时平移 `range`，若恰指向当前被改绘图则同步更新 `range.end` 与 `raw`。
     - **对 `'inline'` 块的 DOM 零重建原地更新**：
       - 定位 `block.domNode` 下第 `localIndex` 个 `.mu-inline-drawing` 容器 `wrapper`，核验 `wrapper.getAttribute('data-raw') === oldRaw`。
       - 若 `wrapper` 已处于 `.mu-image-success` 且存在 `.mu-image-container > img`：
         - **不调用 `block.update()`（不重写 `innerHTML`！）**；
         - 同步更新 `wrapper.dataset.raw = nextRaw`；
         - 调用 `this.editor.inlineEngine.updateInlineDrawingImage(wrapper, oldEncodedSrc, nextEncodedSrc, nextRaw, tokenAttrs, previewLoader)`（详见层级二），旧 `<img>` 原地保留直至新图离屏解码完毕后原子 `replaceWith`！
       - 若 `wrapper` 尚未处于 `.mu-image-success`（如正在初次 loading 或 fail）：
         - 若有旧预览则先 `setPreview`，再调用单块 `block.update()`（仅重绘该单个段落，绝不触碰文档其余块）。
     - **对 `'fence'` 块的原地更新**：
       - 调用 `codeContent.replaceTextRange(0, codeContent.text.length, nextSource)`；
       - 先同步 `codeContent.syncPreviewText(nextSource)`（更新 `_lastPreviewText`，防止紧随其后的 `codeContent.update()` 二次触发 `preview.update`），并显式调用 `void diagram.preview?.update(nextSource, previewLoader)`（走层级二的保留旧图 + 预解码原子替换路径）；
       - 再调用 `codeContent.update()` 保持隐藏代码节点 DOM 与 `_text` 同步（注：或评估是否需要对隐藏 inert 的 `excalidraw` 代码块跳过 Prism/DOM 重绘，留待 Round 2 审查确认）。

---

#### 层级二（Muya 渲染与资源层）：全形态 Stale-While-Revalidate + 离屏预解码原子替换 + 有界缓存

1. **统一离屏解码工具 `decodeImageElement(img: HTMLImageElement): Promise<void>`**
   - 仅当 `typeof img.decode === 'function'` 时执行 `await img.decode().catch(() => undefined)`（兼容 happy-dom / jsdom 单测环境，不阻塞单测）；在真实 Electron/Chromium 中确保位图已在合成器/解码缓存就绪。

2. **`DiagramPreview._showDrawing(code, previewLoader?)` 保留旧图直到新图解码完毕**
   - **目标文件**：`packages/muya/src/block/extra/diagram/diagramPreview.ts`（`L163-193`）
   - **改造逻辑**：
     ```ts
     private async _showDrawing(code: string, previewLoader?: () => Promise<string>) {
         const drawing = this.muya.options.embeddedDrawing;
         const target = this.domNode!;
         if (!drawing) {
             target.textContent = code;
             return;
         }
         const render = ++this._drawingRender;
         const label = drawing.label();
         target.classList.add('mu-embedded-drawing');

         let button = target.querySelector<HTMLButtonElement>(':scope > .mu-embedded-drawing-button');
         const existingImg = button?.querySelector<HTMLImageElement>(':scope > img') ?? null;
         if (!button) {
             button = target.ownerDocument.createElement('button');
             button.type = 'button';
             button.className = 'mu-embedded-drawing-button';
             button.setAttribute('aria-label', label);
             button.textContent = this.muya.i18n.t('Loading...');
             target.replaceChildren(button);
         } else {
             button.setAttribute('aria-label', label);
             // 已有 <img> 时严格保留旧图，绝不替换为 Loading...
             if (!existingImg)
                 button.textContent = this.muya.i18n.t('Loading...');
         }

         try {
             const source = await (previewLoader ? previewLoader() : drawing.preview(code));
             if (render !== this._drawingRender)
                 return;
             const image = target.ownerDocument.createElement('img');
             image.alt = label;
             image.src = source;
             image.draggable = false;
             await decodeImageElement(image);
             if (render !== this._drawingRender || !button.isConnected)
                 return;
             if (existingImg?.parentElement === button)
                 existingImg.replaceWith(image);
             else
                 button.replaceChildren(image);
         }
         catch {
             if (render === this._drawingRender && button.isConnected)
                 button.textContent = this.muya.i18n.t('Invalid Diagram Code');
         }
     }
     ```
   - **不变量**：
     - 初次冷渲染（无 `existingImg`）：仍展示 `Loading...`，与现有行为及单测完全一致；
     - 后续更新（含自动保存、Source Apply、Undo/Redo）：旧 `<button>` 与旧 `<img>` 原地保留（焦点、尺寸、DOM 身份均不断裂），新图解码完成后一步 `existingImg.replaceWith(image)`；
     - 快速连续编辑：`++this._drawingRender` 在 `await preview` 与 `await decodeImageElement` 两个挂起点之后均二次校验，过期渲染直接丢弃，绝不倒灌旧图。

3. **`ImageResources` 支持无清除重验（`revalidate`）与行内绘图有界 LRU 淘汰**
   - **目标文件**：`packages/muya/src/inline/resources/images.ts`
   - **改进 1（防止自动保存内存泄漏）**：
     - 对 `isInlineDrawingSource(src)` 的 `ready` 条目维护一个有界 LRU 队列（例如上限 `24` 条；命中 `get(src)` 时刷新热度）。
     - 每次绘图编辑产生新 base64 key 时，超过上限自动淘汰最老的未用行内绘图条目（**绝不触及普通图片与外链绘图**），既避免 100 次自动保存累积数十 MB PNG 内存，又保留最近 24 步以便 `Ctrl+Z` 瞬时命中。
   - **改进 2（供外链绘图零晃动刷新的 `revalidate(src, resolve)`）**：
     - 在现有 `ready` 条目仍然保留在 `_states` 的前提下（**不删旧缓存，防止中途任何 `block.update()` 掉回 `.mu-image-loading`**），用按 `src` 递增的 `generation` 发起新请求 `resolve() → loadImage(url)`；
     - 仅当最新 `generation` 完成且成功时，原子覆盖 `_states.set(src, { status: 'ready', result })` 并返回 `{ result, changed: result.url !== prevUrl }`；若期间 `invalidate()` / `dispose()` 被调用，则通过 `epoch` 丢弃过期结果。

4. **`InlineEngine` 新增两个精准换图方法**
   - **目标文件**：`packages/muya/src/inline/index.ts`
   - **`updateInlineDrawingImage(wrapper, oldSrc, newSrc, expectedRaw, attrs, loadFn?)`**：
     1. 若旧图 URL 可得（`oldImg.src` 或 `images.get(oldSrc)?.url`），先调用 `images.setPreview(newSrc, oldUrl)`——确保万一在异步渲染期间因外部原因触发了该段落 `block.update()`，`image.ts` `L147-151` 仍直接命中 `preview` 维持旧图显示，绝不退回 `200×120` loading 框（且 `images.ts` `L63` 会在 `request(newSrc)` 完成后自动 `this._previews.delete(newSrc)`，无泄漏）。
     2. 读取 `images.get(newSrc)`（若已命中如 Undo 回到历史状态则跳过重新导出），否则调用 `images.request(newSrc, false, loadFn ?? resolveImagePreview(newSrc)?.load)`。
     3. 拿到 `result?.isSuccess && result.url` 后：
        - 校验 `wrapper.isConnected && wrapper.getAttribute('data-raw') === expectedRaw`；
        - 构造新 `<img>`（按 `image.ts` `L193-215` / `mountImage.ts` `L38-64` 同步 `alt`、`title`、`width`、`height`、`usesDefaultObjectSize` 样式）并 `await decodeImageElement(nextImg)`；
        - 再次校验 `wrapper.isConnected && wrapper.getAttribute('data-raw') === expectedRaw`；
        - 在容器 `.mu-image-container` 内执行原子 `oldImg.replaceWith(nextImg)`，并同步 `.mu-small-image` 类。
   - **`refreshImagePreview(key, loadFn?)`**（服务外链 `.excalidraw` 零晃动刷新）：
     1. 调用 `images.revalidate(key, loadFn)`，期间**完全不动 DOM 与其他图片缓存**；
     2. 若返回 `changed === false`（例如窗口切回 `focus` 时磁盘绘图并未变化），直接返回，**0 DOM 写入**；
     3. 若 `changed === true`：遍历 `muya.domNode` 中匹配该 `key`（通过 `getImageInfo(wrapper)` + `resolveImagePreview(src)?.key === key`）的 `.mu-inline-image` 容器：
        - 已处于 `.mu-image-success` 且有 `<img>` 的：每个出现位置独立构造并 `decodeImageElement(nextImg)`，复核连通性与 `src` 未变后原子 `oldImg.replaceWith(nextImg)`；
        - 处于 `.mu-image-loading` / `.mu-image-fail` 的：仅对所属单个 `Content` 块调用 `block.update()`（直接命中已更新的 `ready` 缓存）。

---

#### 层级三（Desktop 集成层）：打通单块更新链路、消除无差别 `invalidateImageCache()` 与冗余 JSON 解析

1. **`drawingCanvas.vue`（`L659-698`）透传内存 `DrawingScene` 快照避免重复 `parseDrawing`**
   - 扩展 `DrawingEditor.commit` 签名为 `commit: (content: string, filename?: string, scene?: DrawingScene) => Promise<boolean>`（第三个参数可选，保持 100% 向后兼容）。
   - 在 `saveSession(mode)` 中将 `snapshot` 传入 `session.commit(content, filename.value, snapshot)`；
   - `embeddedDrawingCommit` / `linkedDrawingCommit` 若收到 `scene`（且非磁盘 rebase 场景），构造 `previewLoader = () => renderDrawingScene(scene)`，**跳过 `decodeInlineDrawing` + `new Blob` + `loadFromBlob` 的整套反序列化开销**；若未收到 `scene`（如 Source 标签页 Apply），则回退使用 `renderEmbeddedDrawingPreview(content)`。
   - **注意**：对 `linkedDrawingCommit`，因为 `drawingCanvas.vue` 在打开与 `window.focus` 时已通过 `refreshDocumentCards` 刷新过 `scene.files`，内存中的 `snapshot` 已经包含最新文档卡片图像，可直接用于 `renderDrawingScene(snapshot)`。

2. **`app.vue`（`L270-348`、`L682-684`）接入原地更新与精准事件负载**
   - **`embeddedDrawingCommit`**：
     - 仍沿用 `findEmbeddedDrawings(before)` + `findDrawingTarget(before, drawings, expected)` 作为唯一目标定位逻辑（完整保留重复场景消歧、上下文行锚定与外部变更 rebase 语义）；
     - 若目标笔记就是当前活跃 WYSIWYG 编辑器（`currentFile.value?.id === note.id && !preferencesStore.sourceCode`），优先调用 `editorView.value?.updateEmbeddedDrawing(note.id, { index, expectedKind: target.kind, expectedSource: target.source, nextSource: content, previewLoader, preventScroll: true, preserveFocus: true })`；
     - 成功则 `editorStore.flushActiveEditor()` 后直接进入 `save(note.id, false, true)`；若返回 `false`（源码模式、非活跃 Tab、HTML `<img>` 等），自动回退现有 `editDrawingNote(note, prepare)`！
   - **`linkedDrawingCommit`**：
     - 写盘成功后派发带精准路径与预览加载器的事件：
       `bus.emit('drawing::preview-changed', { path, previewLoader })`（`app.vue` `L345`）。
   - **收紧 `app.vue` `L682-684` 的 `isSaved` watcher**：
     - 仅当保存的是 `.excalidraw` 文件（带 `{ path: currentFile.value.pathname }`），或当前 `.md` 笔记中确实引用了外链 `.excalidraw`（以刷新外链绘图内的文档卡片）时才派发事件；
     - 且由于下游 `refreshDrawingPreviews` 已全面切换为 **Stale-While-Revalidate + URL 等值短路**，即使混合文档触发刷新，也绝不会再清空普通图片缓存或让任何图像掉回 loading 框！

3. **`editor.vue`（`L1157-1160`、`L2172-2173`、`L352`）与 `editorWithTabs/index.vue`（`L150`）**
   - 暴露 `updateEmbeddedDrawing`（`sourceCode.vue` 不实现，源码模式自然走 CodeMirror 增量 `replaceRange`）。
   - 改造 `refreshDrawingPreviews(payload?: { path?: string; previewLoader?: () => Promise<string> })`：
     - **彻底移除对 `handleInvalidateImageCache()`（即 `muya.invalidateImageCache()`）的调用！**
     - 当 `payload?.path` 存在时：仅清理 `drawingPreviews.ts` 中对应 `path` 的 `pending` 记录（新增 `invalidateDrawingPreview(path)`），并调用 `muya.refreshImagePreview(payload.path, payload.previewLoader ?? (() => renderDrawingPreview(payload.path)))`；
     - 当无 `payload`（例如 `window.focus` 或外部 Tab 保存）时：使用 `findDocumentImages(currentFile.value.markdown)` + `resolveDrawingPath(image.src, currentFile.value.pathname)` 精确提取文档中实际引用的去重外链 `.excalidraw` 路径集合（彻底淘汰误伤正文的 `/\.excalidraw/i` 正则），逐个调用 `muya.refreshImagePreview(path)`！

---

#### 层级四（可选局部滚动锚定补偿）：处理真实包围盒变化且绘图顶边在视口之上时的漂移

当绘图因新增元素导致渲染高度真实变化（$\Delta H = H_{\text{new}} - H_{\text{old}} \ne 0$）时：
- 若绘图的顶边位于滚动容器 `.editor-component` 可见区**内部**（`beforeRect.top >= scrollerRect.top`）：保持 `scrollTop` 不变，绘图顶部钉死在原位置，底部自然顺滑伸展/收缩一次；
- 若绘图的顶边已滚出滚动容器**上方**（`beforeRect.top < scrollerRect.top`）：由于 `.editor-component` 设置了 `overflow-anchor: none !important;`（`editor.vue` `L2465`），浏览器不会自动补偿。可在 `oldImg.replaceWith(nextImg)` 前后记录 `beforeBottom` 与 `afterBottom`，仅在 `beforeRect.top < scrollerRect.top` 时执行 `scroller.scrollTop += (afterBottom - beforeBottom)`，确保视口内可见的下半部分内容纹丝不动。

---

### 5. 全面不变量与边界风险自检

| 风险维度 | 核验结论与防护措施 |
| --- | --- |
| **1. `drawing-layout` 宽度持久化与拖拽缩放** | 行内绘图宽度由 `Paragraph.meta.drawingWidths` 施加在 `.mu-inline-drawing` wrapper 的 `.mu-drawing-full-width` / `.mu-drawing-sized` 与 `--mu-drawing-width` 上（`paragraph/index.ts` `L62-70`）；围栏绘图宽度施加在 `.mu-diagram-preview.mu-embedded-drawing` 上（`diagramPreview.ts` `L49-50`）。因为原地更新**不销毁 wrapper / preview 容器**，用户自定义宽度样式 100% 保持不断裂，且单块文本替换不改动 `meta`，`StateToMarkdown` 序列化出的 `<!-- drawing-layout: ... -->` 注释完全不受影响。 |
| **2. 同段落多个相同绘图 / 嵌套在引用、列表、表格中** | 树遍历与 `localIndex` + `data-raw` 双重比对，精确锁定被点击的那一张；相邻绘图之间的 `.mu-drawing-gap` 不被重建；围栏图位于 `> ```excalidraw` 中时，`CodeBlockContent.text` 本身不含 `> ` 前缀，序列化由 `_serializeDiagramBlock(state, indent)` 自动补回 `indent`，与 `excalidraw.spec.ts` `L885-913` 完全兼容。 |
| **3. 快速连续编辑（如 1 秒内连画 3 笔或 `Ctrl+Z` 狂按）** | - 文本状态与磁盘写盘保持现有 `drawingCanvas.vue` `pendingSave` 串行队列语义，顺序严格一致；<br>- 视觉位图替换通过 `wrapper.getAttribute('data-raw') === expectedRaw`（行内）、`render === this._drawingRender`（围栏）与 `generation`（外链）三重版本守卫，过期异步渲染自动丢弃，绝不发生“旧图晚到覆盖新图”。 |
| **4. 外部磁盘修改触发 Rebase（`disk-changed`）** | `embeddedDrawingCommit` `L302-315` 在 `disk-changed` 时先 `editorStore.loadChange(result.change)` 重载文档，下一轮循环 `attempt === 1` 重新 `findDrawingTarget` 并执行更新：此时仍可走 `updateEmbeddedDrawing`（或在索引不匹配时自动回退 `editDrawingNote`），`excalidraw.spec.ts` `L252-319` 语义 100% 保持。 |
| **5. Excalidraw 文本编辑焦点（`preserveFocus`）** | 原地更新路径绝不触发 `ScrollPage.updateState()`，也绝不调用 `document.getSelection().addRange()` 或 `muya.domNode.focus()`，比原 `replaceContent(..., { preserveFocus: true })` 更进一步降低干扰风险。 |
| **6. 源码模式 & 标签页模式 & 未保存草稿** | 源码模式不暴露 `updateEmbeddedDrawing`，走 CodeMirror 原有增量 `replaceRange`；标签页模式 `currentFile.value?.id !== note.id`，走 `editDrawingNote` 后台更新 `note.markdown`；新建草稿插入（`newNoteDrawing` `L514`）首次插入仍走 `insertNoteDrawing`，插入后进入自动保存即切入 `updateEmbeddedDrawing`。 |
| **7. 内存上限（长会话高频自动保存）** | `ImageResources` 对 `data:application/x-excalidraw;base64,` 条目实施有界 LRU（建议 24 条），避免每次自动保存永久滞留数百 KB PNG Data URL。 |
| **8. `mountImage` 与既有单元测试兼容性** | 保持 `mountImage()` 本身同步（不破坏 `loadImageAsync.spec.ts` / `imageResources.spec.ts` 现有微任务时序断言）；离屏 `decodeImageElement()` 仅在绘图原子替换路径使用并对 `typeof img.decode === 'function'` 做守卫。 |

---

### 6. 验证与回归测试计划

1. **Muya 单元测试（Vitest，`packages/muya`）**：
   - **`Content.replaceTextRange` 单测**：覆盖普通 ASCII、含 Emoji/多字节代理对前缀、空删除、空插入、等值 no-op，验证生成 `ot-text-unicode` 操作经 `otText.type.apply` 与 `invertWithDoc` 回放后与预期字符串逐字符一致。
   - **`muya.updateEmbeddedDrawing` 单测**：
     - 行内绘图原地更新：断言其他块（段落、Mermaid 块、已展开的 `FoldBlocks`、已切换的 `ContentTabs`）的 **DOM 节点引用严格 `===` 未被替换**；断言目标 `.mu-inline-drawing` wrapper **从未出现 `.mu-image-loading` 类**，且其内部 `<img>` 在新图解析前始终保持旧 `src`，解析后无缝切换为新 `src`；
     - 同一段落含 2 张相同场景行内绘图时，断言只更新指定 `index` 的那一张；
     - 围栏 ` ```excalidraw ` 原地更新：断言 `.mu-embedded-drawing-button` **从未出现 `Loading...` 文本**，旧 `<img>` 保持至新图就绪后原子替换；
     - 连续快速两次更新且第 1 次预览晚于第 2 次返回：断言最终显示第 2 次预览（无过期覆盖）；
     - `History.undo()` / `redo()`：断言撤销/重做走增量路径且不重建无关块 DOM；
     - 同段落光标位于绘图之后时：断言逻辑选区偏移自动平移 `+delta`，且 `preserveFocus: true` 时不调用 `document.getSelection().addRange`；
     - 异常/不匹配回退：校验 `expectedSource` 不匹配或 `expectedKind` 不匹配时返回 `false` 且不修改文档。
   - **`ImageResources` LRU 与 `revalidate` 单测**：
     - 连续写入 >24 个行内绘图 key，断言淘汰最老条目且不影响普通 `file://` / `https://` 图片条目；
     - `revalidate` 期间旧 `get(key)` 仍返回旧 `ready` 结果；新加载失败时保留旧状态或按契约处理；并发两次 `revalidate` 以最后一次为准。

2. **Desktop E2E 测试（Playwright，`packages/desktop/test/e2e/excalidraw.spec.ts`）**：
   - **用例 1（行内内嵌绘图零移除 / 零塌陷回归）**：
     - 构造含 Mermaid 块、代码块、长段落与已设置固定宽度的行内内嵌绘图的长文档；
     - 在打开浮窗前注入 DOM `MutationObserver` + 周期/变更采样探针：记录 `.mu-inline-drawing` 是否曾经出现 `.mu-image-loading`、容器高度是否曾经跌落至 `< 0.8 * initialHeight`、以及无关段落/Mermaid 块节点引用是否被替换；
     - 在浮窗内绘制形状并修改颜色，等待磁盘自动保存完成；
     - 断言：
       - `.mu-image-loading` 出现次数为 **`0`**；
       - 绘图像素高度从未塌陷至 `120px` 占位态；
       - 无关段落与 Mermaid `<svg>` DOM 节点引用保持不变（未重绘、未闪 `Loading...`）；
       - 绘图 `<img>` 的 `src` 更新为新 `data:image/png;base64,...` 且 `naturalWidth > 0`。
   - **用例 2（传统围栏 ` ```excalidraw ` 零 `Loading...` 塌陷回归）**：
     - 同样用 `MutationObserver` 监测 `.mu-embedded-drawing-button`；
     - 在浮窗内修改元素等待保存完成；
     - 断言按钮文本从未出现 `Loading...`、高度从未塌陷至单行、新 `<img>` 正常渲染。
   - **用例 3（外链 `.excalidraw` 浮窗编辑零全页清缓存回归）**：
     - 文档同时包含外链 `./diagram.excalidraw` 与普通本地图片（及另一张行内内嵌绘图）；
     - 点击外链绘图打开浮窗，绘制新图形并等待磁盘 `.excalidraw` 更新；
     - 断言外链绘图从未出现 `.mu-image-loading`（从未塌陷至 `400×250`）、普通本地图片与另一张内嵌绘图的 `<img>` 节点引用完全未变、且外链绘图已更新为新预览。

---

### 7. 待 Round 2 对抗审查重点质询的问题

诚邀后续参与多轮对抗式审查的伙伴重点挑战以下关键设计决策：

1. **真实包围盒变化时的视觉取舍（即时原子换图 vs 浮窗关闭时再换图）**：
   - 当用户在浮窗里新增一个超出旧包围盒的元素，导出 PNG 的纵横比真实改变时，本提案的“即时原子换图（$H_{\text{old}} \to H_{\text{new}}$）”虽已 100% 消除了“图片消失 → 占位塌陷 → 弹回”的双重晃动和所有无关块重绘，但背后文档在浮窗打开期间仍会随包围盒增大而平滑撑高一次。
   - 请评估：是否应当维持**即时原子换图**（DOM 与文档状态始终一致，无分叉复杂度），还是应当增加一层**“浮窗打开期间仅更新文本/OT/磁盘、将视觉 `<img>` 替换延后到关闭浮窗时统一提交”**的冻结模式？如果延后，在浮窗打开期间遇到外部磁盘重载、源码模式切换或拖拽移动浮窗看背景时如何避免状态分裂？
2. **隐藏的 `excalidraw` 围栏块是否需要调用 `codeContent.update()`**：
   - 在 `muya.updateEmbeddedDrawing` 更新围栏 `excalidraw` 时，其 `CodeBlockContent` 在 WYSIWYG 模式下始终隐藏（inert）。在调用 `replaceTextRange` 并 `syncPreviewText` 之后，是否仍应调用 `codeContent.update()`（对几百 KB JSON 执行 `escapeHTML` + `innerHTML` 更新），还是应跳过其隐藏 DOM 的重写（仅保留 `_text` 一致）？请核查 Search、Copy、Selection 或其他子系统是否直接读取隐藏 `excalidraw` `CodeBlockContent.domNode`。
3. **跨块/多引用一致性与 `findEmbeddedDrawings` 索引对齐边界**：
   - 当笔记中混有 HTML `<img src="data:application/x-excalidraw;base64,...">` 或引用式图片 `![alt][ref]` 时，`findEmbeddedDrawings(markdown)` 的数组下标与 Muya 块树遍历出的 `.mu-inline-drawing` / `DiagramBlock` 列表下标可能出现偏移。当前提案通过 `index` 匹配 + `expectedSource` 核验失败回退 `replaceContent` 来保证安全；是否应在 `updateEmbeddedDrawing` 中允许按 `expectedSource` + 上下文兜底定位（而不仅仅依赖 `entries[index]`），还是严格保持“索引与内容双重匹配才走原地快路径、否则回退”更安全？
4. **外链绘图 `revalidate` 与 `window.focus` 性能边界**：
   - 当用户切回窗口触发 `window.focus` 时，对文档内每个外链 `.excalidraw` 都调用 `renderDrawingPreview(path)` 重新走一次 `exportToBlob` 再比对 PNG Data URL，若文档包含 10 张大型外链绘图可能造成短时 CPU 峰值。是否应在 `drawingPreviews.ts` 中引入基于**文件内容哈希 / mtime + 引用的文档卡片哈希**的轻量变更检测，未变化时连 `exportToBlob` 也一并跳过？
5. **局部滚动补偿（层级四）的必要性与副作用**：
   - 当绘图上边缘在视口上方且包围盒高度变化时，同步修改 `scroller.scrollTop += (afterBottom - beforeBottom)` 是否会与 `editor.vue` 的 `scrollHandler`（持久化 `tab.scrollTop`）或 `WindowSession` 视图状态产生意外交互？是否应将其设为本轮必选，还是留作独立观察项？

---

<!-- 下一回合对抗审查请从此处追加（如：## Round 2：对抗审查意见），并明确署名与日期。不要覆盖既有回合记录。 -->
