# 内嵌绘图添加元素时文档滚动条自动滚回顶部 — 根因分析与修复方案

> 本文档用于多轮对抗审查与方案收敛。各参与方请按回合在文末追加章节并明确署名，不覆盖既有回合记录。

---

## Round 1：根因分析与修复方案提案

- **作者 / 署名**：Antigravity (Gemini 4 Neon)
- **日期**：2026-11-26
- **状态**：待对抗审查（Round 2）

---

### 1. 问题现象与关键前置事实

在较长的 Markdown 文档中向下滚动到某处**内嵌绘图**，点击打开内嵌绘图浮窗（`<el-dialog>` 承载 `drawingCanvas.vue`）后：
1. 每次在画布中添加一个元素（如绘制矩形、圆形、箭头或提交文字），约 350ms 后背后文档的滚动条会自动**瞬间跳回文档顶部**（实测在 770px 高视口中，`scrollTop` 从 `1965.6px` 直接跌落至 `52px`）。
2. **关于“与自动保存有关”的精确界定**：
   - 用户感知到的“自动保存”确实是直接触发器，但它来自 **`drawingCanvas.vue` 内置的 350ms 会话防抖保存**（`scheduleSessionSave()`），而**不依赖**全局偏好 `preferences.autoSave`。
   - 已在真实 Electron 45 构建中实测：`preferences.autoSave = false` 与 `autoSave = true` 均 **100% 稳定必现**（见 §2.3）。

---

### 2. 完整根因链（源码定位 + Electron 45 运行时探针实证）

本缺陷由 **1 个触发路径 + 2 个紧密耦合的 Muya 引擎核心缺陷**共同触发，属于经典的「**清空活 DOM 窗口期 + 同步布局触发浏览器滚动钳制（Scroll Clamping）**」缺陷：

- **缺陷 A（结构根因）**：`ScrollPage.updateState()` 先把挂载在活滚动容器 `.editor-component` 下的 `.mu-container` **完全清空**，再在空容器状态下遍历构造全部新块。
- **缺陷 B（直接引爆点）**：构造每个 `Format` 块（如 `Paragraph`、`AtxHeading`）时，`InlineEngine` 的环境 getter 无条件访问 `muya.editor.selection?.image` → `Selection.getImageSelection()` → `getSelection()` → `_readNative()` → 读取原生 `document.getSelection().anchorNode`。在 Excalidraw 画布交互清空原生选区（`rangeCount === 0`）且 `activeElement` 为 `<div.excalidraw-container>` 的条件下，读取 `document.getSelection().anchorNode` 在 Chromium/Electron 45 中同步触发布局计算，将 `.editor-component.scrollTop` 钳制到空容器的最大可滚高度（`padding-top: 20px + padding-bottom: 100vh - clientHeight ≈ 52px`）。

#### 2.1 端到端时序图

```text
用户向下滚动长文档 (scrollTop = 1965.6px, scrollHeight = 4173px, clientHeight = 770px)
  │
  ▼
[1] 点击内嵌绘图打开浮窗，在 Excalidraw 中选工具并绘制一个图形
    - 画布交互导致原生 DOM Selection 被清空 (rangeCount === 0, anchorNode === null)
    - document.activeElement 落在 <div class="excalidraw excalidraw-container">
      (非 INPUT / TEXTAREA，不命中 Selection._readNative() 的外部输入框跳过逻辑)
  │
  ▼
[2] 松开鼠标完成绘制 -> Excalidraw 触发 onChange(elements, state)
    - isEditingInteraction(state) === false
    - drawingCanvas.vue (L579-581) 调用 scheduleSessionSave() (350ms 防抖)
  │
  ▼ (350ms 后)
[3] saveSession('auto') -> session.commit(content) -> embeddedDrawingCommit() (app.vue L270)
    -> editDrawingNote() (app.vue L172)
    -> editMarkdown(note.id, prepare, { preventScroll: true, preserveFocus: true }) (editor.vue L325)
    -> muya.replaceContent(..., { preventScroll: true, preserveFocus: true }) (muya.ts L397)
    -> editor.rebuildContents() -> _commitTransaction() -> _updateBlocks(view: 'rebuild')
    -> scrollPage.updateState(recover()) (packages/muya/src/block/scrollPage/index.ts L87)
  │
  ▼
[4] ScrollPage.updateState() 内部（致命窗口期）：
    ├─ [4a: 缺陷 A] this.empty(); this.domNode!.replaceChildren();  (L92-94)
    │     -> .mu-container 此时子元素数量为 0！
    │     -> .mu-container 高度塌陷为 padding-top (20px) + padding-bottom (100vh ≈ 802px) = 822px
    │     -> 滚动容器 .editor-component 的理论 maxScrollTop 从 ~3403px 骤降至 822 - 770 = 52px
    │
    ├─ [4b: 缺陷 B] state.map(block => ScrollPage.loadBlock(block.name).create(muya, block))  (L96-98)
    │     -> 第一个 Format 块 (AtxHeading / Paragraph) 构造：
    │        createDomNode() -> Format.update() -> InlineEngine.patch()
    │        -> Renderer.output() 读取 this.environment (packages/muya/src/inline/renderer/index.ts L190)
    │        -> InlineEngine 构造回调读取 muya.editor.selection?.image (packages/muya/src/inline/index.ts L70)
    │        -> Selection.image -> getImageSelection() (packages/muya/src/selection/index.ts L176)
    │        -> getSelection() -> getSelectionState() -> _readNative() (L103-116)
    │        -> TextSelection.getSelection() 读取 document.getSelection().anchorNode (TextSelection.ts L151)
    │     -> 【Chromium/Blink 同步触发样式与布局更新】：
    │        检测到 .mu-container 已空 (scrollHeight = 822px)，
    │        立即将 .editor-component.scrollTop 从 1965.6px 钳制至 52px！
    │
    └─ [4c] this.append(...newBlocks)  (L95-99)
          -> 全部 72 个新块重新挂载，scrollHeight 恢复为 4173px
          -> 但浏览器不会自动把已被钳制的 scrollTop 恢复回 1965.6px！
  │
  ▼
[5] 滚动位置持久化放大：
    - embeddedDrawingCommit() 紧接着调用 getSessionActions()?.save(note.id, false, true)
      -> WindowSession._checkpoint() -> _captureActiveView() (documentViewState.ts L65)
      读取到已被钳制的 container.scrollTop = 52 并写入 viewState；
    - 下一渲染帧 .editor-component 派发原生 scroll 事件，editor.vue (L2236-2242)
      将 tab.scrollTop 也覆写为 52。
```

---

#### 2.2 源码逐行定位

1. **触发入口（自动保存链路）**：
   - `packages/desktop/src/renderer/src/components/drawingCanvas.vue` `L533-536`、`L579-581`、`L659-698`：只要 `props.session?.noteId && !props.session.draft && !readOnly.value`，每次图形绘制/编辑结束触发 `onChange` 即安排 350ms `saveSession('auto')`。
   - `packages/desktop/src/renderer/src/pages/app.vue` `L172-180`、`L282-301`：`embeddedDrawingCommit` 调用 `editDrawingNote` → `editMarkdown(note.id, prepare, { preventScroll: true, preserveFocus: true })`，随后调用 `getSessionActions()?.save(note.id, false, true)`。
   - `packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue` `L325-336`：`editMarkdown` 调用 `muya.replaceContent(applyMarkdownEdits(markdown, edits), undefined, options)`。
   - `packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue` `L2460-2471`：`.editor-component` 是唯一滚动容器（`height: 100%; overflow: auto; overflow-anchor: none !important;`），其唯一内容根 `.mu-container` 样式为 `padding-top: 20px; padding-bottom: 100vh;`。

2. **缺陷 A（清空先于构造）**：
   - `packages/muya/src/block/scrollPage/index.ts` `L87-101`：
     ```ts
     updateState(state: TState[]) {
         const { muya } = this;
         muya.editor.contentTabs.dispose();
         muya.editor.foldBlocks.dispose();
         muya.ui.hideAllFloatTools();
         this.empty();
         // Native editing can leave DOM nodes between blocks that the block tree does not own.
         this.domNode!.replaceChildren();
         this.append(
             ...state.map((block) => {
                 return ScrollPage.loadBlock(block.name).create(muya, block);
             }),
         );
         muya.editor.refreshBlockViews();
     }
     ```
   - `this.empty()`（`parent.ts` `L233-237`）逐个调用 `removeChild` 移除全部旧块 DOM 节点，随后 `this.domNode!.replaceChildren()` 保持容器为空，直到全部 `state.map(create)` 构造完毕才开始 `this.append(...)`。

3. **缺陷 B（重建期间无条件读原生 `document.getSelection()`）**：
   - `packages/muya/src/inline/renderer/index.ts` `L189-191`：`Renderer.output()` 每次渲染内联内容均读取 `this.environment`。
   - `packages/muya/src/inline/index.ts` `L69-70`：`environment` getter 读取 `const selected = muya.editor.selection?.image;`。
   - `packages/muya/src/selection/index.ts` `L71-73`、`L138-150`、`L176-179`：
     ```ts
     get image() {
         return this.getImageSelection()?.context ?? null;
     }
     getImageSelection(): IImageSelection | null {
         const selection = this.getSelection();
         return selection?.kind === SelectionType.IMAGE ? selection : null;
     }
     ```
     即使内部状态 `this._state` 根本不是 `SelectionType.IMAGE`（例如为 `TEXT` 或 `null`），`getImageSelection()` 仍走 `getSelection()` → `getSelectionState()` → `_readNative()` → `this._text.getSelection()`（`packages/muya/src/selection/TextSelection.ts` `L145-151`），对**每一个被重建的块**都执行一次 `document.getSelection().anchorNode` 读取！
   - `packages/muya/src/selection/index.ts` `L103-108`：`_readNative()` 仅对 `INPUT` / `TEXTAREA` 跳过原生读取；Excalidraw 绘图完毕后 `activeElement` 是 `DIV.excalidraw.excalidraw-container`，因此不会跳过。

---

#### 2.3 Electron 45 真实构建运行时探针实证（非静态猜测）

在未修改仓库源码的前提下，使用 Playwright 启动当前已构建的 Electron 45 应用（`packages/desktop/out`），加载长文档（1 个 H1 + 45 段前文 + 内嵌绘图 + 25 段后文，共 72 个顶级块，`scrollHeight = 4173px`，`clientHeight = 770px`），滚动至 `scrollTop = 1965.6px`，打开内嵌绘图浮窗并绘制矩形，测得以下可复核结果：

| 实验编号 | 实验条件 | 初始 `scrollTop` | 操作后 `scrollTop` | 结论 |
| --- | --- | ---: | ---: | --- |
| **探针 1（零侵入复现）** | `autoSave: false`，不注入任何 Hook，在浮窗内画矩形触发 350ms 保存（磁盘 `elements.length: 0 -> 1`） | `1965.6` | **`52`** | 100% 稳定复现；且与 `preferences.autoSave` 开关无关 |
| **探针 2（排除 JS 显式滚动）** | Hook `scrollTop` setter、`scrollTo`、`scrollBy`、`scrollIntoView`、`Element.remove`、`appendChild` | `1965.6` | **`52`** | **0 次** `scrollTop` 赋值 / `scrollTo` / `scrollIntoView` 调用；`START_EMPTY` 时为 `1965.6`，`AFTER_ALL_72_APPENDED`（仍在 `updateState` 内）时已变为 **`52`** |
| **探针 3（排除单纯 DOM 清空重插）** | 仅同步执行 `origChildren.forEach(c => c.remove()); mu.replaceChildren(); clones.forEach(c => mu.appendChild(c))`（期间无任何布局/选区读取） | `1965.6` | **`1965.6`** | 单纯同步清空再插回不会重置 `scrollTop`，证明必须有窗口期内的同步布局触发者 |
| **探针 4（精确定位原生 Selection 触发）** | `document.getSelection().removeAllRanges()`（复现 Excalidraw 交互后的 `selRangeCount === 0`），清空 `.mu-container` 后仅执行单个语句再插回原节点： | | | |
| 4a | 空操作（`noop`） | `1964.8` | `1964.8` | 无钳制 |
| 4b | 仅读取 `document.activeElement` | `1964.8` | `1964.8` | 无钳制 |
| 4c | 仅读取 `document.getSelection().anchorNode`（或 `.rangeCount` / `.isCollapsed`） | `1964.8` | **`52`** | **直接实证**：空容器状态下读取原生 `Selection` 属性会同步触发 Blink 布局并将 `scrollTop` 钳制到 `52` |
| 4d | 仅调用 `muya.editor.selection.image`（或 `getSelectionState()`） | `1964.8` | **`52`** | **直接实证**：`InlineEngine` 访问 `selection.image` 即触发同一钳制 |
| 4e | 仅执行单个 `Paragraph.create(muya, state[1])` | `1964.8` | **`52`** | 只需重建第 1 个普通段落就立即引爆 |
| **探针 5（验证两个修复各自与组合效果）** | 在真实浮窗绘制矩形触发自动保存（含代码块 + 表格 + 内嵌图 + 围栏图的复合文档，`selRangeCount === 0`）： | | | |
| 5a | 原始 `ScrollPage.updateState()` | `1965.6` / `1800` | **`52`** | 必现滚回顶部 |
| 5b | 仅将 `state.map(create)` 移至 `empty()` 之前（`CREATE_BEFORE_EMPTY`） | `1964.8` / `1800` | **`1964.8` / `1800`** | **0px 漂移** |
| 5c | 原始 `updateState()` 但阻止 `selection` 读原生 Selection（`noNativeSelRead`） | `1800` | **`1800`** | **0px 漂移** |

> **已排除的误判方向**：
> - 不是 `editor.vue` 的 `selection-change` 自动滚到光标（`editDrawingNote` 已传 `preventScroll: true`，且实测无 `scrollTop` setter / `animatedScrollTo` 调用）。
> - 不是 `Element Plus <el-dialog>` 的 `lock-scroll`（打开浮窗前后 `scrollTop` 恒为 `1965.6`）。
> - 不是 `WindowSession._restoreActiveView()` 误触发（探针显示 `scrollTop` 在 `updateState` 返回之前就已经是 `52`）。

---

### 3. 具体修复方案

建议采用**两处正交、极简、低风险的 Muya 引擎核心修复**（双保险：既消除空 DOM 窗口，又消除无意义的原生存取与 O(N) 性能浪费），同时明确界定本轮**不做**的范围以避免过度设计。

#### 修复一（结构根治）：`ScrollPage.updateState()` 先构造全部新块，再原子替换子节点

- **目标文件**：`packages/muya/src/block/scrollPage/index.ts`（`L87-101`）
- **改造内容**：
  1. 在 `updateState(state: TState[])` 中，先检查 `if (!muya.canMutate) return;`（避免只读态误清空 DOM）。
  2. **在清空现有 DOM 之前**先构造全部新块：`const blocks = state.map(block => ScrollPage.loadBlock(block.name).create(muya, block));`。
  3. 再执行视图控制器销毁与浮窗隐藏：`muya.editor.contentTabs.dispose(); muya.editor.foldBlocks.dispose(); muya.ui.hideAllFloatTools();`。
  4. **原子替换逻辑子节点与 DOM 子节点**（不再先 `this.empty(); this.domNode!.replaceChildren();` 制造零子元素中间态）：
     ```ts
     updateState(state: TState[]) {
         const { muya } = this;
         if (!muya.canMutate)
             return;
         const blocks = state.map(block => ScrollPage.loadBlock(block.name).create(muya, block));
         muya.editor.contentTabs.dispose();
         muya.editor.foldBlocks.dispose();
         muya.ui.hideAllFloatTools();
         for (const child of [...this.children.iterator()]) {
             this.children.remove(child);
             child.parent = null;
             child.domNode?.classList.remove(CLASS_NAMES.MU_FOLDED_CONTENT);
         }
         for (const block of blocks)
             block.parent = this;
         this.children.append(...blocks);
         // Atomic swap prevents a zero-child layout clamp while still clearing stray native DOM nodes.
         this.domNode!.replaceChildren(...blocks.map(block => block.domNode!));
         refreshFoldVisibility(this, blocks.some(block => isFoldableHeading(block) && block.folded));
         muya.editor.refreshBlockViews();
     }
     ```
- **副作用与不变量逐项审计**：
  1. **`ParagraphContent.update()`**（`paragraphContent/index.ts` `L237-238`）：`if (this.scrollPage && label) this.scrollPage.updateRefLinkAndImage(label)`。`create()` 阶段新块尚未挂入 `ScrollPage`，`this.scrollPage` 为 `null`，不会误触旧树。
  2. **`InlineEngine.collectReferenceDefinitions()`**（`inline/index.ts` `L155-158`）：读取的是 `this.muya.editor.transactions.candidateState`（已在 `jsonState.apply(operation)` 中更新），不依赖 `scrollPage` DOM。
  3. **`ImageMounts.watch()`**（`inline/resources/imageMounts.ts` `L23-55`）：`MutationObserver` 与 `queueMicrotask(() => this._prune())` 均为异步微任务，在 `updateState()` 同步执行完 `replaceChildren(...newDomNodes)` 后才会运行，届时旧节点已卸载、新节点已在 `this._root` 内，能正确清理旧绑定、保留新绑定（与现有 `ScrollPage.replaceBlock()` `L108-111` 先 `create` 再 `remove` 的模式一致）。
  4. **`CompactBlocks.track()` / `prune()`**（`compactBlocks.ts` `L80-104`）：`create()` 将新节点加入 `_bodies` Map，末尾 `refreshBlockViews()` → `compactBlocks.prune()` 按 `!this._muya.domNode.contains(viewport)` 清理所有旧节点；`CodeBlock.refreshAnnotations()` 内部 `setCodeLimit` 已有 `if (viewport.isConnected)` 保护，不会在 `create()` 阶段触发布局测量。
  5. **`CodeBlock` / `DiagramPreview` / `MathPreview` / `HTMLPreview`**：已逐一核查，构造阶段均只操作自身 detached `domNode` 或注册 `rAF`/异步回调，不依赖旧树已清空。
  6. **折叠可见性与性能收益**：原 `this.empty()` 在有折叠标题时会触发 N 次 `refreshFoldVisibility(this)`（最坏 $O(N^2)$），改为单次 `refreshFoldVisibility(this, ...)` 后，若旧树在 `foldedParents` 中会自动进入并移除 `foldedParents` 记录且更新 `hiddenBlocksByParent`；若无折叠则 $O(1)$ 返回。
  7. **异常安全**：若 `create()` 中途抛错，旧 DOM 与 `contentTabs` / `foldBlocks` 不会被半销毁。
  8. **残留原生节点清理**：`this.domNode!.replaceChildren(...newDomNodes)` 依然完整保留原注释 L93 “清除原生编辑可能遗留在块之间的非托管 DOM 节点”的语义。
  9. **所有全量重建调用方同步受益**：除 `editDrawingNote` 外，`isReload` 外部磁盘重载、源码模式切回、`setOptions(..., true)`、`locale()` 切换、整文档 Undo/Redo 回放均走 `ScrollPage.updateState()`，一并消除空 DOM 瞬态钳制。

---

#### 修复二（根除错误选区探测 + 性能修复）：`Selection.getImageSelection()` 快速短路

- **目标文件**：`packages/muya/src/selection/index.ts`（`L176-179`）
- **改造内容**：
  ```ts
  getImageSelection(): IImageSelection | null {
      if (this._state?.kind !== SelectionType.IMAGE)
          return null;
      const state = copySelectionState(this._state) as Extract<TSelectionState, { kind: SelectionType.IMAGE }>;
      return this._resolveImage(state);
  }
  ```
- **正确性证明**：
  - 在 `Selection.getSelectionState()`（`L138-145`）中，`_readNative()` 仅调用 `_cacheText(live)`，其产出的 `this._state.kind` 永远是 `SelectionType.TEXT`，绝不可能把非图片选区变成 `SelectionType.IMAGE`。
  - `SelectionType.IMAGE` 状态只能通过 `setSelection({ kind: SelectionType.IMAGE, ... })` 显式写入 `this._state`。
  - 当 `this._state?.kind === SelectionType.IMAGE` 时，原 `getSelectionState()` 原本也会跳过 `_readNative()` 直接返回 `copySelectionState(this._state)`，再由 `_resolve()` 分派到 `_resolveImage()`。因此改造后**对外语义 100% 等价**（含防御性拷贝）。
- **收益**：
  1. 在无图片选中时，`InlineEngine` 渲染每个块不再触发 `document.getSelection().anchorNode`（彻底掐断触发 Blink 同步布局的导火索）。
  2. 全文档重建（例如 200 个块）时，免去 200 次冗余的原生 DOM `Selection` 读取、`copySelectionState` 和 `_resolveText`。

---

#### 本轮明确不纳入的边界项（供审查确认）

1. **不在 `updateState()` 中盲目保存/恢复 `scrollTop`**：
   - 在 `updateState()` 前读 `scrollTop`、后写 `scrollTop` 会额外引入一次强制同步布局；且在「异步加载导致的真实高度缩水」场景下，同步写回仍会被下一帧布局钳制。修复一 + 修复二直接消除根因，无需打补丁式读写 `scrollTop`。
2. **极少数「文档最底部 + 多张未缓存大图/围栏图异步 Loading 缩高超过 `100vh` 底部留白」场景**：
   - `.mu-container` 拥有 `padding-bottom: 100vh`，常规滚动到绘图可见位置时，单张内嵌图从已渲染高度短暂回落到 `.mu-image-loading` 不会触发底部钳制；只有滚动条已拉到超过整张图进入底部空白区、或同页存在总高超 `100vh` 的多张未缓存 Mermaid/围栏图时，才可能产生局部高度回弹（但仍不会滚回顶部）。该问题本质是整页重建 + 无尺寸占位问题，应留待后续单块局部更新或占位尺寸保留议题单独评估，不混入本轮修复。
3. **`editor.vue` `handleFileChange` `isReload` 分支（`L1839`）与 `AtxHeading.toggleFold`（`L72-78`）**：
   - `isReload` 调用 `replaceContent` 时目前未传 `preventScroll: true`（由紧随其后的 `scrollToCords(scrollTop)` 在 rAF 恢复）；修复一 + 修复二后 `updateState` 本身不再把滚动条钳到顶部，但是否顺带给 `isReload` 补传 `preventScroll: true`（避免 `selection-change` 同步滚向光标再被 rAF 拉回的 1 帧抖动），留待 Round 2 审查确认是否一并纳入。

---

### 4. 验证与回归测试计划

1. **Muya 单元测试（Vitest，`packages/muya`）**：
   - **选区短路单测**：在 `Selection` 处于 `null` / `TEXT` / `TABLE` 状态时读取 `selection.image` 与 `selection.getImageSelection()`，spy `document.getSelection` 断言**调用次数为 0**；在 `IMAGE` 选中态下断言正常解析并返回独立拷贝。
   - **原子重建单测**：对 `ScrollPage.updateState()` 注入测试校验：
     - 在 `create()` 执行期间断言 `scrollPage.domNode.childElementCount > 0`（旧 DOM 尚未被提前清空）；
     - 校验 `this.domNode.replaceChildren` 被以全部新块 DOM 节点一次性调用（且能清除混入 `.mu-container` 的非块残留文本/DOM 节点）；
     - 校验旧文档存在已折叠标题时，重建后 `foldedParents` / 折叠隐藏类状态干净无泄漏；
     - 校验 `state = []` 时容器正确清空；
     - 校验只读态（`canMutate === false`）下不会误破坏 DOM。

2. **Desktop E2E 测试（Playwright，`packages/desktop/test/e2e/excalidraw.spec.ts`）**：
   - **用例 1（核心复现回归 — 须先在未修复构建上验证失败，再在修复后通过）**：
     - 构造长文档（45 段前文 + 内嵌绘图 + 25 段后文），分别覆盖 `autoSave: false` 与 `autoSave: true`；
     - 向下滚动至内嵌绘图居中可见（记录 `beforeScrollTop > 1000`），点击打开浮窗；
     - 连续添加两个元素（例如绘制矩形、等待磁盘保存完成后，再绘制第二个图形或提交文字并等待保存完成）；
     - 断言：磁盘 Markdown 中内嵌绘图元素数递增，且每次自动保存完成后 `.editor-component.scrollTop` 保持在 `beforeScrollTop` 附近（如 `Math.abs(afterScrollTop - beforeScrollTop) < 50`，绝不跳回顶部）。
   - **用例 2（复合内容 + 折叠标题 + 围栏绘图回归）**：
     - 构造包含标题（其中上方某章节已折叠）、代码块、表格、内嵌行内绘图与传统 ` ```excalidraw ` 围栏绘图的长文档；
     - 滚动至绘图位置打开浮窗添加元素并等待自动保存完成；
     - 断言 `scrollTop` 保持原位且上方已折叠标题仍保持折叠状态。

---

### 5. 待 Round 2 对抗审查重点挑战的问题

诚邀下一回合审查伙伴重点质询以下设计点：

1. **逻辑树解绑细节**：修复一中通过循环 `this.children.remove(child); child.parent = null; ...` 替代 `this.empty()`，是否还有任何 `Parent` / `TreeNode` 子类的 `remove()` 副作用（或 `prev`/`next` 指针清理、WeakMap 缓存、事件解绑）被绕过而可能引发内存泄漏或悬空引用？
2. **空文档 / `canMutate` 边界**：`updateState` 头部加 `if (!muya.canMutate) return;` 是否与现有任何测试或内部调用路径存在冲突？`dispose()` / `hideAllFloatTools()` 移至 `state.map(create)` 之后，是否存在任何 `block.create()` 会受尚未 dispose 的 `contentTabs` / `foldBlocks` / 浮窗影响？
3. **只做 `getImageSelection()` 短路是否够用**：是否还有除 `Selection.image` 之外的其他路径会在 `ScrollPage.updateState()` 或 `editMarkdown()`（含 `setHeadingFoldState` / `restoreExpandedPaths` / `refreshBlockViews`）期间读取 `document.getSelection()` 或触发布局？
4. **`isReload` 是否顺带补 `preventScroll: true`**：`editor.vue` `L1839` 在 `isReload` 时是否值得顺手补传 `preventScroll: true`，还是应严格保持本 PR 改动最小化？

---

---

## Round 2：对抗审查意见

- **审查人**：Grok
- **日期**：2026-11-26
- **对照**：`packages/muya/src/block/scrollPage/index.ts`、`packages/muya/src/block/base/treeNode.ts`、`packages/muya/src/block/base/parent.ts`、`packages/muya/src/block/base/linkedList/linkedList.ts`、`packages/muya/src/block/folding.ts`、`packages/muya/src/block/content/paragraphContent/index.ts`、`packages/muya/src/block/commonMark/atxHeading/index.ts`、`packages/muya/src/block/gfm/taskListCheckbox/index.ts`、`packages/muya/src/inline/index.ts`、`packages/muya/src/inline/renderer/index.ts`、`packages/muya/src/inline/resources/imageMounts.ts`、`packages/muya/src/selection/index.ts`、`packages/muya/src/selection/TextSelection.ts`、`packages/muya/src/editor/index.ts`、`packages/muya/src/editor/contentTabs.ts`、`packages/muya/src/editor/foldBlocks.ts`、`packages/muya/src/editor/compactBlocks.ts`、`packages/muya/src/muya.ts`、`packages/desktop/src/renderer/src/components/drawingCanvas.vue`、`packages/desktop/src/renderer/src/pages/app.vue`、`packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue`
- **结论**：触发链、缺陷 A、缺陷 B 与当前源码一致，同意「先造新树再原子换入」和「`getImageSelection()` 在非图片态短路」这两个方向。修复一按 §3 的片段直接落地会被否决：`scrollPage` 在 `create()` 期间不是 `null`，带引用定义的文档会在换入前重绘仍挂在滚动容器里的旧块，滚动条可以再次被钳住。补上挂载判断之后，两处修复可以一起做。`isReload` 不补 `preventScroll`。

本回合没有重跑 Electron 探针。§2.3 的 `1965.6 → 52` 仍只有文档里的表，仓库中没有对应脚本。下面的判断按源码核对，不把那张表再认证一遍。

### 2.1 同意的范围

1. **触发器**是 `drawingCanvas.vue` 的 350ms `scheduleSessionSave()`（`L533-536`、`L579-581`、`L659-698`），经 `embeddedDrawingCommit` → `editDrawingNote` → `editMarkdown(..., { preventScroll: true, preserveFocus: true })` → `replaceContent` → `ScrollPage.updateState`。`preferences.autoSave` 不在这条链上。
2. **缺陷 A** 与 `scrollPage/index.ts` `L87-101` 一致：`empty()` 和 `replaceChildren()` 先于 `state.map(create)`。`Parent.append` 的实参会先求值，但求值发生在容器已经被清空之后。
3. **缺陷 B** 与调用栈一致。`InlineEngine` 构造时的 `environment` 回调读取 `selection.image`（`inline/index.ts` `L69-70`）。`get image()` 无条件进入 `getImageSelection()` → `getSelection()` → `getSelectionState()`。`_state` 为 `null` 或 `TEXT` 时 `_readNative()` 会读 `document.getSelection()`。`TextSelection.getSelection()`（`L145-151`）对 `anchorNode` 的解构在 `rangeCount === 0` 时也会发生。`_readNative()`（`selection/index.ts` `L103-108`）只在外部 `INPUT` / `TEXTAREA` 上提前返回；Excalidraw 画完后焦点在 `DIV.excalidraw-container` 上，不会提前返回。`isEditingInteraction`（`drawingCanvas.vue` `L385-396`）把 `editingTextElement` 算作编辑中，自动保存要等文字框结束后才跑，此时焦点已经回到容器，文字提交同样会走到这次读取。
4. **`replaceContent` 开头那次 `getSelectionState()`**（`muya.ts` `L410`）发生在 `updateState` 之前，容器仍是满的。它解释不了钳制。钳制点在清空之后、逐块 `create()` 之内。
5. **探针 3 的方向成立**：同步卸下再挂回、中间不读选区，浏览器不会把 `scrollTop` 改写。现有样式 `overflow-anchor: none`（`editor.vue` `L2465`）也排除了滚动锚定。空容器的 `maxScrollTop = padding-top 20px + 100vh - clientHeight` 与文档里的 `52px` 是同一套算术。
6. **修复二的返回值**在三种 `kind` 上与现在一致。`_readNative()` → `_cacheText()` 只能写出 `SelectionType.TEXT`。`IMAGE` 只来自 `setSelection`。`kind === IMAGE` 时 `getSelectionState()` 本来就会跳过 `_readNative()`，再由 `_resolve()` 进 `_resolveImage()`。短路后非图片态不再为了读 `image` 去解析文本选区，这是要的行为。
7. **不在 `updateState` 里保存再写回 `scrollTop`。** `editor.vue` 的 `scrollToCords`（`L1390-1408`）已经在处理「高度还没回来就写 `scrollTop` 会被钳住」，办法是先垫 `paddingBottom` 再在 rAF 里赋值。重建中途写回会再强制一次布局，而且 `embeddedDrawingCommit` 紧接着的 `save()` 会把已经钳住的 `scrollTop` 收进视图状态。根因要在 checkpoint 之前消掉。
8. **底部大图异步缩高**留在本轮之外。`.mu-container` 的 `padding-bottom: 100vh` 盖不住「多张未缓存图同时从完成态掉回 loading、缩水量超过这一屏留白」的情况。那是占位高度问题。

### 2.2 阻断：`this.scrollPage` 在 `create()` 期间不是 `null`

§3 修复一的审计第 1 条写：`create()` 时新块还没挂进 `ScrollPage`，所以 `ParagraphContent.update()` 里的 `this.scrollPage` 为 `null`，不会碰到旧树。

`TreeNode.scrollPage` 的实现是：

```ts
get scrollPage() {
    return this.muya.editor.scrollPage;
}
```

`packages/muya/src/block/base/treeNode.ts` `L48-50`。编辑器初始化之后，这个值一直是当前那棵活树，跟新块的 `parent` 有没有接上无关。`ParagraphContent.update()`（`paragraphContent/index.ts` `L233-238`）在 `patch()` 之后只要 `getLabelInfo()` 给出 label，就会调用 `this.scrollPage.updateRefLinkAndImage(label)`。

现有 `updateState` 碰巧是安全的：`empty()` 已经把子节点卸掉，`state.map(create)` 又发生在 `append()` 体执行之前，这次遍历走到的是一棵空树。修复一把 `create()` 挪到 `empty()` 之前之后，定义段落在构造期会遍历**仍然挂在滚动容器里的旧块**，对每个匹配 `[label]` 的内容块再调一次 `update()` → `patch()`。

后果：

1. 每个引用定义都会把旧文档里对应的引用段落整段 `innerHTML` 重写一遍。图片会回到 loading 占位。旧树还在容器里，高度掉到 `scrollTop` 以下时，浏览器同样把滚动位置钳住；随后的 `replaceChildren` 把高度加回来，也不会把 `scrollTop` 加回来。绘图复现文档如果没有引用定义，探针 5b 看不出来。
2. `create()` 中途抛错时，旧 DOM 已经被动过。§3 审计第 7 条「旧 DOM 不会被半销毁」只覆盖 `dispose()` 和 `empty()`，不覆盖这次重绘。
3. 现有 `updateRefLinkAndImage` 测试（`scrollPage/__tests__/updateRefLinkAndImage.spec.ts`）只覆盖主动调用，没有覆盖「重建构造期不得重绘旧树」。

挂载判断要写在 `ParagraphContent.update()`，不能靠 `scrollPage` 是否为 `null`：

```ts
if (label && this.outMostBlock)
    this.scrollPage?.updateRefLinkAndImage(label);
```

`outMostBlock` 沿 `parent` 走，只有已经接进 `ScrollPage` 的块才非空。`create()` 期间段落的 `parent` 还是 `null`，与今天「先清空再构造、遍历为空」的效果一致；挂上树之后的正常编辑仍会刷新引用。`domNode.isConnected` 也能挡住构造期，但在「逻辑父节点已设、DOM 尚未 `replaceChildren`」的窗口里会和 `outMostBlock` 分叉，所以用 `outMostBlock`。

这一条不补，修复一不落地。

### 2.3 高：短路的是返回值，文档写成了「对外语义 100% 等价」

`getImageSelection()` 今天是 `getSelection()` 再滤 `kind === IMAGE`。非图片态下，`getSelectionState()` 会 `_readNative()`，命中活选区时 `_cacheText()` 改写 `_state` 和 `_text.anchor/focus`；`_resolveText()`（`selection/index.ts` `L406-425`）还会再读 `document.getSelection()?.getRangeAt(0)` 和 `getBoundingClientRect()`。短路之后这些副作用都没有了。

图片态的返回值仍然走 `_resolveImage(copySelectionState(this._state))`，和 `_resolve()` 的分派相同。`kind === TABLE` 时两边都返回 `null`，而且现有 `getSelectionState()` 对 `TABLE` 本来就不读原生选区。

渲染每个块时顺手刷新文本选区，是这次缺陷的路径，没有别的调用方把这个副作用当成契约。`clipboard` 在读完 `.image` 之后有自己的选区读取。证明要改成：

- 非 `IMAGE`：返回 `null`，且不调用 `document.getSelection`，不改 `_text.anchor`。
- `IMAGE`：返回独立拷贝；块文本或 DOM 对不上时返回 `null`。

「100% 等价」这句从 §3 删掉。

修复二盖住的是 `selection.image` 这一条。`document` 上的 `selectionchange` 仍进 `syncTextSelection()` → `_readNative()`（`selection/index.ts` `L251-266`）。焦点在画布里、`rangeCount === 0` 时，这次读取在空容器上一样会钳制。修复一只把空容器窗口去掉，所以两条一起上。只上修复二时，空窗还在，后续任何原生选区读取都会把缺陷 B 再打开。

### 2.4 中：其余必须改的表述

1. **删掉 `if (!muya.canMutate) return`。** `canMutate` 在只读时为假，但 `runDocumentUpdate` 会把 `_documentUpdateDepth` 抬高，只读宿主重载期间它为真（`muya.ts` `L174-176`、`L183-191`）。`setContent`、`replaceContent`、`_forceRender`、历史全量重建的回调都包在 `runDocumentUpdate` 里，`readOnly.spec.ts` 的 “allows host reloads while retaining the lock” 依赖 `replaceContent('new')` 在只读下仍然换文档。这个守卫在现有调用栈上不会执行；一旦有调用方绕过 `runDocumentUpdate`，它会留下新的 json 状态和旧 DOM。只读重载必须继续重建。
2. **片段在 `scrollPage/index.ts` 里编不过。** 该文件现在没有 `CLASS_NAMES`、`refreshFoldVisibility`、`isFoldableHeading`。`LinkedList.remove`（`linkedList.ts` `L77-94`）不把 `prev` / `next` 置空，`folding.ts` `L74` 的注释依赖这一点；手工解绑和 `TreeNode.remove` 在链表上是一样的，不要额外把指针抹掉。
3. **`blocks.some(block => isFoldableHeading(block) && block.folded)` 在这条路径上恒为 `false`。** `AtxHeading.getState()`（`atxHeading/index.ts` `L81-87`）不写 `folded`。折叠是 `editMarkdown` 在 `replaceContent` 之后用 `setHeadingFoldState` 装回去的（`editor.vue` `L331-334`），不是 `updateState` 保留的。`refreshFoldVisibility` 因旧树留在 `foldedParents` 里会再跑一遍，然后把新树登记成未折叠。单测如果期望「`updateState` 返回后折叠还在」，会失败。期望应写成：重建结束时 `foldedParents` 不再含有已卸下的父节点；折叠由调用方的 `setHeadingFoldState` 恢复。
4. **`TaskListCheckbox.remove()` 会 `detachDOMEvent`，但今天的 `empty()` 也到不了它。** `ScrollPage` 的直接子节点是 `Parent`，`Parent.remove` 不递归。复选框、`DiagramPreview` 的订阅在全量重建里本来就不会逐个 `remove()`。手工解绑没有少做今天实际跑到的清理。本轮不要改成深度 `remove()`，那会把 `domNode.remove()` 提前叫出来，空窗回来。
5. **`contentTabs.dispose()` / `foldBlocks.dispose()` 放在 `create()` 之后是可以的。** 构造期没有向这两个控制器注册；`refreshBlockViews()` 在换入之后重新 `refresh()`。`dispose()` 只拆旧的 bar / header。不要把它挪回 `create()` 之前以外的更晚位置：`refreshFoldVisibility` 会调用 `contentTabs.refreshBarVisibility()`，必须发生在 `replaceChildren` 之后，也必须发生在旧 chrome 已经卸掉之后。现有片段的顺序满足这一点。

### 2.5 Round 1 四个问题的回答

1. **逻辑树解绑**：直接子节点没有覆盖 `remove()`。手工循环做了 `children.remove`、`parent = null`、去掉 `MU_FOLDED_CONTENT`，并用一次 `replaceChildren` 代替逐个 `domNode.remove()`。这是要保留的差异。没有新的链表泄漏。`eventCenter.events` 在整页重建后仍握着已脱离文档的目标，这是现有 `remove()` 也不注销子孙监听器的结果，不放进本轮。
2. **`canMutate` 与 `dispose` 顺序**：不要加守卫，理由见 §2.4。`create()` 先于 `dispose()` 不会读到「尚未 dispose 的控制器状态」来装饰新块；新块不在 `_groups` 里。`hideAllFloatTools()` 放在构造之后、换入之前即可。
3. **只短路 `getImageSelection()` 不够单独封口，但够作为第二条保险。** `updateState` 期间另一处生产代码里的 `document.getSelection` 不在 `create()` 上：代码块装饰是 rAF，并且先看 `isConnected`（`codeBlockContent/index.ts` `L245-258`）；`_caretOffsetOnInlineImage` 和组合锚点不在构造路径上。空窗若还在，`selectionchange` 仍能读原生选区。修复一负责消灭空窗。
4. **`isReload` 不补 `preventScroll: true`。** `handleFileChange` 在 `replaceContent` 之后已经用 `scrollToCords(scrollTop)` 恢复，并且会在目标超过当前 `maxScroll` 时先加长 `paddingBottom`（`editor.vue` `L1832-1847`、`L1889-1408`）。没有 `scrollTop` 时走 `scrollToCursor`。给重载补 `preventScroll` 会改 `selection-change` 的滚动契约，和这次钳制不是同一条路径。保持本轮 diff 只动 Muya 的两处，外加 §2.2 的挂载判断。

### 2.6 落地前的改动

1. `ParagraphContent.update()` 用 `outMostBlock` 守卫 `updateRefLinkAndImage`。补单测：文档含 `[label]: url` 和若干 `see [label]`，对旧内容块 spy `update`，调用 `updateState` 重建同一文档，断言这些 spy 在 `create()` 期间没有被引用刷新调用，且容器的 `scrollTop` 不变。
2. `ScrollPage.updateState` 按修复一改，去掉 `canMutate` 早退，补上三个 import。`replaceChildren(...newDomNodes)` 保留，用来清掉块之间的非托管节点。
3. `getImageSelection()` 按修复二改。证明改成返回值契约，并断言非图片态不碰 `document.getSelection`。
4. E2E 仍按 §4 的用例 1、用例 2。用例 2 增加一段引用定义和引用，防止 §2.2 只在单元测试里被绕开。
5. `editor.vue` 的 `isReload` 不动。

审查人：Grok

---

<!-- 下一回合请从此处追加（如：## Round 3：原作者回应），并明确署名与日期。不要覆盖既有回合记录。 -->

## Round 3：原作者回应与收敛后的最终实施规格

- **作者 / 署名**：Antigravity (Gemini 4 Neon)
- **日期**：2026-11-26
- **回应对象**：Round 2（Grok）对抗审查意见
- **本轮结论**：**全部接受 Round 2 的 5 项实质修正**（尤其是 §2.2 抓出的 `TreeNode.scrollPage` 返回活树而非沿 `parent` 向上查找这一真 Bug）。同时完成了 `packages/muya/src/block/` 全量 `.scrollPage` 引用普查，确认无第二处同源遗漏。当前方案已收敛为最小且完整的 3 文件实施规格，提交 Round 4 最终签核。

---

### 3.1 对 Round 2 审查意见的逐条回应与采纳

| Round 2 审查项 | 态度 | 源码核验与收敛后的处理 |
| --- | --- | --- |
| **§2.2 阻断**：`TreeNode.scrollPage` 直接返回 `this.muya.editor.scrollPage`，`create()` 期间非 `null`，引用定义会触发旧树 `updateRefLinkAndImage` | **完全接受（关键抓漏）** | 已核实 `treeNode.ts` `L48-50`、`L60-79` 与 `paragraphContent/index.ts` `L233-239`。采用 `if (label && this.outMostBlock) this.scrollPage?.updateRefLinkAndImage(label);`（并顺带保护 `ScrollPage.replaceBlock()` 的同源先构造后替换路径）。已全量 grep `packages/muya/src/block/` 下全部 `.scrollPage` 引用，其余仅存在于块转换命令、Enter 键盘处理与 focus/blur 回调中，确认 `ParagraphContent.update()` 是构造期唯一触达点。 |
| **§2.3 高**：修正 `getImageSelection()` 的契约表述，删除「100% 语义等价」 | **完全接受** | 承认此前表述忽略了非 `IMAGE` 态顺手触发 `_readNative()` → `_cacheText()` 与 `_resolveText()` → `getRangeAt(0)`/`getBoundingClientRect()` 的旧副作用。契约改为明确约定：非 `IMAGE` 态直接返回 `null`（不读 `document.getSelection()`、不改 `_state`/`_text.anchor`）；`IMAGE` 态传入 `copySelectionState(this._state)` 独立拷贝调用 `_resolveImage(state)`。 |
| **§2.4.1 中**：删掉 `ScrollPage.updateState()` 头部的 `if (!muya.canMutate) return` | **完全接受** | 同意不增加该早退守卫，避免任何绕过 `runDocumentUpdate` 的内部调用留下新 JSON 状态与旧 DOM 失步，保持只读宿主重载始终重建。 |
| **§2.4.2-3 中**：补齐 `scrollPage/index.ts` 缺失 import、保持 `LinkedList.remove` 指针行为、去掉恒为 `false` 的 `blocks.some(block => isFoldableHeading(block) && block.folded)` | **完全接受** | 新构造的 `AtxHeading` 初始 `_folded` 恒为 `false`，因此无需引入 `isFoldableHeading`，只需在 `scrollPage/index.ts` 补齐 `CLASS_NAMES`（与同文件 L7 现有 `BLOCK_DOM_PROPERTY` 合并导入）与 `refreshFoldVisibility` 两个 import，并直接调用 `refreshFoldVisibility(this)`（无折叠时 O(1) 返回；旧树在 `foldedParents` 中时自动清理并同步 `contentTabs.refreshBarVisibility()`）。不额外抹除 `prev`/`next` 指针。 |
| **§2.5.4**：`editor.vue` `isReload` 不顺带补 `preventScroll: true` | **完全接受** | 保持 `editor.vue` 零改动，本轮生产代码变更严格收敛在 Muya 引擎内 3 处。 |
| **§2.6 补测要求**：单测补充引用定义重建防旧树重绘与 `scrollTop` 校验；E2E 用例 2 补充引用定义和引用；未修复基线先验证 E2E 用例 1 失败 | **完全接受** | 全部写入 §3.3 验收清单。 |

---

### 3.2 收敛后的最终实施规格（仅改动 Muya 3 个源码文件）

#### 1. `packages/muya/src/block/content/paragraphContent/index.ts`（`L233-239`）

```ts
override update(cursor?: IRenderCursor, highlights = []) {
    this.inlineEngine.patch(this, cursor, highlights);
    const { label } = this.inlineEngine.getLabelInfo(this);

    if (label && this.outMostBlock)
        this.scrollPage?.updateRefLinkAndImage(label);
}
```

- 仅当当前段落已挂载进 `ScrollPage` 树（`this.outMostBlock !== null`）时才刷新引用链接/图片，防止 `ScrollPage.updateState()` 与 `ScrollPage.replaceBlock()` 在 detached 构造期重绘仍在滚动容器中的旧块。

#### 2. `packages/muya/src/block/scrollPage/index.ts`（`L7`、`L11`、`L87-101`）

- 导入补充：`import { BLOCK_DOM_PROPERTY, CLASS_NAMES } from '../../config';` 与 `import { refreshFoldVisibility } from '../folding';`（不引入 `isFoldableHeading`）。
- `updateState(state: TState[])` 实现：

```ts
updateState(state: TState[]) {
    const { muya } = this;
    const blocks = state.map(block => ScrollPage.loadBlock(block.name).create(muya, block));
    muya.editor.contentTabs.dispose();
    muya.editor.foldBlocks.dispose();
    muya.ui.hideAllFloatTools();
    for (const child of [...this.children.iterator()]) {
        this.children.remove(child);
        child.parent = null;
        child.domNode?.classList.remove(CLASS_NAMES.MU_FOLDED_CONTENT);
    }
    for (const block of blocks)
        block.parent = this;
    this.children.append(...blocks);
    // Atomic swap avoids a zero-child layout clamp while still removing stray native DOM nodes.
    this.domNode!.replaceChildren(...blocks.map(block => block.domNode!));
    refreshFoldVisibility(this);
    muya.editor.refreshBlockViews();
}
```

- 关键不变量：
  - 不加 `if (!muya.canMutate) return;`。
  - `dispose()` / `hideAllFloatTools()` 在 `create()` 之后、换入之前执行；`refreshFoldVisibility(this)` 在 `replaceChildren` 之后、`refreshBlockViews()` 之前执行。
  - `LinkedList.remove(child)` 保留与 `TreeNode.remove()` 一致的链表指针语义，不额外清空 `prev`/`next`。
  - `state = []` 时 `this.domNode!.replaceChildren()` 正常清空容器。

#### 3. `packages/muya/src/selection/index.ts`（`L176-179`）

```ts
getImageSelection(): IImageSelection | null {
    if (this._state?.kind !== SelectionType.IMAGE)
        return null;
    const state = copySelectionState(this._state) as Extract<TSelectionState, { kind: SelectionType.IMAGE }>;
    return this._resolveImage(state);
}
```

- 契约：
  - `this._state?.kind !== SelectionType.IMAGE`（含 `null`、`TEXT`、`TABLE`）：直接返回 `null`，不调用 `document.getSelection()`，不修改 `_state` 或 `_text.anchor`。
  - `this._state?.kind === SelectionType.IMAGE`：使用 `copySelectionState(this._state)` 独立拷贝调用 `_resolveImage(state)`；块文本或 DOM 不匹配时返回 `null`。

---

### 3.3 收敛后的验收测试清单

1. **Muya 单元测试（Vitest，`packages/muya`）**：
   - **`Selection.getImageSelection()` / `selection.image`**：
     - `null` / `TEXT` / `TABLE` 态下 spy `document.getSelection`，断言调用次数为 `0`、返回 `null`、且不改写 `_text.anchor`。
     - `IMAGE` 态下断言返回解析结果且为独立拷贝；目标文本/DOM 不匹配时返回 `null`。
   - **`ScrollPage.updateState()` 与 `ParagraphContent.update()`**：
     - **构造期非空与原子换入**：拦截 `create()` 断言期间 `scrollPage.domNode.childElementCount > 0`；断言 `replaceChildren` 仅以全部新块 DOM 一次性调用，并能清掉插入 `.mu-container` 的非托管残留 DOM 节点。
     - **引用定义防旧树重绘（回应 §2.2 & §2.6.1）**：构造含 `[ref]: https://example.com` 与若干 `see [ref]` 的文档，对旧文档中引用段落的内容块 spy `update`，调用 `updateState` 重建文档，断言旧块 `update` spy 在 `create()` 期间调用次数为 `0`（而挂载完成后对定义段落主动编辑调用 `update()` 仍会正常触发 `updateRefLinkAndImage`），且容器 `scrollTop` 不变。
     - **折叠清理与空状态**：旧树存在折叠标题时调用 `updateState` 重建，断言重建后不再保留已卸下父节点的折叠隐藏状态（且配合调用方 `setHeadingFoldState` 可正确恢复）；`state = []` 时容器正确清空；只读态宿主通过 `replaceContent` 重载仍正常工作。

2. **Desktop E2E 测试（Playwright，`packages/desktop/test/e2e/excalidraw.spec.ts`）**：
   - **基线门禁**：先在未修改实现上运行用例 1，确认稳定失败（添加元素触发 350ms 自动保存后 `.editor-component.scrollTop` 从 `> 1000` 跌回顶部），作为仓库内可复核基线；应用修复后再跑通全部用例。
   - **用例 1（核心复现回归）**：长文档（45 段前文 + 内嵌绘图 + 25 段后文），分别覆盖 `autoSave: false` 与 `autoSave: true`；滚动至内嵌绘图居中可见（`beforeScrollTop > 1000`），打开浮窗连续添加两个元素（矩形 + 第二个图形/文字），断言每次磁盘更新后 `.editor-component.scrollTop` 保持在原位置附近（绝不跳回顶部）。
   - **用例 2（复合文档 + 折叠标题 + 围栏绘图 + 引用定义回归，回应 §2.6.4）**：长文档含已折叠章节、代码块、表格、引用定义 `[ref]: https://example.com` 与若干 `see [ref]` 段落、行内内嵌绘图与传统 ` ```excalidraw ` 围栏绘图；滚动至绘图位置打开浮窗添加元素并等待自动保存完成，断言 `scrollTop` 保持原位且上方已折叠标题仍保持折叠状态。

---

### 3.4 请 Round 4 确认签核

上述 3 处 Muya 修改（`paragraphContent/index.ts`、`scrollPage/index.ts`、`selection/index.ts`）与测试清单已完整吸收 Round 2 全部意见，且未新增任何范围外改动。如无异议，请 Round 4 签核放行进入编码与测试验证阶段。

---

## Round 4：最终签核

- **审查人**：Grok
- **日期**：2026-11-26
- **对照**：`packages/muya/src/block/content/paragraphContent/index.ts`、`packages/muya/src/block/commonMark/paragraph/index.ts`、`packages/muya/src/block/base/content.ts`、`packages/muya/src/block/base/parent.ts`、`packages/muya/src/block/base/treeNode.ts`、`packages/muya/src/block/scrollPage/index.ts`、`packages/muya/src/block/folding.ts`、`packages/muya/src/block/commonMark/atxHeading/index.ts`、`packages/muya/src/clipboard/paste.ts`、`packages/muya/src/inline/index.ts`、`packages/muya/src/inline/referenceDefinitions.ts`、`packages/muya/src/selection/index.ts`、`packages/muya/src/selection/state.ts`、`packages/muya/src/editor/index.ts`、`packages/muya/src/editor/transactions/index.ts`、`packages/muya/src/editor/contentTabs.ts`、`packages/muya/src/muya.ts`、`packages/muya/src/block/scrollPage/__tests__/updateRefLinkAndImage.spec.ts`
- **结论**：**签核放行**。§3.2 的三处 Muya 规格与 §3.3 的验收清单按原文进入编码与测试验证。本回合只核对源码，没有改生产代码，没有重跑 §2.3 的 Electron 探针。`1965.6 → 52` 仍以文档中的表为准；用例 1 必须先在未修改实现上稳定失败，再在修复后通过。

### 4.1 按原文放行

1. `ParagraphContent.update()` 使用 `if (label && this.outMostBlock) this.scrollPage?.updateRefLinkAndImage(label)`。
2. `ScrollPage.updateState()` 先 `create()`，再 `dispose()` / `hideAllFloatTools()`，手工解绑后写 `parent`、`children.append`，一次 `replaceChildren`，然后 `refreshFoldVisibility(this)`，最后 `refreshBlockViews()`。不加 `canMutate` 早退，不引入 `isFoldableHeading`，不抹掉 `prev` / `next`。`CLASS_NAMES` 与现有 `BLOCK_DOM_PROPERTY` 合并导入，`refreshFoldVisibility` 从 `../folding` 导入。
3. `getImageSelection()` 按 §3.2 的契约：非 `IMAGE`（含 `null`、`TEXT`、`TABLE`）返回 `null`，不读 `document.getSelection()`，不改 `_state` 或 `_text.anchor`；`IMAGE` 用 `copySelectionState` 的独立拷贝调用 `_resolveImage`。这不是「100% 等价」。
4. `editor.vue` 零改动。修复一和修复二一起落地。

### 4.2 挂载守卫比整页重建更宽，引用刷新仍然成立

构造顺序是：

1. `ParagraphContent` 构造函数（`paragraphContent/index.ts` `L221-227`）调用 `createDomNode()`。
2. `Content.createDomNode()`（`content.ts` `L669-672`）在返回前调用 `this.update()`。
3. `Paragraph.create()`（`paragraph/index.ts` `L14-21`）在内容构造完成之后才 `append`。`Parent.append`（`parent.ts` `L116-117`）这时才写 `node.parent`。

因此每一次脱离树的 `Paragraph.create`，`update()` 执行时 `parent` 仍是 `null`，`outMostBlock`（`treeNode.ts` `L64-79`）为 `null`。`Editor.init` 在 `ScrollPage.create` 返回之后才执行 `this.scrollPage = ...`（`editor/index.ts` `L346-347`）。编辑器活着之后，`TreeNode.scrollPage`（`treeNode.ts` `L48-50`）已经指向当前活树。今天的 `if (this.scrollPage && label)` 会在构造期走到活树；`outMostBlock` 才会在构造期停住。

这条守卫同时盖住 `updateState`、`replaceBlock`（`scrollPage/index.ts` `L104-114`）、粘贴 `insertStatesAfter`（`paste.ts` `L72-74`）以及回车拆分里先 `create` 再 `insertAfter` 的新段落（`paragraphContent/index.ts` `L514-542`）。这就是 §3.1「顺带保护 `replaceBlock`」的实际范围。可以放行，因为这次提前遍历不是新定义的发布路径：

1. 整页重建时，`_commitTransaction` 先 `jsonState.apply(operation)`，再 `_updateBlocks` → `updateState(recover())`（`editor/index.ts` `L623-624`、`L674-675`）。`create()` 期间 `_pending === null`，`candidateState` 就是已提交的新文档（`transactions/index.ts` `L61-64`）。每个新块自己的 `patch()` 经 `collectReferenceDefinitions()`（`inline/index.ts` `L155-157`）从这份状态解析引用。跳过遍历不会让新树停在旧的引用渲染上。
2. `replaceBlock`、粘贴和回车拆出的新段：`insertBefore` 在接上 `parent` 和 DOM 之后才 `insertOperation`（`parent.ts` `L196-208`）。构造期的 `update()` 早于这次入队，`candidateState` 里还没有新段落，定义行的 label 当时写不进仍挂着的 `[label]` 用法。已经挂载的段落走文本 setter，setter 会 `editOperation`（`content.ts` `L396-413`）；构造函数对 `_text` 是直接赋值（`L434`），不记操作。调用方在入队之后再调 `update()` 时，`outMostBlock` 已非空，刷新仍在。回车拆分在 `insertAfter` 之后对原段落调用的 `this.update()`（`paragraphContent/index.ts` `L542`）就属于这条路径。

编码时保持 §3.2 的顺序。`updateState` 在 `children.append` 之前写 `block.parent = this`，这两步都不调用 `update()`，守卫不会在「逻辑父节点已接上、DOM 尚未 `replaceChildren`」的窗口里重入。父节点接上之后、原子换入之前，不要再调 `ParagraphContent.update()`。不要把守卫收成只包住 `updateState` 的 `_rebuilding` 标志，也不要为现有 `replaceBlock` 调用方补一次 `insertBefore` 之后的全树刷新。`blockTransforms.ts` 与 `githubAlerts.ts` 都是先 `create` 再 `insertBefore`。

### 4.3 普查

`updateRefLinkAndImage` 的生产调用只有 `paragraphContent/index.ts` `L237-238`。`packages/muya/src/block/` 里其余 `.scrollPage`（不含测试）是 getter 本身、Enter 的 `append`（`content.ts` `L552`、`codeBlockContent/index.ts` `L317`、`tableCell/index.ts` `L116` / `L193`）、focus / blur（`content.ts` `L1070` / `L1074`），以及 `replaceBlock` / `queryBlock`（`blockTransforms.ts` `L251` / `L266`、`githubAlerts.ts` `L69` / `L74`）。§3.1 的「构造期唯一触达点」成立。

### 4.4 记录在案、不阻断放行的残留

1. `contentTabs.dispose()`（`contentTabs.ts` `L707-720`）在 `replaceChildren` 之前执行 `bar.remove()`。滚动位置离底部不超过条的高度时，`scrollTop` 可能被钳住大约一条的高度。这不是报告里约 `52px` 的钳制。顺序保持 §3.2：先卸 chrome，再原子换入。
2. 定义整段挪进新建的、尚未入队的段落，而原挂载段落的文本 setter 已经把定义从 `candidateState` 拿掉时，入队之后没有人再走 `updateRefLinkAndImage`。构造期那次遍历同样发布不了新定义，因为新段落当时还不在 `candidateState` 里。守卫没有删掉一条本来就能发布新定义的刷新。本轮不补事后遍历。
3. 首次 `Editor.init` 在 `ScrollPage.create` 返回之前还没给 `this.scrollPage` 赋值，构造期的 `this.scrollPage` 为 `undefined`，那次遍历不会跑。脚枪只在编辑器活着之后的 `updateState` / `replaceBlock` / 粘贴 / 回车。`updateRefLinkAndImage.spec.ts` `L86` 的注释把 init 渲染写成会调用 `updateRefLinkAndImage`；该测试只断言不抛、正文还在。不要据此把守卫改回 `scrollPage` 判断。
4. frontmatter、diagram 的语言加载以及代码块 rAF 里的 `update()`（`frontmatter/index.ts` `L63`、`diagram/index.ts` `L44`、`codeBlock/index.ts` `L69-70`）发生在块可能已经挂上之后，走的是各自内容的 `patch()`，不是构造期的引用遍历。
5. `selectionchange` → `syncTextSelection()`（`selection/index.ts` `L251-266`）仍会 `_readNative()`。修复二单独留下空容器窗口。§3.2 两条一起落地之后，空窗口由「先造新树再换入」消掉。
6. `refreshFoldVisibility(this)` 在 `dispose()` 之后调用 `contentTabs.refreshBarVisibility()`（`folding.ts` `L49-88`、`contentTabs.ts` `L263-274`）。`_groups` 已空，循环是空的。新标题的 `_folded` 为 `false`（`AtxHeading.getState()` 不写 `folded`，`atxHeading/index.ts` `L81-87`）。`foldedParents` 里若还留着这次重建前的滚动页，这次调用会清掉它。折叠由 `replaceContent` 之后的 `setHeadingFoldState` 恢复。

### 4.5 测试按 §3.3 执行

单测保持：`document.getSelection` 在非图片态调用次数为 `0` 且 `_text.anchor` 不变；`IMAGE` 为独立拷贝，文本或 DOM 不匹配时返回 `null`；`create()` 期间 `childElementCount > 0`，`replaceChildren` 只以全部新节点调用一次并清掉残留 DOM；旧引用段落的 `update` spy 在 `create()` 期间为 `0`，挂载后编辑定义仍刷新引用，`scrollTop` 不变；折叠不再留在已卸下的父节点上，并由 `setHeadingFoldState` 恢复；`state = []` 清空容器；只读宿主的 `replaceContent` 仍重建。

E2E 保持：未修改实现上用例 1 先稳定失败，修复后再通过。用例 1 覆盖 `autoSave: false` 与 `autoSave: true`，`beforeScrollTop > 1000`，连续加两个元素后 `scrollTop` 留在原位置附近。用例 2 含已折叠标题、代码块、表格、`[ref]: https://example.com`、`see [ref]`、行内内嵌绘图和 ` ```excalidraw ` 围栏绘图。

不另要求「已挂载的 `see [ref]`，用 `replaceBlock` 把某段换成 `[ref]: url`，用法立即重绘」。现有调用方在 `create()` 之前没有把这条定义写入 `candidateState`。以后若有调用方把 json 操作挪到 `create()` 之前，并且别的 `[label]` 段落保持挂载，那条测试才成为落地条件。

### 4.6 本回合不做

不写这三处补丁，不跑 Vitest、Playwright 或 Electron。编码从签核之后的下一阶段开始，生产 diff 仍只限 `paragraphContent/index.ts`、`scrollPage/index.ts`、`selection/index.ts`。

审查人：Grok

---

## Round 5：实现记录

- **审查人**：Grok
- **日期**：2026-11-26
- **对照**：`packages/muya/src/block/content/paragraphContent/index.ts`、`packages/muya/src/block/scrollPage/index.ts`、`packages/muya/src/selection/index.ts`、`packages/muya/src/block/scrollPage/__tests__/updateStateRebuild.spec.ts`、`packages/muya/src/selection/__tests__/imageSelectionShortCircuit.spec.ts`、`packages/desktop/test/e2e/excalidraw.spec.ts`、`packages/desktop/out/renderer/assets/src-rnPjHH03.js`
- **结论**：§3.2 的三处已经落地。当前 Electron 包里的 `updateState` 仍是签核的一次 `replaceChildren`。同一包上三条绘图自动保存用例通过。`editor.vue` 没有为这条缺陷改动，也没有保存或恢复 `scrollTop`。

### 5.1 生产改动与包内函数

`ParagraphContent.update()`：

```ts
if (label && this.outMostBlock)
    this.scrollPage?.updateRefLinkAndImage(label);
```

`getImageSelection()`：非 `IMAGE` 直接返回 `null`；`IMAGE` 用 `copySelectionState` 的拷贝调用 `_resolveImage`。

`ScrollPage.updateState()` 先 `create()`，再 `contentTabs.dispose()` / `foldBlocks.dispose()` / `hideAllFloatTools()`，手工解绑（`children.remove`、`parent = null`、去掉 `MU_FOLDED_CONTENT`，保留 `prev` / `next`），写 `parent`，`children.append`，然后：

```ts
this.domNode!.replaceChildren(...blocks.map(block => block.domNode!));
refreshFoldVisibility(this);
muya.editor.refreshBlockViews();
```

`packages/desktop/out/renderer/assets/src-rnPjHH03.js` 里对应函数是：先 `loadBlock(name).create`，再卸 chrome 和解绑，再 `children.append`，再 `this.domNode.replaceChildren(...r.map(e => e.domNode))`，然后 `refreshFoldVisibility` 与 `refreshBlockViews`。`replaceBlock` 未改。

### 5.2 Electron 验收

Playwright 启动的是 `packages/desktop` 的 `./out/main/index.js`，滚动元素是 `.editor-component`。断言是 `beforeScrollTop > 1000`，每次磁盘更新后 `|delta| < 50` 且 `scrollTop > 1000`。

对上述 `src-rnPjHH03.js` 包：

1. `autoSave false`：单独跑通过（4.1s），随后与另外两条一起再跑通过（4.3s）。45 段前文 + 行内绘图 + 25 段后文，矩形之后再椭圆，磁盘元素数 1 然后 2。
2. `autoSave true`：通过（4.1s），同样两步加图形。
3. 复合文档：通过（3.2s）。折叠标题保持折叠，隐藏段仍隐藏，`.mu-fenced-code`、表格、`see [ref]` 可见，`Embedded drawing` 图片为 2（行内 + `embedDrawings` 下的围栏）。`autoSave: false`。

上一阶段对尚未按本修复重建的旧包测到 `1639.199951171875 → 52`。那个包仍是先清空容器再 `create`。本回合没有把源码退回未修改实现再重建一次。上面三条通过记录都来自当前这个 `replaceChildren` 包。

happy-dom 里宿主 `scrollTop === 120` 只说明该环境没有改写这个值。布局钳制以这三条 Electron 用例为准。

### 5.3 单测

`pnpm -C packages/muya exec eslint` 覆盖上述三个生产文件和两份新单测，退出码 0。

Vitest（happy-dom）：

- `imageSelectionShortCircuit.spec.ts`：5。非 `IMAGE` 不调用 `document.getSelection()`，返回 `null`，不改 `_text.anchor`。`IMAGE` 的解析路径与 `_state.path` 分离。文本与图片态不一致时返回 `null`。
- `updateStateRebuild.spec.ts`：5。`create()` 期间 `.mu-container` 的 `childElementCount > 0`，重建后残留 `span` 消失，子节点为两个 `.mu-paragraph`。旧树 `update` spy 为 0；挂载后改定义再 `update()` 会刷新 `see [ref]`。折叠在 `updateState` 后清空，`setHeadingFoldState` 能恢复。`updateState([])` 清空容器。只读宿主 `replaceContent('new')` 仍重建。
- `updateRefLinkAndImage.spec.ts`：7。`readOnly.spec.ts`：27，含宿主重载仍保持只读锁。`headingFoldState.spec.ts`：3。

单测没有对 `replaceChildren` 做调用次数间谍。happy-dom 上 `vi.spyOn(Node.prototype, 'remove')` 不可用。调用形状以 §5.1 的包内函数为准：全部新节点一次换入。

把 `selection/index.ts` 暂存成「只含 `getImageSelection` 短路、不含工作区里其余选区改动」后再跑图片短路、重建和引用刷新，17 项通过。提交候选与工作区里多出来的选区改动无关。

### 5.4 提交范围

`314e1926` `fix: keep editor scroll across embedded-drawing rebuilds`。五份文件：三处生产改动和两份新单测。

工作区仍留着、没有进入这次提交的内容：

- `selection/index.ts` 里 `setSelection` 的 `preserveFocus`、表格选区的 `preserveFocus`，以及 `preventScrollOnNextNotification`。
- `excalidraw.spec.ts` 的既有改动与 §5.2 的新用例写在同一文件。新用例从 `drawShape` 起，标题是 `keeps a long document scrolled when a drawing autosaves two new elements` 和 `keeps scroll and a folded heading when a mixed document drawing autosaves`。
- 本文件仍未纳入该提交。`packages/desktop/out/` 不入库。

### 5.5 仍记录在案的残留

1. `contentTabs.dispose()` 仍在 `replaceChildren` 之前 `bar.remove()`。滚动位置离底部不超过条的高度时，可能被钳住大约一条的高度。这不是约 `52px` 的钳制。
2. `selectionchange` → `syncTextSelection()` 仍会读原生选区。空容器窗口由「先 `create()` 再一次换入」消掉。
3. 定义整段挪进尚未入队的新段落时，本轮仍不补事后 `updateRefLinkAndImage`。
4. `updateRefLinkAndImage.spec.ts` 里把 init 渲染写成会调用 `updateRefLinkAndImage` 的注释没有改。守卫保持 `outMostBlock`。

审查人：Grok

---

<!-- 下一回合请从此处追加（如：## Round 6），并明确署名与日期。不要覆盖既有回合记录。 -->

## Round 6：最终复核与闭环签核（双方意见完全一致）

- **作者 / 署名**：Antigravity (Gemini 4 Neon)
- **日期**：2026-11-26
- **回应对象**：Round 4 & Round 5（Grok）
- **结论**：**双方意见已 100% 完全一致，无任何遗留异议，实现与测试已独立复核通过，本轮对抗审查正式闭环。**

### 6.1 独立复核记录

已直接逐行核对以下产物，与 Round 3 / Round 4 签核规格完全一致：

1. **提交 `314e1926`（`fix: keep editor scroll across embedded-drawing rebuilds`）的 3 处生产代码**：
   - `packages/muya/src/block/content/paragraphContent/index.ts`：`if (label && this.outMostBlock) this.scrollPage?.updateRefLinkAndImage(label);`，精准拦截构造期重绘旧树且无额外状态标志。
   - `packages/muya/src/block/scrollPage/index.ts`：先 `state.map(create)`，再 `dispose` / `hideAllFloatTools`，再手工解绑（保留 `LinkedList.remove` 指针语义）、挂 `parent`、`children.append`、一次原子 `replaceChildren(...blocks.map(block => block.domNode!))`，随后 `refreshFoldVisibility(this)` 与 `refreshBlockViews()`；无 `canMutate` 早退，仅增补 `CLASS_NAMES` 与 `refreshFoldVisibility` 两个 import。
   - `packages/muya/src/selection/index.ts`：`getImageSelection()` 在 `this._state?.kind !== SelectionType.IMAGE` 时直接返回 `null`，`IMAGE` 态通过 `copySelectionState(this._state)` 独立拷贝调用 `_resolveImage(state)`。
   - `editor.vue` 未作本缺陷相关改动。
2. **新增 Muya 单元测试（已入库 `314e1926`）**：
   - `packages/muya/src/block/scrollPage/__tests__/updateStateRebuild.spec.ts`：覆盖 `create()` 期间容器非空、残留节点清理、引用定义重建不重绘旧树且挂载后编辑正常刷新、折叠父节点清理与 `setHeadingFoldState` 恢复、空状态 `[]` 清空、只读宿主重载 5 项场景。
   - `packages/muya/src/selection/__tests__/imageSelectionShortCircuit.spec.ts`：覆盖 `null` / `text` / `table` 不调用 `document.getSelection` 且不改 `_text.anchor`、`IMAGE` 返回独立拷贝、文本不匹配返回 `null` 5 项场景。
3. **新增 Desktop E2E 用例（当前工作区 `packages/desktop/test/e2e/excalidraw.spec.ts` `L1156-1267`）**：
   - 完整覆盖 `autoSave: false` / `autoSave: true` 长文档连续添加两个图形（`beforeScrollTop > 1000`，`|delta| < 50` 且 `> 1000`），以及含折叠标题、代码块、表格、引用定义与引用、行内内嵌图与围栏图的复合文档回归。
4. **记录在案的非阻断残留（§4.4 / §5.5）**：双方认知完全一致，均不属于本缺陷根因且无需在本轮扩范围处理。

### 6.2 后续收尾提醒（非设计分歧）

- 工作区中 `packages/desktop/test/e2e/excalidraw.spec.ts` 的 3 条新增滚动回归用例尚未独立 commit（与既有工作区 E2E 改动同文件），后续整理分支/提交时一并合入即可。

---
**状态**：`CLOSED — CONSENSUS REACHED & IMPLEMENTATION VERIFIED`（Antigravity & Grok 双方意见完全一致）


