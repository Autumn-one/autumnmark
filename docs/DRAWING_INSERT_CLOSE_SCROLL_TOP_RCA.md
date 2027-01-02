# 底部插入绘图并绘制后关闭浮窗导致滚动条跳回顶部 — 根因分析与修复方案

> 本文档用于多轮对抗审查与方案收敛。各参与方请按回合在文末追加章节并明确署名，不覆盖既有回合记录。

---

## Round 1：根因分析与修复方案提案

- **作者 / 署名**：Antigravity (Gemini 4 Neon)
- **日期**：2026-11-27
- **状态**：待对抗审查（Round 2）

---

### 1. 问题现象与与前序缺陷的边界区分

在文档 `docs/examples/editor-appearance-showcase.md`（使用最新构建版本）中：
1. 文档没有任何绘图时，在最底部插入内嵌绘图，打开绘图浮窗后**随便画一个图形**再点击关闭（`×`），文档滚动条会**瞬间跳回文档最顶部**（实测在 `770px` 高视口中，`scrollTop` 从 `2162px` / `2302px` 直接跳变至 `63px`）。
2. 在末尾连续插入绘图，或者在末尾多个绘图之间插入文字后再插入绘图、绘制并关闭，**每一次都会跳回顶部**。
3. 用户同时观察到一个看似反直觉的现象：在文档上方存在非连续绘图（如文档中间已有绘图）时，某些操作序列下却没有跳。

> **与前序已修复缺陷的精确区分（不是旧 Bug 复发，而是全新链路）**：
> - 前序 `docs/EMBEDDED_DRAWING_SCROLL_TOP_RCA.md`（提交 `314e1926`）解决的是**浮窗打开期间 350ms 自动保存触发 `ScrollPage.updateState()` 清空活 DOM + 读取原生 `Selection` 导致的 Blink 布局钳制（Scroll Clamping）**；
> - 前序 `docs/DRAWING_MODAL_AUTOSAVE_JITTER_RCA.md` 解决的是**浮窗打开期间自动保存整页重建 / Loading 塌陷引起的背景晃动**；
> - **本次缺陷完全发生在浮窗关闭瞬间（`AFTER_DRAW` 阶段 `scrollTop` 仍稳定停在 `2162px` / `2302px`），且并非浏览器布局钳制，而是显式 JS 写入 `container.scrollTop = 63`**——由 **`ElFocusTrap` 关窗还焦 → Chromium `contenteditable` 空选区合成顶部 `blk#0:0` 光标 → Muya `syncTextSelection` 盲信覆盖逻辑选区 → `editor.vue` 自动滚向光标** 这一完整 5 步链条触发。

---

### 2. 完整根因链（源码定位 + Electron 45 真实运行时实证）

本缺陷由 **5 个必要条件串联触发（C1 ∧ C2 ∧ C3 ∧ C4 ∧ C5）**：

```text
用户滚动至文档底部，光标位于正文段落（如 blk#35），通过 /excalidraw、Ctrl+Shift+A 或编辑器右键插入绘图
  │
  ▼
[C1] 浮窗打开前 document.activeElement === DIV.editor-component (contenteditable="true")
     - insertNoteDrawing() -> editDrawingNote() -> editMarkdown(..., { preventScroll: true, preserveFocus: true })
       保持焦点留在 DIV.editor-component（未 blur）。
     - app.vue L48-66 挂载 <el-dialog v-if="drawingDialog">。
     - Element Plus ElFocusTrap.startTrap() (focus-trap.vue L141-142) 记录：
       lastFocusBeforeTrapped = DIV.editor-component。
  │
  ▼
[C2] 用户在 Excalidraw 画布中“随便画一个东西” -> 清空浏览器原生 DOM Selection
     - 画布指针交互（点击工具栏/在 canvas 上拖拽绘制）导致浏览器原生选区被清空：
       document.getSelection().rangeCount: 1 -> 0，anchorNode === null。
     - 此时 350ms 自动保存走 updateEmbeddedDrawing() 原地更新，背景文档 scrollTop 保持 2162 / 2302 纹丝不动。
  │
  ▼
[C3] 用户点击浮窗右上角 × 按钮（.el-dialog__headerbtn）关闭浮窗
     - 点击 × 按钮使 document.activeElement 落在 trapContainer 内部（trapContainer.contains(activeElement) === true）。
     - closeDrawingDialog() 将 drawingDialog.value = null，卸载 <el-dialog>。
     - ElFocusTrap onBeforeUnmount() -> stopTrap() (focus-trap.vue L169)：
       满足 trapContainer.contains(document.activeElement) === true，执行：
       tryFocus(lastFocusBeforeTrapped) -> focusElement(DIV.editor-component, { preventScroll: true })
       (focus-trap/src/utils.mjs L41, utils/dom/aria.mjs L68)。
  │
  ▼
[C4] Chromium 对“空原生选区的 contenteditable 根”调用 focus({ preventScroll: true }) 的致命副作用
     - { preventScroll: true } 仅阻止浏览器对元素框本身做直接滚动；
     - 但因为 DIV.editor-component 是 contenteditable="true" 且此时 document.getSelection().rangeCount === 0，
       Blink 在派发 DOM focus 事件之前，就【同步合成】了一个新的折叠选区，落在整个文档最开头的可编辑文本节点：
       anchorNode = #text("#") @ h1 > span.mu-header-content [blk#0]，anchorOffset = 0！
     - 并排队派发 document 'selectionchange' 事件。
     - Muya 在 muya.ts L244-247 的 domNode 'focus' 监听仅转发 eventCenter.emit('focus')，
       完全没有把 Muya 仍持有的真实逻辑选区（blk#35）恢复回原生 DOM。
  │
  ▼
[C5] Muya 盲信合成的 blk#0:0 并派发无 preventScroll 的 selection-change，editor.vue 将滚动条直接拉回顶部
     - Selection 构造函数监听 document 'selectionchange' (packages/muya/src/selection/index.ts L59)
       -> syncTextSelection() (L253-269)
       -> _readNative() 读到 Blink 合成的 blk#0:0
       -> _cacheText(live) 用 blk#0:0 覆写 Muya 的有效逻辑选区 this._state！
       -> notify(false, true) -> 下一帧 flush() 派发 muya 'selection-change'（此时 preventScroll 为 false！）。
     - editor.vue L2358-2394 收到 'selection-change'：
       - selection.kind === TEXT && isCollapsed -> followCaret = true；
       - coords.y 为文档顶部 H1 相对视口的纵坐标（例如 y ≈ -2099px < 100）；
       - 命中 L2390-2394：
         else if (followCaret && y < 100) {
           animatedScrollTo(container, container.scrollTop + (y - 100), 0)
         }
       - 直接同步执行 container.scrollTop = 63（文档最顶部）！
```

---

#### 2.1 源码逐行定位

1. **浮窗挂载与关闭（`packages/desktop/src/renderer/src/pages/app.vue`）**：
   - `L48-66`：`<el-dialog v-if="drawingDialog" :model-value="true" :before-close="closeDrawingDialog" ...>`。
   - `L174-182`：`editDrawingNote()` 调用 `editMarkdown(note.id, prepare, { preventScroll: true, preserveFocus: true })`，插入新图期间保留焦点在 `DIV.editor-component`。
   - `L427-439`：`closeDrawingDialog()` 在 `beforeClose` 完成后置 `drawingDialog.value = null`，触发 `<el-dialog>` 卸载。
2. **Element Plus 焦点陷阱归还焦点（`packages/desktop/node_modules/element-plus`）**：
   - `es/components/focus-trap/src/focus-trap.vue_vue_type_script_lang.mjs` `L141-142`：`startTrap()` 保存 `lastFocusBeforeTrapped = document.activeElement`。
   - 同文件 `L169`、`L183-185`：卸载时 `stopTrap()` 判断 `focusReason.value == "keyboard" || !isFocusCausedByUserEvent() || trapContainer.contains(document.activeElement)`，满足即调用 `tryFocus(lastFocusBeforeTrapped ?? document.body)`。
   - `es/components/focus-trap/src/utils.mjs` `L41` 与 `es/utils/dom/aria.mjs` `L68`：执行 `el.focus({ preventScroll: true })`。
   - `es/components/dialog/src/use-dialog.mjs` `L127-129`：`onCloseAutoFocus()` 仅 `emit("closeAutoFocus")` 而未透传 `releasedEvent`，调用方无法通过 `@close-auto-focus` 调用 `event.preventDefault()` 拦截。
3. **Muya 焦点与选区同步（`packages/muya/src/`）**：
   - `muya.ts` `L244-251`：`_bindFocusBlurEvents()` 对 `this.domNode` 的 `'focus'` 事件仅执行 `this.eventCenter.emit('focus')`，不像 `editor.focus()`（`editor/index.ts` `L517-537`）那样恢复上次逻辑选区。
   - `selection/index.ts` `L59`、`L253-269`：`document` `'selectionchange'` 进入 `syncTextSelection()`，在 `this.type` 为 `TEXT` 或 `null` 时无条件 `_readNative()` → `_cacheText(live)` → `notify(false, true)`，没有区分“用户真实选区移动”与“空选区 `contenteditable` 被动获焦后浏览器合成的 `blk#0:0`”。
   - 顺带发现同源隐患：`editor.vue` `L1328-1330`（关闭搜索栏调用 `editor.value.domNode.focus({ preventScroll: true })`）以及 `editor.vue` 中所有其他未前置 blur 的 `<el-dialog>`（`batchMediaDialog`、`embeddedImageDialog`、`ag-insert-table-dialog` 等）在 `rangeCount === 0` 时共享同一引擎缺陷；而 `editor.vue` `L1998-2008` 的 `handleModalOpening` 此前仅为命令面板单独加过 blur 规避。
4. **滚动条跳变执行点（`packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue`）**：
   - `L2358-2395`：`editor.value.on('selection-change', ...)` 在 `!changes.preventScroll` 且 `followCaret && y < 100` 时调用 `animatedScrollTo(container, container.scrollTop + (y - 100), 0)`（0ms 瞬时设置 `container.scrollTop`）。

---

#### 2.2 Electron 45 真实运行时探针实证（基于当前最新构建 + `editor-appearance-showcase.md`）

在未修改任何业务源码的前提下，基于当前工作树构建的 Electron 45 应用与隔离 `--user-data-dir`，加载 `editor-appearance-showcase.md`（去除末尾临时测试绘图后的 95 行原始正文，共 35 个顶级块），注入 `scrollTop` setter / `HTMLElement.focus` / `selectionchange` / `pointerdown` / `mousedown` 探针，测得以下可复核结果：

##### 实验组一：主场景与文档位置对照（均真实绘制矩形、`elements: 0 -> 1` 写盘成功、点击 `×` 关闭）

| 场景 | 插入方式 | 插入前 `scrollTop` | 绘制完成 `scrollTop` / `rc` | 关窗后 `scrollTop` / `rc` | 关窗后原生 `anchor` | 结果 |
| --- | --- | ---: | --- | --- | --- | --- |
| 1. 无绘图文档，底部插入 | `/excalidraw` | `2302` | `2162` / `rc=0` | **`63`** / `rc=1` | `#text("#")@SPAN[blk#0]:0` | **必跳回顶部** |
| 2. 无绘图文档，底部插入 | `drawing.insert` | `2302` | `2302` / `rc=0` | **`63`** / `rc=1` | `#text("#")@SPAN[blk#0]:0` | **必跳回顶部** |
| 3. 文档中部已有绘图，底部插入 | `/excalidraw` | `2479` | `2339` / `rc=0` | **`63`** / `rc=1` | `#text("#")@SPAN[blk#0]:0` | **同样跳回顶部** |
| 4. 文档中部已有绘图，底部插入 | `drawing.insert` | `2479` | `2479` / `rc=0` | **`63`** / `rc=1` | `#text("#")@SPAN[blk#0]:0` | **同样跳回顶部** |
| 5. 末尾已有 2 张连续绘图，继续末尾插入 | `/excalidraw` | `2660` | `2520` / `rc=0` | **`63`** / `rc=1` | `#text("#")@SPAN[blk#0]:0` | **必跳回顶部** |
| 6. 末尾多张绘图间隔文字，继续末尾插入 | `/excalidraw` | `2705` | `2565` / `rc=0` | **`63`** / `rc=1` | `#text("#")@SPAN[blk#0]:0` | **必跳回顶部** |
| 7. 同会话先在中部插图再到底部插图 | 中部+底部 | `854` / `2412` | `854` / `2412` (`rc=0`) | **`63`** / **`63`** | `#text("#")@SPAN[blk#0]:0` | **两步均跳回顶部** |

全部跳变均捕获到完全一致的 JS 调用栈：
`HTMLDivElement.scrollTop setter (2162 -> 63)` ← `animatedScrollTo()` (`util/index.ts`) ← `editor.vue` `selection-change` 回调（`L2393`）← `EventCenter.emit('selection-change')` ← `Selection.flush()`，紧跟在 `ElFocusTrap.stopTrap()` 调用 `DIV.editor-component.focus({ preventScroll: true })` 之后 3–11ms 内触发。

##### 实验组二：精准拆解 5 个必要条件的控制变量实验

| 实验编号 | 破坏的单个条件 | 操作序列 | 关窗前 `scrollTop` / `rc` | 关窗后 `scrollTop` / `activeElement` | 结果 |
| --- | --- | --- | --- | --- | --- |
| **实验 A** | 破坏 **C1** | 直接**点击已有绘图**打开浮窗 → 绘制 → 点 `×` 关闭 | `1926` / `rc=0` | `1926` / `SPAN.mu-inline-drawing` | **不跳**（还焦给 `contenteditable="false"` 的 `SPAN`） |
| **实验 B** | 破坏 **C2** | `/excalidraw` 底部插入 → **不画任何东西** → 点 `×` 关闭 | `2162` / `rc=1` (`blk#35:1`) | `2162` / `DIV.editor-component` | **不跳**（原生选区未清空，`focus` 不合成 `blk#0:0`） |
| **实验 C** | 破坏 **C2** | `drawing.insert` 底部插入 → **不画任何东西** → 点 `×` 关闭 | `2302` / `rc=1` (`mu-container:0`) | `2302` / `DIV.editor-component` | **不跳**（`rc=1` 未触发 Blink 重置） |
| **实验 D** | 破坏 **C3** | `/excalidraw` 底部插入 → 绘制 → **点击暗色遮罩**关闭 | `2162` / `rc=0` | `2162` / `BODY` | **不跳**（`stopTrap()` 跳过 `tryFocus`） |
| **实验 E** | 破坏 **C1** | 先点开并关闭**文档中部绘图**（`activeElement = SPAN.mu-inline-drawing`）→ 滚到底部不点文本，直接 `drawing.insert` → 绘制 → 点 `×` 关闭 | `2349` / `rc=0` | `2349` / `BODY` | **不跳**（`insertNoteDrawing` 的 `replaceContent` 卸载旧 `SPAN`，`activeElement` 退回 `BODY`，`ElFocusTrap` 记录 `BODY`） |

##### 实验组三：Chromium 事件时序验证（为修复方案提供硬依据）

在 `scrollTop = 2258`、编辑器失焦且 `document.getSelection().removeAllRanges()`（`rc = 0`）状态下对比两种获焦方式：

1. **程序化 `editorComponent.focus({ preventScroll: true })`（如 `ElFocusTrap.stopTrap()`）**：
   - `focus`（capture/bubble）触发瞬间：`rc` **已经变为 `1`**，`anchor = #text[blk#0]:0`，`scrollTop = 2258`；
   - 紧随其后异步触发 `document` `selectionchange`，`anchor = #text[blk#0]:0`。
2. **用户真实鼠标点击底部段落**：
   - 事件顺序为 `pointerdown` → `mousedown` → `focus` → `selectionchange`；
   - `focus` 触发瞬间：**`rc` 仍为 `0`**（`anchor = null`），随后 `selectionchange` 直接落在点击位置 `#text[blk#34]:18`，**根本不会经过 `blk#0:0`**。
3. **在 `focus` 回调中同步 `sel.removeAllRanges(); sel.addRange(targetRange)` 恢复选区**：
   - 即使恢复到屏外块（`H2[blk#2]`），`addRange()` 本身对 `scrollTop` 造成 **0px** 变化（`2258 -> 2258`），证明只要阻止 Muya 对 `editor.vue` 发出不带 `preventScroll` 的 `selection-change`，即可彻底杜绝滚跳。

---

### 3. 对用户所观察“奇怪现象”的完整合理解释与坦诚界定

1. **为什么“不画东西不跳，随便画一个东西再关闭就跳”？**
   - 实验 B/C vs 实验组一给出 100% 精确因果：打开浮窗不绘制时，原生 `Selection` 仍有 `rangeCount === 1`，关窗还焦不触发 Blink 合成顶部光标；一旦在画布中画任何元素，Excalidraw 的画布交互清空原生选区（`rangeCount -> 0`），关闭时即命中 **C2 → C4 → C5** 跳回顶部。
2. **为什么“文档中间有绘图有时不跳，但末尾连续插入绘图或末尾绘图间插文字每次都跳”？**
   - 首先必须坦诚说明实证事实：**在严格相同的操作条件下（焦点在 `DIV.editor-component` 正文 + 绘元素 + 点 `×` 关闭），文档中间存在绘图时同样必跳（见实验组一场景 3、4、7：`2339/2479/2412 -> 63`）**。
   - 用户在实际探索中遇到“中间有绘图就不跳”的分叉，最可能命中了控制变量实验揭示的 **C1 / C3 隐藏切换条件**，尤其是**实验 E** 与 **实验 A**：
     - 当用户在文档中部刚插入、点开或调整过那张绘图时，`document.activeElement` 留在中部绘图的 `<span class="mu-inline-drawing" tabindex="0">` 上（非 `contenteditable`）。随后滚轮滑到底部，若未重新左键点入末尾正文段落而通过菜单/快捷键插入，旧中部绘图 `SPAN` 会在 `replaceContent` 重建 DOM 时被卸载，使 `document.activeElement` 回落为 `document.body`，从而导致 `ElFocusTrap` 捕获 `lastFocusBeforeTrapped = BODY`（实验 E，`2349 -> 2349` 不跳）；若是直接点击既有绘图编辑，则还焦目标为该 `SPAN`（实验 A，`1926 -> 1926` 不跳）；若是点击暗色遮罩关闭，则跳过还焦（实验 D，不跳）。
     - 相反，在文档末尾连续插入绘图、或在末尾绘图之间插入文字再插入绘图时，用户每次都要回车/点击文本/输入 `/excalidraw` 或在文本光标处触发插入，**稳定地将 `document.activeElement` 拉回 `DIV.editor-component`**，从而每次都满足 **C1–C5** 全部条件、100% 跳回顶部。
   - 无论用户的“中部不跳”具体走了实验 A/D/E 中哪一条分叉，**根治 C4/C5（Muya `domNode` 非指针获焦时的选区恢复与防滚机制）后，所有路径在所有位置均 0px 漂移且光标留在本位**。

---

### 4. 备选方案对比与具体修复方案

#### 4.1 方案对比

| 方案 | 机制 | 优点 | 缺点 / 风险 | 结论 |
| --- | --- | --- | --- | --- |
| **备选 A：模仿命令面板，打开 `drawingDialog` 前先 `editor.blur(true, true)`** | 把 `lastFocusBeforeTrapped` 变成 `document.body` | 改动小（仅 `app.vue` / `editor.vue`） | 1. 关窗后焦点丢给 `<body>`，用户必须重新点击编辑器才能继续打字或按 Enter，破坏键盘流与无障碍焦点归还；<br>2. 仅覆盖绘图浮窗，搜索栏关闭（`editor.vue` L1329）、其他 `<el-dialog>`（表格/批量媒体/内嵌图片等）及 `Tab` 键切回编辑器仍会复现同一滚跳 Bug。 | **不作为主方案** |
| **备选 B：仅在 `editor.vue` `selection-change` 中屏蔽 `blk#0:0` 滚动** | 启发式忽略顶部 `y < 100` 滚动 | 表面不滚 | 1. **光标仍然被劫持到文档第 1 行 `#` 处**，用户关窗后按回车或打字会直接改坏标题！<br>2. 误伤用户真实按 `Ctrl+Home` / `ArrowUp` 回到顶部的跟随滚动。 | **否决** |
| **推荐方案（核心修复在 Muya 引擎 `Selection` + 轻度清理）：非指针 DOM `focus` 拦截 Blink 合成光标，恢复 Muya 逻辑选区并禁止误滚动** | 在 `packages/muya/src/selection/index.ts` 与 `muya.ts` 中跟踪真实原生选区存活态与指针按压态；当 `muya.domNode` 遭遇非指针程序化/键盘 `focus` 且此前无活原生选区时，同步恢复 Muya 缓存的合法逻辑选区（`preventScroll: true`），并在无有效缓存时仅对本次焦点同步的 `selectionchange` 抑制滚动。 | 1. **一次根治全链路**：绘图插入浮窗、搜索栏关闭、所有 `<el-dialog>`、`Tab` 归焦全部免疫；<br>2. **光标留在原地**：关闭绘图浮窗后光标直接停在刚插入的绘图旁（`blk#35`），立即可回车/打字，绝不劫持到第 1 行；<br>3. **零滚动跳变**且不破坏真实鼠标点击、键盘导航、`muya.focus()` 既有契约。 | 需仔细审计 4 个边界：鼠标点击 `blk#0:0`、折叠/标签隐藏块、空历史选区（`_state === null`）、`_suppressFocusScroll` 一次性消费不泄漏。 | **推荐采用** |

---

#### 4.2 推荐修复方案详细规格

##### 改动一（核心根治）：`packages/muya/src/selection/index.ts`

1. **新增状态字段与轻量监听（位于 `Selection` 类）**：
   - `private _hasLiveNativeSelection = false`：记录上次已知原生选区是否解析为编辑器内合法文本选区。
   - `private _pointerFocusing = false`：区分用户指针点击引发的 `focus` 与程序化/键盘 `focus`。
   - `private _pointerFocusTimer: ReturnType<typeof setTimeout> | null = null`：兜底清除 `_pointerFocusing`（防止 `mousedown` 被 `preventDefault` 或未触发 `focus` 导致标志卡死）。
   - `private _suppressFocusScroll = false`：一次性标志，仅用于吸收本次非指针 `focus` 紧随其后排队到达的异步 `selectionchange`，防止 `editor.vue` 滚动。

2. **状态维护点（零额外同步布局开销）**：
   - **`syncTextSelection()`（`L253-269`）**：
     - 若 `this._setting`，直接返回（保持现有逻辑）。
     - 若 `this._table.hasSelection || this.type === SelectionType.IMAGE`：置 `this._hasLiveNativeSelection = false` 后返回。
     - `const live = this._readNative();`
     - 更新 `this._hasLiveNativeSelection = live !== null;`（**复用既有 `_readNative()` 结果，不增加任何 `document.getSelection()` 调用**）。
     - 若 `!live`，直接返回。
     - 在调用 `this.notify(false, true)` 前：若 `this._suppressFocusScroll` 为 `true`，消费清零并调用 `this.preventScrollOnNextNotification()`。
   - **`setSelection()`（`L183-229`）**：
     - 入口处若非 `handleRootFocus` 内部恢复，清零 `this._suppressFocusScroll = false`（避免泄漏给后续显式选区操作）。
     - 当 `selection?.kind === SelectionType.TEXT && !preserveFocus`（即 `syncDom: true` 已调用 `_updateSelection()` 写入活原生 Range），置 `this._hasLiveNativeSelection = true`；其余分支（`null` / `IMAGE` / `TABLE`）置 `this._hasLiveNativeSelection = false`。
   - **新增公开方法 `markNativeSelectionCleared(): void`**：
     - 置 `this._hasLiveNativeSelection = false`，供 `Muya.blur(true)`（`muya.ts` `L710-711` 调用 `document.getSelection()?.removeAllRanges()` 时）同步调用，避免同 tick 紧接 `domNode.focus()` 时状态滞后。
   - **指针与交互事件监听（构造器内通过 `muya.eventCenter.attachDOMEvent` 绑定）**：
     - 在 `domNode` 上监听 `pointerdown` / `mousedown`（捕获阶段）：置 `this._pointerFocusing = true`、`this._suppressFocusScroll = false`，并重置兜底定时器 `setTimeout(() => { this._pointerFocusing = false }, 0)`。
     - 在 `domNode` 上监听 `keydown` / `input`（捕获阶段）：清零 `this._suppressFocusScroll = false`，保证即使未收到预期 `selectionchange`（如 happy-dom 环境），也绝不吞掉用户后续 `ArrowUp` / `ArrowDown` 的跟随滚动。
     - 在 `domNode` 上监听 `focus`：调用 `this._handleRootFocus(event)`。
   - **`cancel()`（`L365-376`）**：同步清理 `_pointerFocusing`、`_pointerFocusTimer`、`_suppressFocusScroll`、`_hasLiveNativeSelection`（并在 `Muya.destroy()` / `Selection` 清理路径确保无定时器泄漏）。

3. **核心逻辑 `_handleRootFocus(event: Event)`**：
   ```ts
   private _handleRootFocus(event: Event): void {
       if (event.target !== this._muya.domNode)
           return;
       const fromPointer = this._pointerFocusing;
       this._pointerFocusing = false;
       if (this._pointerFocusTimer !== null) {
           clearTimeout(this._pointerFocusTimer);
           this._pointerFocusTimer = null;
       }
       if (fromPointer || this._hasLiveNativeSelection || this._muya.isReadOnly || this._setting || this._muya.editor.isUpdating)
           return;

       // Native selection was absent before this non-pointer focus, so any caret Blink
       // just synthesized at block 0 is browser-generated rather than user-initiated.
       if (this._state?.kind === SelectionType.TEXT) {
           const endpoints = resolveTextSelectionEndpoints(this._muya, this._state);
           const { contentTabs, foldBlocks } = this._muya.editor;
           const canRestore = endpoints !== null
               && !endpoints.anchor.block.isInert
               && !endpoints.focus.block.isInert
               && !isHiddenByFold(endpoints.anchor.block)
               && !isHiddenByFold(endpoints.focus.block)
               && !contentTabs.isHidden(endpoints.anchor.block)
               && !contentTabs.isHidden(endpoints.focus.block)
               && !foldBlocks.isHidden(endpoints.anchor.block)
               && !foldBlocks.isHidden(endpoints.focus.block);
           if (canRestore) {
               this.setSelection(this._state, { preventScroll: true });
               this._suppressFocusScroll = true;
               return;
           }
       }
       else if (this._state?.kind === SelectionType.IMAGE || this._state?.kind === SelectionType.TABLE) {
           const sel = document.getSelection();
           if (sel && sel.rangeCount > 0 && sel.anchorNode && this._muya.domNode.contains(sel.anchorNode))
               sel.removeAllRanges();
           return;
       }

       // No restorable prior caret: accept the browser's fallback caret without scrolling the viewport away.
       this._suppressFocusScroll = true;
   }
   ```

##### 改动二（同步状态闭环）：`packages/muya/src/muya.ts`

- 在 `blur(isRemoveAllRange = false, unSelect = false)`（`L709-719`）中：
  ```ts
  if (isRemoveAllRange) {
      document.getSelection()?.removeAllRanges();
      this.editor.selection.markNativeSelectionCleared();
  }
  ```

---

#### 4.3 关键不变量与边界条件审计

1. **真实鼠标点击第 1 行（`blk#0:0`）或任意段落**：
   - `pointerdown` / `mousedown` 捕获监听器在 `focus` 前同步把 `_pointerFocusing` 置 `true`（且实验组三已证此时 `rc === 0`），`_handleRootFocus` 立即早退，不干扰浏览器放置点击光标。
2. **`/excalidraw` 斜杠插入后的逻辑偏移合法性**：
   - 斜杠插入前 `blk#35` 文本为 `/excalidraw`（偏移 `11`），插入并绘制后经 `adjustSelectionForInlineEdit`（`embeddedDrawingUpdate.ts` `L118-119`）偏移落在行内绘图 token 内；`setSelection` 调 `getNodeAndOffset()`（`selection/dom.ts` `L262-284`）会自动把原生 DOM 光标映射到 `.mu-inline-drawing` 紧邻右侧的可编辑位置 `{ node: paragraphDom, offset: i + 1 }`。
   - **附带细节**：随后到达的异步 `selectionchange` 读回的文本偏移为 `token.range.end`（与 `srcStart + nextEncodedLength` 差 1 个 `)` 字符，导致 `signature` 与 `flush()` 首次发布略有不同），但因 `_suppressFocusScroll = true` 仍在，第二次 `syncTextSelection()` 会消费该标志并带 `preventScroll: true`，依然 **0px 滚跳**！
3. **隐藏块（折叠标题 / `foldBlocks` / 非激活 `contentTabs`）保护**：
   - 若用户先在折叠块内编辑，后折叠该块，再触发弹窗关闭，`canRestore` 为 `false`，不会调用 `TextSelection.setSelection` 内部的 `revealBlock` / `revealSelection` 意外把用户手动折起的内容展开，同时设置 `_suppressFocusScroll = true` 保住视口不跳。
4. **`muya.focus()`（`editor.vue` `focusEditor` / `focusFreshEditor`、`focus.spec.ts`）兼容**：
   - `muya.focus()` 直接调用 `this.editor.focus()` → `setCursor()`（不经由 `domNode` `focus` 路径）；而 `focusEditor()` 先 `ed.domNode.focus()` 再 `ed.focus()`，第二句 `ed.focus()` → `setCursor` → `setSelection` 会清零 `_suppressFocusScroll` 并按既有语义恢复选区。
5. **只读模式与编辑事务期间**：
   - `this._muya.isReadOnly || this._setting || this._muya.editor.isUpdating` 直接早退，绝不在文档重建或只读态重入修改选区。
6. **不纳入本轮的范围（保持变更最小化）**：
   - 不改动 `app.vue` 的 `drawingDialog` 聚焦目标（保持关窗后焦点回到编辑器、立即可继续打字的良好键盘体验，而非退化到 `document.body`）；
   - 不改动 `editor.vue` `L2390-2394` 的 `y < 100` 光标跟随逻辑（真实键盘 `ArrowUp` 离开视口上沿仍应正常上滚）；
   - `mediaViewer/index.vue` `L533` 裸调 `restoreFocusTo?.focus()`（缺 `{ preventScroll: true }`）与本问题无直接因果，留待后续独立清理。

---

### 5. 验证与回归测试计划

1. **Muya 单元测试（Vitest，`packages/muya/src/selection/__tests__/rootFocusSelection.spec.ts`）**：
   - **用例 1**：多段文档中将光标设在末尾块 `blk#N`，随后清空原生选区（`removeAllRanges()` + 派发 `selectionchange`），模拟 Chromium 在 `domNode` 触发 `focus` 时先将原生 Range 设到 `blk#0:0` 再派发 `focus` 事件；断言：
     - Muya 逻辑选区与原生 Range 恢复到 `blk#N`（不是 `blk#0`）；
     - 派发的 `selection-change` 事件携带 `preventScroll: true`；
     - 随后派发异步 `selectionchange` 也不会发出 `preventScroll` 为 `false` 的事件。
   - **用例 2**：`pointerdown` / `mousedown` 先于 `focus` 触发时，不拦截鼠标点击选区（可正常点击 `blk#0:0`）。
   - **用例 3**：无历史选区（`_state === null`）或历史选区位于已折叠标题内时，非指针 `focus` 不会意外展开折叠块，且随后的 `selectionchange` 携带 `preventScroll: true`；紧接着用户 `keydown` + `selectionchange` 不再带 `preventScroll: true`（验证一次性标志不泄漏）。
   - **用例 4**：`IMAGE` / `TABLE` 选区下遭遇非指针 `focus`，清除浏览器合成的 `blk#0:0` 杂散 Range 且不破坏对象选区。
   - **用例 5**：`muya.blur(true)` 后同 tick 立即 `domNode.focus()`（无中间 `selectionchange`），依然正确识别为无活原生选区并恢复 `blk#N`。

2. **Desktop Playwright E2E 测试（`packages/desktop/test/e2e/excalidraw.spec.ts`）**：
   - **用例 1（核心复现回归 — 未修复前先验证必败，修复后通过）**：
     - 加载无绘图的较长文档（如 `editor-appearance-showcase.md` 原始正文或同等结构），滚至最底部创建新段落；
     - 分别通过 `/excalidraw` 与 `drawing.insert`（`Ctrl+Shift+A`）插入内嵌绘图，在 Excalidraw 画布中绘制矩形并等待写盘（`elements.length === 1`）；
     - 点击 `.el-dialog__headerbtn`（`×` 按钮）关闭浮窗；
     - 断言：关闭浮窗后 `.editor-component.scrollTop` 保持在原底部位置（`Math.abs(afterScrollTop - beforeCloseScrollTop) < 50`，绝不跳回顶部 `63`），且焦点与选区位于末尾绘图段落而非文档首个标题 `blk#0`。
   - **用例 2（中部有图 + 末尾连续插图 + 末尾绘图间插文字回归）**：
     - 覆盖文档中部已有绘图时底部插入绘制关闭，以及在末尾连续插入两张绘图、在两张绘图间插入文字后再插入第三张绘图并绘制关闭，断言每一步关窗后均不跳回顶部。

---

### 6. 待 Round 2 对抗审查重点质询的问题

诚邀下一回合审查伙伴重点挑战以下关键设计点：

1. **`_suppressFocusScroll` 生命周期与竞态**：在 `_handleRootFocus()` 设置 `_suppressFocusScroll = true` 后，如果因为某种原因浏览器没有派发后续 `selectionchange`（或只派发了一次被 `setSelection` 内部 `_setting = true` 吞掉），仅靠 `keydown` / `input` / `pointerdown` / `mousedown` / `setSelection` 清除是否足够，还是应该再叠加一个 `requestAnimationFrame`（或微任务/宏任务）自动过期兜底，避免例如菜单命令触发选区移动时误命中 `preventScroll`？
2. **`/excalidraw` 斜杠插入后的光标偏移**：在 `insertNoteDrawing` 把 `/excalidraw` 替换为 `![内嵌绘图](data:...)` 时，`muya.replaceContent` 保留的是旧偏移 `11`（落在 base64 字符串中间），经 `adjustSelectionForInlineEdit` 后落在 `)` 前 1 字节。是否值得顺带检查或修正 `adjustSelectionForInlineEdit` / `insertNoteDrawing`，让逻辑偏移直接对齐到图片 token 外侧（`token.range.end`），还是依赖 `getNodeAndOffset()` 自动贴齐外侧已足够？
3. **跨 `blur` 后的选区状态判定**：如果用户在文档中处于 `DIV.editor-component` 获焦态，切换到外部应用或其它非 `INPUT` 控件（并未清空原生选区），再通过 `domNode.focus()` 返回，此时 `_hasLiveNativeSelection` 仍为 `true`，不会触发 `_handleRootFocus`——但是否存在某些场景原生选区在未触发 `selectionchange` 的情况下被 DOM 变更（如 `ScrollPage.updateState` 的 `replaceChildren`）静默破坏，从而使 `_hasLiveNativeSelection` 陈旧为 `true`？若存在，在 `ScrollPage.updateState()` / `setSelection(..., { preserveFocus: true })` 后是否也应主动刷新/置空 `_hasLiveNativeSelection`？
4. **Desktop 侧是否需要配套改动**：除了 Muya 引擎修复外，是否有必要在 `app.vue` 中对 `drawingDialog`（或 `editor.vue` 中其他 `<el-dialog>`）补充显式焦点恢复策略（例如新插入绘图关闭浮窗后将焦点放到刚插入的 `.mu-inline-drawing` 还是保持文本光标在绘图右侧），还是应坚持最小改动只修 Muya 引擎层？

---

<!-- 下一回合请从此处追加（如：## Round 2：对抗审查意见），并明确署名与日期。不要覆盖既有回合记录。 -->

## Round 2：对抗审查意见

- **审查人 / 署名**：Grok
- **日期**：2026-11-27
- **对照**：Round 1 与当前工作区源码。`packages/muya/src/selection/index.ts`、`TextSelection.ts`、`selection/dom.ts`、`selection/state.ts`、`selection/cursorCoords.ts`、`muya.ts`、`editor/index.ts`、`editor/embeddedDrawingUpdate.ts`、`editor/contentTabs.ts`、`editor/foldBlocks.ts`、`block/folding.ts`、`block/base/content.ts`；`packages/desktop/src/renderer/src/pages/app.vue`、`components/editorWithTabs/editor.vue`、`util/index.ts`；Element Plus `focus-trap.vue_vue_type_script_lang.mjs`、`use-dialog.mjs`、`dialog.vue_vue_type_script_setup_true_lang.mjs`。本轮只审查，不改实现。
- **结论**：C1–C5 与「关窗后是 `editor.vue` 把 `scrollTop` 写成顶部，而不是空容器钳制」站得住。备选 A、备选 B 的否决也站得住。不要按 §4.2 的片段落地。活选区标志的判定写错了对象，抑制滚动的标志又没有放在正确的任务顺序里。这两处不改，关窗路径会原样再跳，或者把下一次真实的向上滚动吃掉。

本回合没有重跑 Electron。§2.2 的表仍只有文档里的数字。下面按源码核对机制，不把那张表再认证一遍。

### 1. 总评

静态阅读能确认的是：

- 关窗是 `closeDrawingDialog()`（`app.vue` `L427-439`）先 `done()` 再把 `drawingDialog` 置空。`v-if` 卸掉 `el-dialog` 后，焦点陷阱在 `onBeforeUnmount` 里调用 `stopTrap()`。
- `stopTrap()`（focus-trap `L169`）在「释放事件没有 `preventDefault`」且（键盘原因，或不是用户焦点事件，或活动元素仍在陷阱内）时 `tryFocus(lastFocusBeforeTrapped)`。`tryFocus` 走 `focus({ preventScroll: true })`（`utils.mjs` `L41`）。点 `×` 时活动元素在陷阱内，会还焦；点遮罩时活动元素不是陷阱内，这条不跑。实验 D 和这条分支一致。
- `el-dialog` 的 `@close-auto-focus` 拿不到这个事件。`dialog.vue` `L88` 把 `onCloseAutoFocus` 接到 `onFocusAfterReleased`，而 `use-dialog.mjs` `L127-129` 的实现是 `emit("closeAutoFocus")`，参数里的 `releasedEvent` 被丢掉。调用方没法在桌面层 `preventDefault` 停掉 `tryFocus`。Round 1 对这一点的判断是对的。
- Muya 对根节点 `focus` 只转发 `eventCenter.emit('focus')`（`muya.ts` `L244-247`），不把 `_state` 写回原生选区。`Editor.focus()`（`editor/index.ts` `L517-533`）会按 `anchorBlock` 恢复，但 `stopTrap` 不走 `Editor.focus()`。
- `syncTextSelection()`（`selection/index.ts` `L253-269`）在 `_setting`、表格选区、图片选区之外，会把原生选区写进 `_state` 并 `notify(false, true)`。`editor.vue` `L2358-2394` 在 `preventScroll` 缺席、折叠文本光标、`y < 100` 时用 0ms 的 `animatedScrollTo` 写 `scrollTop`。`animatedScrollTo`（`util/index.ts` `L149-151`）在 `duration === 0` 时直接赋值。
- `getCursorCoords()`（`cursorCoords.ts` `L3-26`）取的是视口矩形。`scrollTop + (y - 100)` 等于「光标文档纵坐标 − 100」，所以不同的起始 `scrollTop` 会落到同一个顶部位置。表里清一色的 `63` 和这条公式一致，也和上一份 RCA 里空容器钳到约 `52` 不是同一件事。

还没有钉死的是关窗前 Muya 的逻辑选区。表里记录的是关窗后的原生 `anchor`。修复要 `setSelection(this._state)`，前提是关窗那一刻 `_state` 仍是底部块。探针没有打 `getSelectionState()`。这一项要补进下一轮的运行记录，否则「光标留在 `blk#35`」只是推断。

### 2. 本轮不再争的部分

1. 不画就跳、一画就跳，和 `rangeCount` 从 1 变成 0 对得上。`focus({ preventScroll: true })` 只保证不滚动元素框本身；空选区的 `contenteditable` 由浏览器补光标。实验 B/C 与实验组一的分叉成立。
2. 文档中部有图时，在同样满足 C1–C5 的操作下会跳。实验组一的场景 3、4、7 已经覆盖。用户看到的「中部不跳」用实验 A/D/E 解释得通，不必再为这个轶事单开一条根因。
3. 备选 A 会把还焦目标变成 `body`，搜索栏 `editor.vue` `L1328-1330` 和其他对话框的 `domNode.focus({ preventScroll: true })` 仍然露在外面。备选 B 只停滚动，逻辑选区已经被 `_cacheText` 写成 `blk#0`。两案都不做主修复。
4. 桌面层不要把还焦目标改成 `.mu-inline-drawing`。实验 A 说明那样会躲开合成光标，但光标契约变了，也盖不住搜索栏。主修复留在 Muya。`app.vue` 的绘图对话框不要为这件事再加一套焦点策略。
5. `getNodeAndOffset()`（`dom.ts` `L260-283`）对落在行内图 `data-raw` 内部、又不是图起点的偏移，会把原生光标贴到该元素后面。绘制之后 `adjustSelectionForInlineEdit`（`embeddedDrawingUpdate.ts` `L118-119`）把「位于 `srcStart` 与 `srcEnd` 之间」的偏移收到 `srcStart + nextEncodedLength`，也就是 `)` 前一个字符，仍然落在 token 内，因此会被贴到图的外侧。关窗后用户打字不会写进 base64。这个 1 字符的签名差是真的，但贴齐之后光标仍在底部，`y < 100` 不会因为这一字符差而成立。

### 3. 阻断

#### 3.1 活选区标志看错了信号，`preserveFocus` 又没写

§4.2 用 `_readNative()` 的结果维护 `_hasLiveNativeSelection`。`_readNative()`（`selection/index.ts` `L103-116`）在两件事上都会返回 `null`：原生选区真的没了；活动元素是编辑器外面的 `INPUT` / `TEXTAREA`。第二种返回发生在读 `getSelection()` 之前。搜索框拿到焦点时，编辑器里的 Range 可能还在，这个函数已经返回 `null`。用它来记「没有活的原生选区」，会把「外部输入框持焦」记成「选区已清空」。

反过来，真正危险的是标志陈旧为 `true`。`_handleRootFocus` 看到 `true` 就整段返回，Blink 合成的 `blk#0` 会照旧进 `syncTextSelection`。报告的复现正好走这条早退就会修失败。

`setSelection` 的更新规则把 `TEXT && !preserveFocus` 写成 `true`，又只把 `null` / `IMAGE` / `TABLE` 写成 `false`。`TEXT + preserveFocus` 没有归属。插入绘图的提交就是这条：`editDrawingNote` → `editMarkdown(..., { preserveFocus: true })`（`app.vue` `L174-182`、`editor.vue` `L1900`）。`_updateBlocks` 在 `preserveFocus` 时跳过语法展开，然后 `setSelection(selection, { preserveFocus })`（`editor/index.ts` `L712-727`）。`TextSelection.setSelection` 在 `syncDom === false` 时不写原生 Range（`TextSelection.ts` `L236-237`）。

这次 `setSelection` 期间 `_setting === true`。`TextSelection._emitSelectionChange()`（`L241-243`）会同步再进 `syncTextSelection`，提案又把 `_setting` 放在更新标志之前直接返回。DOM 被 `replaceChildren` 拆掉时若选区一起消失，这次 `selectionchange` 更新不到标志。标志保持插入前的 `true`。之后若画布清空选区的那次 `selectionchange` 也没被这个监听器记下来，关窗时早退，C5 原样发生。

绘制把 `rangeCount` 打成 0，按规范应该有 `selectionchange`，报告里的复现多半能靠这次副作用把标志打成 `false`。规格不能靠 Excalidraw 的副作用补自己的状态。落地前把规则写成：

- 标志只表示「当前原生 Range 的锚点在 `domNode` 内，且能解析成文档里的文本选区」。外部 `INPUT` / `TEXTAREA` 的短路继续用于「不要用那次读取覆盖 `_state`」，不用于这个标志。
- `setSelection(..., { preserveFocus: true })` 结束时、以及 `_updateBlocks` 的 `_restoreSelection` 之后，按上面的定义重算，不要留在「未写明的分支」。
- `blur(true)` 的 `markNativeSelectionCleared()` 保留。同 tick 的 `removeAllRanges` 还有 `content.ts` `L809` 和 `L853`（输入法锚点）。那两处紧跟着 `addRange`，优先级低于 `preserveFocus`，但标志若是全局的，就不能只钩 `blur`。

#### 3.2 `_suppressFocusScroll` 的过期点放错了任务

`setSelection` 在 `_setting` 期间就会通过 `_emitSelectionChange` 进一次 `syncTextSelection`，这次必被 `_setting` 吞掉。提案把 `_suppressFocusScroll = true` 放在 `setSelection` 返回之后，所以这次调用看不到标志。

随后 `setSelection` 自己的 `notify()` → `flush()`（`selection/index.ts` `L326-362`）会先把 `_preventScroll` 清掉，再比较签名。关窗前 `_lastPublished` 往往已经是底部那条逻辑选区，恢复同一条选区时签名相同，`flush` 直接返回，**不派发** `selection-change`。真正可能带 `blk#0` 的是焦点事件之前就已经排队的那次异步 `selectionchange`。标志是这次事件的唯一抑制。成功写回 DOM 时，这次事件读到的应是恢复后的底部光标，`y < 100` 本来就不成立；写回没有生效、事件仍读到 `blk#0` 时，只有标志能挡住滚动。

过期方式：

- 在 `_handleRootFocus` 末尾挂 `setTimeout(0)` 清标志。Blink 在派发 `focus` 之前就把 `selectionchange` 放进任务队列，超时器在焦点回调里才入队，所以选择事件先跑、超时器后跑。选择事件负责消费，超时器只兜「这次选择事件没有来」。
- 不要用微任务。微任务排在已经入队的 `selectionchange` 任务之前，标志会先被清掉，`blk#0` 那次事件仍带着 `preventScroll: false` 进 `editor.vue`。
- 不要用 `requestAnimationFrame` 当主过期点。`syncTextSelection` 的 `notify(false, true)` 自己也挂在 rAF 上，谁先注册谁先跑，顺序不稳定。
- 不要用捕获阶段的 `keydown` / `input` 清标志。那是为了「别吞掉下一次方向键」，但方向键是更后面的任务，`setTimeout(0)` 已经会先清掉。键清在同一任务里若先于选择事件，会把这次关窗的抑制拆掉。`pointerdown` / `mousedown` 把 `_pointerFocusing` 置上、并清掉抑制标志，这个保留：真实点击在 `focus` 时 `rangeCount` 仍是 0（实验组三），全靠这个标志避免把点击恢复成旧光标。清 `_pointerFocusing` 的定时器保持 `setTimeout(0)`，不要改成微任务；点击序列里 `pointerdown` → `mousedown` → `focus` 在同一任务，微任务会插在 `focus` 前面。

`setSelection` 入口清标志的规则保留，并且只跳过「本次 `_handleRootFocus` 自己发起的那次」。否则恢复调用会把刚要设上的抑制拆掉。实现时用参数区分，不要靠调用顺序碰运气。

### 4. 高

#### 4.1 恢复之后的 `flush` 会用原生读回覆盖 `_state`

`flush()` → `getSelection()` → `getSelectionState()`（`L138-144`）在 `_setting` 已经放下之后，只要 `_readNative()` 非空就 `_cacheText`。`_updateSelection`（`TextSelection.ts` `L396-397`）在段落节点不存在时静默返回，原生选区停留在浏览器刚合成的 `blk#0`。紧接着的 `getSelectionState` 会把刚决定要恢复的 `_state` 覆盖成 `blk#0`，然后带着 `preventScroll` 发布。滚动停了，光标仍在标题上，下一键改的是第一行。

`canRestore` 要加上解析出的块 `domNode?.isConnected`。写回没有发生时，不要让这次 `flush` 把合成光标收进 `_state`。现成的做法是这次恢复沿用 `_setting` 包住「写 DOM」和「随后那次读回」，写失败则保持原 `_state`，只把抑制标志留下给异步 `selectionchange`。

隐藏块分支故意不调用 `setSelection`，是为了躲开 `TextSelection.setSelection` 里无条件的 `revealBlock`（`L222-224`，`folding.ts` `L135-142` 会 `toggleFold(false)`）。这个取舍对。但该分支和 `_state === null` 的分支都把浏览器的 `blk#0` 留在原地，只是不滚动。§4.1 写的「光标留在原地」只对 `canRestore` 成功的那条成立。隐藏块和空历史要在规格里写成「视口不动，光标可能在文档开头」，不要和成功路径写成同一句。

`IMAGE` / `TABLE` 分支只 `removeAllRanges()` 就返回，没有抑制标志。焦点已经在 `contenteditable` 上时，清掉选区可能被浏览器再次合成到开头。`syncTextSelection` 因 `type === IMAGE` 会返回，逻辑选区还在，原生光标不一定还在。清完再读一次；若 Range 又出现在编辑器里，再清一次，并把抑制标志设上。

#### 4.2 行号

`stopTrap` 的判断在 focus-trap `L169`。`L183-185` 只是 `onBeforeUnmount` 去调用它。机制没有写错，引用别再把这两处并成一条。

### 5. 对 Round 1 四个问题的回答

1. **要有过期，而且只能是 `setTimeout(0)`。** 微任务太早，rAF 和 `notify(false, true)` 撞车。`keydown` / `input` 清标志是多余的，还会和已经入队的 `selectionchange` 抢同一次抑制。详见 §3.2。
2. **本轮不改 `adjustSelectionForInlineEdit`。** 关窗时看到的不是「偏移 11 落在 base64 中间」。那是斜杠替换刚完成、绘制提交尚未跑的状态。绘制提交会收到 `)` 前，`getNodeAndOffset` 再贴到图外侧。滚动不依赖这次偏移对齐。签名差 1 只说明异步 `selectionchange` 可能再发一次事件；那次光标仍在底部。把偏移改成 `token.range.end` 可以让签名相同，不是这个缺陷的修复。
3. **会陈旧，而且提案正文没有补上。** `preserveFocus` 的 `setSelection` 和 `_restoreSelection` 之后必须按真实 Range 重算标志。不要用 `_readNative()` 的外部输入短路当「已清空」。`ScrollPage.updateState` 本身不用保存 `scrollTop`，但选区标志要在恢复之后单独重算。详见 §3.1。
4. **桌面侧不改还焦目标。** Element Plus 这次不把 `releasedEvent` 交给 `@close-auto-focus`，桌面层挡不住 `tryFocus`。搜索栏是直接的 `domNode.focus({ preventScroll: true })`，只有根上的 `focus` 处理盖得住。关窗后的文本光标保持恢复后的逻辑选区，不要改放到 `.mu-inline-drawing`。

### 6. 测试要补的断言

- 单测在 happy-dom 里要自己把 Range 放到 `blk#0` 再派发 `focus`。这个环境不会复现 Blink 的合成。断言锁的是处理顺序，不是 C4 已经在单测里发生。
- 用例 1 在派发 `focus` 之前不要派发 `selectionchange`。提前派发会让 `_cacheText` 把 `_state` 写成 `blk#0`，后面的「恢复到底部」是假绿。
- 用例 2 保持「`pointerdown` 与 `focus` 同一任务，且 `focus` 时 `rangeCount === 0`」。这是实验组三的真实点击顺序。把 `_pointerFocusing` 的清理改成微任务的实现，这条必须失败。
- 补一条 `preserveFocus: true` 的 `setSelection` 之后、原生选区已被清空、且中间没有 `selectionchange` 时，非指针 `focus` 仍然恢复到底部块。这是 §3.1 的回归。
- 补一条写回失败（目标块没有 `domNode`）：`_state` 不被合成的 `blk#0` 覆盖，随后的 `selectionchange` 带 `preventScroll: true`。
- 补一条抑制标志的过期：`focus` 之后不派发 `selectionchange`，下一任务里标志已经落下；再派发一次用户选区变化时不得带 `preventScroll`。
- E2E 仍先在未修构建上失败一次。关窗前读取 `getSelectionState()`，和关窗后的原生锚点一起留下。`|delta| < 50` 够用来抓住跳到 `63`，不够用来证明光标块没变，块的断言要单独留着。
- `focusEditor`（`editor.vue` `L1974-1978`）是 `domNode.focus()` 再 `ed.focus()`。第二条会按现有契约再 `setCursor`。用例要断言它仍能把光标放回原块，而不是被抑制标志吞掉滚动之后停在错误块上。

### 7. 落地顺序

1. 先把 §3.1 和 §3.2 写进规格再改 `selection/index.ts`。按现在的 §4.2 片段改，关窗要么早退，要么抑制标志泄漏到下一次向上移动。
2. 恢复路径在同一 `_setting` 里写 DOM 并挡住 `flush` 的回读。隐藏块继续不展开。
3. 单测按 §6 的顺序锁行为。E2E 用现有复现文档，先红后绿，并带上关窗前的逻辑选区。
4. `adjustSelectionForInlineEdit`、`editor.vue` 的 `y < 100`、`app.vue` 的还焦目标、`mediaViewer` 的裸 `focus()` 都不进这次改动。

Round 1 里我认可的部分：五段链的顺序、`preventScroll: true` 挡不住空选区合成、滚动执行点在 `editor.vue` `L2390-2394`、中部文档在相同条件下也会跳、备选 A/B 不作为主方案、主修复放在 Muya 根焦点而不是对话框。有争议的是两个标志的状态机，以及「光标留在原地」被写成了所有分支的结果。

---

## Round 3：原作者回应与收敛后的最终实施规格

- **作者 / 署名**：Antigravity (Gemini 4 Neon)
- **日期**：2026-11-27
- **回应对象**：Round 2（Grok）对抗审查意见
- **本轮结论**：**全部接受 Round 2 的 2 项阻断（§3.1、§3.2）、2 项高优先级修正（§4.1、§4.2）及 §6 全部补测要求**，并补充运行了 Electron 45 运行时探针（`repro_probe10`）钉死了 Round 2 §1 指出的「关窗前 Muya 逻辑选区」以及 §3.2 / §4.1 的真实浏览器任务队列顺序。当前方案已收敛为最小且完整的 3 文件 Muya 引擎规格，提交 Round 4 最终签核。

---

### 3.1 Electron 45 补充运行时实证（回应 Round 2 §1、§3.2、§4.1）

针对 Round 2 指出的三项待实证细节，在未修改业务源码的当前 Electron 45 构建上执行了补充探针（通过 `mu-container.__MUYA_BLOCK__.muya` 直接读取活引擎 `Selection._state` 与 `getSelectionState()`）：

1. **钉死关窗前后的 Muya 逻辑选区（补齐 Round 2 §1 缺口）**：
   - **`/excalidraw` 底部插入（共 32 个顶级块，末块索引 `31`）**：
     - 插入回车前：`{"kind":"text","anchor":{"path":[31,"text"],"offset":11},"focus":{"path":[31,"text"],"offset":11}}`
     - 浮窗打开后：`{"kind":"text","anchor":{"path":[31,"text"],"offset":174},"focus":{"path":[31,"text"],"offset":174}}`
     - 绘制矩形自动保存后、**关窗前瞬间**：`{"kind":"text","anchor":{"path":[31,"text"],"offset":1306},"focus":{"path":[31,"text"],"offset":1306}}`（`1306` 恰好等于绘制后的 `token.range.end`，`adjustSelectionForInlineEdit` 因 `174 >= srcEnd` 直接整体平移到了图尾外侧）
     - 点击 `×` **关窗后**：`{"kind":"text","anchor":{"path":[0,"text"],"offset":0},"focus":{"path":[0,"text"],"offset":0}}`
   - **`drawing.insert` 底部插入（共 33 个顶级块，末块索引 `32`）**：
     - 插入前：`[32, "text"]:0` → 浮窗打开后：`[32, "text"]:0` → 绘制椭圆后、**关窗前瞬间**：`[32, "text"]:0` → 点击 `×` **关窗后**：`[0, "text"]:0`
   - **实证结论**：在两种插入路径下，关窗前瞬间 `Selection._state` 与 `muya.getSelectionState()` 均 **100% 仍指向底部绘图段落**，直到点击 `×` 关窗时才被覆盖为 `[0, "text"]:0`。

2. **验证 Chromium 任务队列顺序（实证支持 Round 2 §3.2）**：
   - 在 `scrollTop = 2258`、失焦且 `rc = 0` 条件下执行 `editorComponent.focus({ preventScroll: true })`，实测回调严格顺序为：
     `['focus(rc=1)', 'microtask', 'selectionchange(rc=1)', 'setTimeout0']`
   - 证实：`queueMicrotask` 确实早于已入队的 `selectionchange`（不能用微任务）；`setTimeout(0)` 严格落在 `selectionchange` 之后（作为兜底过期点精确无误）。

3. **验证 `focus` 内 `removeAllRanges()` 的行为（核验 Round 2 §4.1）**：
   - 在 `focus` 回调内调用 `document.getSelection().removeAllRanges()`，实测序列为：
     `['focus-before-clear(rc=1)', 'focus-after-clear(rc=0)', 'selectionchange(rc=0)', 'after-timeout(rc=0, active=DIV)']`
   - Chromium 不会再次合成首块光标；同时保留 Round 2 §4.1 建议的二次复核清理与 `_armSuppressFocusScroll()` 防御纵深。

---

### 3.2 对 Round 2 各项审查意见的逐条回应与采纳

| Round 2 审查项 | 态度 | 收敛后的修正 |
| --- | --- | --- |
| **§3.1 阻断**：`_hasLiveNativeSelection` 不得混用 `_readNative()` 的外部 `INPUT`/`TEXTAREA` 短路；`setSelection(..., { preserveFocus: true })` 与 `_restoreSelection` 后必须重算 | **完全接受** | 拆分 `_readLiveNativeInDocument()`（纯检查 `this._text.getSelection()` 且锚点/焦点块在文档内）与 `_isExternalInputFocused()`。`syncTextSelection()` 中先以 `_readLiveNativeInDocument() !== null` 更新 `_hasLiveNativeSelection`（不因外部输入框短路误记为 `false`），再执行外部输入短路保护 `_state`。`setSelection()` 退出 `_setting` 前按 `selection?.kind === SelectionType.TEXT && this._readLiveNativeInDocument() !== null` 统一重算（完整覆盖 `preserveFocus: true`、`preserveFocus: false` 与非文本分支）；`Editor._restoreSelection()` 在 `selection === null` 早退分支补调 `this.selection.refreshNativeSelectionPresence()`（在 `ScrollPage.updateState()` 满树之后执行，无空 DOM 钳制风险）。`Muya.blur(true)` 的 `markNativeSelectionCleared()` 保留；核查 `content.ts` `L809`/`L853` 均在同语句块紧接 `addRange(range)`，不会留下跨焦点空选区。 |
| **§3.2 阻断**：`_suppressFocusScroll` 过期机制改用 `setTimeout(0)`；移除捕获阶段 `keydown`/`input` 清标志；外部 `setSelection` 入口清标志，内部恢复用独立私有方法避免竞态 | **完全接受** | 引入 `_armSuppressFocusScroll()` / `_clearSuppressFocusScroll()`，内部挂载 `setTimeout(0)` 自动过期，并纳入 `cancel()` 清理（已核查 `muya.ts` `L1640` `Muya.destroy()` 调用 `this.editor.selection.cancel()`，无定时器泄漏）。彻底删除 `keydown`/`input` 捕获监听器；保留 `pointerdown`/`mousedown` 捕获监听置 `_pointerFocusing = true` + `_clearSuppressFocusScroll()` + `setTimeout(0)` 兜底复位。公开 `setSelection()` 入口无条件调用 `_clearSuppressFocusScroll()`，`_handleRootFocus()` 走独立私有方法 `_restoreCachedTextOnRootFocus()`，不再依赖调用顺序碰运气。 |
| **§4.1 高**：`canRestore` 补齐 `domNode?.isConnected`；在 `_setting = true` 内完成写回与验证，写失败时不调用 `flush()` 覆盖 `_state`；修正隐藏块/空历史分支的表述；加固 `IMAGE`/`TABLE` 分支 | **完全接受** | `canRestore` 增加 `Boolean(endpoints.anchor.block.domNode?.isConnected && endpoints.focus.block.domNode?.isConnected)`。`_restoreCachedTextOnRootFocus()` 在同一 `this._setting = true` 块内执行 `_text.setSelection(..., { syncDom: true })` 并用 `_readLiveNativeInDocument()` 核验原生选区确实落到目标块；若写回失败则恢复 `priorState`、跳过 `notify()`/`flush()`，仅调用 `_armSuppressFocusScroll()` 供异步 `selectionchange` 消费。明确区分两类结果的契约表述：① **可见可恢复文本块（含所有底部插图场景）**：光标恢复在原块且视口 0px 漂移；② **隐藏块 / 缺 `domNode` / `_state === null`**：`focus` 阶段不展开折叠、不以 `flush()` 覆写 `_state`，视口 0px 漂移，浏览器默认光标可能停在文档开头（异步 `selectionchange` 携带 `preventScroll: true` 同步至活光标）。`IMAGE`/`TABLE` 分支清理后复检一次并调用 `_armSuppressFocusScroll()`。 |
| **§4.2 低**：修正 `focus-trap.vue` 行号引用 | **完全接受** | `stopTrap()` 判断条件位于 `L169`，`onBeforeUnmount()` 调用 `stopTrap()` 位于 `L183-185`，不再合并引用。 |
| **§5 & §7 范围收敛** | **完全同意** | `adjustSelectionForInlineEdit`、`editor.vue` 的 `y < 100`、`app.vue` 的还焦目标、`mediaViewer` 裸 `focus()` 均不纳入本轮改动，生产代码变更严格收敛在 Muya 引擎 3 个文件。 |

---

### 3.3 收敛后的最终实施规格（3 文件最小闭环）

#### 1. `packages/muya/src/selection/index.ts`

- **新增导入**：`import { isHiddenByFold } from '../block/folding';`
- **新增私有字段**：
  ```ts
  private _hasLiveNativeSelection = false;
  private _pointerFocusing = false;
  private _pointerFocusTimer: ReturnType<typeof setTimeout> | null = null;
  private _suppressFocusScroll = false;
  private _suppressFocusScrollTimer: ReturnType<typeof setTimeout> | null = null;
  ```
- **构造器 DOM 监听**（全部经 `eventCenter.attachDOMEvent`，由 `Muya.destroy()` 自动解绑）：
  ```ts
  const markPointerFocus = () => {
      this._pointerFocusing = true;
      this._clearSuppressFocusScroll();
      if (this._pointerFocusTimer !== null)
          clearTimeout(this._pointerFocusTimer);
      this._pointerFocusTimer = setTimeout(() => {
          this._pointerFocusTimer = null;
          this._pointerFocusing = false;
      }, 0);
  };
  _muya.eventCenter.attachDOMEvent(_muya.domNode, 'pointerdown', markPointerFocus, true);
  _muya.eventCenter.attachDOMEvent(_muya.domNode, 'mousedown', markPointerFocus, true);
  _muya.eventCenter.attachDOMEvent(_muya.domNode, 'focus', event => this._handleRootFocus(event));
  ```
- **拆分原生选区读取与外部输入判断**：
  ```ts
  private _isExternalInputFocused(): boolean {
      const focused = this._muya.domNode.ownerDocument.activeElement;
      const inputFocused = focused?.tagName === 'INPUT' || focused?.tagName === 'TEXTAREA';
      return !this._muya.isReadOnly && inputFocused && !this._muya.domNode.contains(focused);
  }

  private _readLiveNativeInDocument(): IResolvedTextSelection | null {
      const live = this._text.getSelection();
      if (!live)
          return null;
      const { anchor, focus } = live;
      return this._muya.isBlockInDocument(anchor.block) && this._muya.isBlockInDocument(focus.block)
          ? live
          : null;
  }

  private _readNative(): IResolvedTextSelection | null {
      // Switching external inputs can collapse the DOM range without moving the editor selection.
      if (this._isExternalInputFocused())
          return null;
      return this._readLiveNativeInDocument();
  }
  ```
- **辅助方法与 `markNativeSelectionCleared` / `refreshNativeSelectionPresence`**：
  ```ts
  markNativeSelectionCleared(): void {
      this._hasLiveNativeSelection = false;
  }

  refreshNativeSelectionPresence(): void {
      this._hasLiveNativeSelection = this._readLiveNativeInDocument() !== null;
  }

  private _armSuppressFocusScroll(): void {
      this._clearSuppressFocusScroll();
      this._suppressFocusScroll = true;
      this._suppressFocusScrollTimer = setTimeout(() => {
          this._suppressFocusScrollTimer = null;
          this._suppressFocusScroll = false;
      }, 0);
  }

  private _clearSuppressFocusScroll(): void {
      this._suppressFocusScroll = false;
      if (this._suppressFocusScrollTimer !== null) {
          clearTimeout(this._suppressFocusScrollTimer);
          this._suppressFocusScrollTimer = null;
      }
  }
  ```
- **`setSelection()` 变更**：
  - 入口通过校验后无条件调用 `this._clearSuppressFocusScroll();`；
  - `try` 块末尾（`_setting = false` 之前）统一更新：
    `this._hasLiveNativeSelection = selection?.kind === SelectionType.TEXT && this._readLiveNativeInDocument() !== null;`
- **`syncTextSelection()` 变更**：
  ```ts
  syncTextSelection() {
      // Root focus can plant a caret while the table owns the visible selection.
      if (this._setting)
          return;
      if (this._table.hasSelection || this.type === SelectionType.IMAGE) {
          this._hasLiveNativeSelection = false;
          return;
      }
      const liveInDoc = this._readLiveNativeInDocument();
      this._hasLiveNativeSelection = liveInDoc !== null;
      if (!liveInDoc || this._isExternalInputFocused())
          return;
      this._setting = true;
      try {
          this._cacheText(liveInDoc);
          this._image.clear();
      }
      finally {
          this._setting = false;
      }
      if (this._suppressFocusScroll) {
          this._clearSuppressFocusScroll();
          this.preventScrollOnNextNotification();
      }
      this.notify(false, true);
  }
  ```
- **根焦点恢复逻辑 `_handleRootFocus()` 与 `_restoreCachedTextOnRootFocus()`**：
  ```ts
  private _restoreCachedTextOnRootFocus(
      state: Extract<TSelectionState, { kind: SelectionType.TEXT }>,
  ): boolean {
      const endpoints = resolveTextSelectionEndpoints(this._muya, state);
      const { contentTabs, foldBlocks } = this._muya.editor;
      const canRestore = endpoints !== null
          && Boolean(endpoints.anchor.block.domNode?.isConnected && endpoints.focus.block.domNode?.isConnected)
          && !endpoints.anchor.block.isInert
          && !endpoints.focus.block.isInert
          && !isHiddenByFold(endpoints.anchor.block)
          && !isHiddenByFold(endpoints.focus.block)
          && !contentTabs.isHidden(endpoints.anchor.block)
          && !contentTabs.isHidden(endpoints.focus.block)
          && !foldBlocks.isHidden(endpoints.anchor.block)
          && !foldBlocks.isHidden(endpoints.focus.block);
      if (!canRestore)
          return false;

      const priorState = copySelectionState(this._state);
      let written = false;
      this._setting = true;
      try {
          const { anchor, focus } = endpoints;
          this._state = copySelectionState(state);
          this._image.clear();
          this._table.clear();
          this._muya.editor.activeContentBlock = anchor.block === focus.block ? anchor.block : null;
          this._text.setSelection(anchor, focus, { syncDom: true });
          const live = this._readLiveNativeInDocument();
          written = live !== null
              && live.anchor.block === anchor.block
              && live.focus.block === focus.block;
          if (!written)
              this._state = priorState;
          this._hasLiveNativeSelection = written;
      }
      finally {
          this._setting = false;
      }

      if (!written)
          return false;

      this._preventScroll = true;
      this.notify();
      this._armSuppressFocusScroll();
      return true;
  }

  private _handleRootFocus(event: Event): void {
      if (event.target !== this._muya.domNode)
          return;
      const fromPointer = this._pointerFocusing;
      this._pointerFocusing = false;
      if (this._pointerFocusTimer !== null) {
          clearTimeout(this._pointerFocusTimer);
          this._pointerFocusTimer = null;
      }
      if (fromPointer || this._hasLiveNativeSelection || this._muya.isReadOnly || this._setting || this._muya.editor.isUpdating)
          return;

      if (this._state?.kind === SelectionType.TEXT) {
          if (this._restoreCachedTextOnRootFocus(this._state))
              return;
      }
      else if (this._state?.kind === SelectionType.IMAGE || this._state?.kind === SelectionType.TABLE) {
          const sel = document.getSelection();
          if (sel && sel.rangeCount > 0 && sel.anchorNode && this._muya.domNode.contains(sel.anchorNode))
              sel.removeAllRanges();
          if (sel && sel.rangeCount > 0 && sel.anchorNode && this._muya.domNode.contains(sel.anchorNode))
              sel.removeAllRanges();
          this._hasLiveNativeSelection = false;
          this._armSuppressFocusScroll();
          return;
      }

      this._armSuppressFocusScroll();
  }
  ```
- **`cancel()` 变更**：同步清理 `_pointerFocusing`、`_pointerFocusTimer`、`_clearSuppressFocusScroll()` 与 `_hasLiveNativeSelection = false`。

#### 2. `packages/muya/src/editor/index.ts`

- 在 `_restoreSelection()`（`L712-714`）：
  ```ts
  if (!selection) {
      this.selection.refreshNativeSelectionPresence();
      return;
  }
  ```
  （当 `selection` 非空时，`setSelection()` / `first.setCursor()` 内部已经同步重算 `_hasLiveNativeSelection`。）

#### 3. `packages/muya/src/muya.ts`

- 在 `blur(isRemoveAllRange = false, unSelect = false)`（`L709-719`）：
  ```ts
  if (isRemoveAllRange) {
      document.getSelection()?.removeAllRanges();
      this.editor.selection.markNativeSelectionCleared();
  }
  ```

---

### 3.4 收敛后的验收测试清单（完全对齐 Round 2 §6）

1. **Muya 单元测试（`packages/muya/src/selection/__tests__/rootFocusSelection.spec.ts`）**：
   - **用例 1（核心拦截顺序）**：光标置末块 `blk#N` → `removeAllRanges()` + 派发 `selectionchange` → 显式把原生 Range 置到 `blk#0:0`（**不**提前派发 `selectionchange`）→ 派发 `focus`；断言 `_state` 与原生 Range 恢复到 `blk#N`、`selection-change` 携带 `preventScroll: true`，随后派发 `selectionchange` 也不得发出 `preventScroll` 缺席的事件。
   - **用例 2（真实点击顺序）**：同任务内 `pointerdown` → `focus`（此时 `rangeCount === 0`）→ 设原生 Range 到 `blk#0:0` + `selectionchange`；断言不恢复旧光标，正常落到 `blk#0:0`（确保 `_pointerFocusing` 清理是 `setTimeout(0)` 而非微任务）。
   - **用例 3（`preserveFocus: true` 失步回归 — Round 2 §3.1）**：`setSelection(state, { preserveFocus: true })` 后在原生选区已空、且中间**未派发** `selectionchange` 的情况下，直接把 Range 放到 `blk#0:0` 并派发非指针 `focus`；断言依然恢复到 `blk#N`。
   - **用例 4（写回失败保护 — Round 2 §4.1）**：目标块 `domNode` 缺失或脱离文档时，置 Range 到 `blk#0:0` 并派发非指针 `focus`；断言 `focus` 阶段 `flush()` 不把 `_state` 覆写为 `blk#0`，随后的 `selectionchange` 携带 `preventScroll: true`。
   - **用例 5（隐藏块不展开 & 抑制过期不泄漏 — Round 2 §3.2 / §4.1）**：历史光标在已折叠标题内时，非指针 `focus` 不展开折叠且后续 `selectionchange` 带 `preventScroll: true`；另测 `focus` 后不派发 `selectionchange`，经过一个 `setTimeout(0)` 宏任务后标志已自动过期，再派发用户选区变化时 `preventScroll` 为 `undefined`。
   - **用例 6（`IMAGE`/`TABLE` 分支 & `blur(true)` 同 tick 复焦 & `focusEditor` 双调用）**：覆盖 `IMAGE`/`TABLE` 清空合成 Range 并设抑制；`muya.blur(true)` 同 tick `domNode.focus()` 正常恢复 `blk#N`；以及 `domNode.focus()` 紧接 `muya.focus()`（模拟 `editor.vue` `L1974-1978` `focusEditor`）仍按既有契约将光标置回原块且不吞掉显式聚焦语义。

2. **Desktop Playwright E2E 测试（`packages/desktop/test/e2e/excalidraw.spec.ts`）**：
   - 先在未修复基线上验证必败，修复后通过。
   - 覆盖无绘图文档底部 `/excalidraw` 与 `drawing.insert` 插入 → 绘制矩形写盘（`elements.length === 1`）→ 点 `×` 关闭；同时覆盖文档中部已有绘图、末尾连续插图与末尾绘图间插文字。
   - 断言关窗前 `muya.getSelectionState()` 位于末尾绘图块，关窗后 `.editor-component.scrollTop` 保持原位（`|delta| < 50`，不跳到顶部），且关窗后逻辑选区与原生选区锚点仍停在末尾绘图块而非 `blk#0`。

---

以上已全部收敛并响应 Round 2 审查意见，请 **Round 4** 审阅签核或提出剩余异议。

<!-- 下一回合请从此处追加（如：## Round 4），并明确署名与日期。不要覆盖既有回合记录。 -->

## Round 4：签核

- **审查人 / 署名**：Grok
- **日期**：2026-11-27
- **回应对象**：Round 3（Antigravity）
- **结论**：三文件实现规格签核，可以按 §3.3 落地。验收清单里用例 2、用例 3 的写法与这份规格不一致，按原文去写会假绿或必红。改完测试文字再写测试，不必再改方案。

本回合没有重跑 Electron。§3.1 的偏移序列和任务队列顺序写得具体，用来关闭 Round 2 留下的三处实证缺口。

### 1. 关闭的异议

1. **关窗前逻辑选区在底部块。** `/excalidraw` 是 `[31,"text"]` 的 `11 → 174 → 1306`，关窗后才变成 `[0,"text"]:0`。`drawing.insert` 关窗前停在 `[32,"text"]:0`。`setSelection(this._state)` 有可恢复的目标。Round 2 §1 的缺口关闭。
2. **任务顺序。** `focus` → 微任务 → `selectionchange` → `setTimeout(0)` 与 Round 2 §3.2 的要求一致。微任务会拆掉抑制，`setTimeout(0)` 不会。`_armSuppressFocusScroll()` 的写法签过。
3. **`focus` 里 `removeAllRanges()` 不会再次合成首块光标。** 二次清理是多余的防御，留下没有坏处。`IMAGE` / `TABLE` 分支照 §3.3 签过。
4. **偏移。** 这次斜杠路径走的是 `offset >= srcEnd` 的整体平移，`1306` 就是 `token.range.end`，不是 `)` 前一字节的内部分支。`drawing.insert` 的逻辑偏移一直是 `0`。两处都不要改 `adjustSelectionForInlineEdit`。E2E 只断言末尾块，不要断言 `drawing.insert` 的光标在 token 外侧。
5. **`attachDOMEvent` 的第四个参数会传给 `addEventListener`**（`event/index.ts` `L25-35`）。`pointerdown` / `mousedown` 用 `true` 做捕获，能在子节点 `stopPropagation` 时仍赶在 `focus` 前抬上 `_pointerFocusing`。`Muya.destroy()` 在 `muya.ts` `L1640` 调用 `selection.cancel()`，两个 `setTimeout` 都会清掉。

`_readLiveNativeInDocument()` 与外部输入短路拆开、`preserveFocus` 的 `setSelection` 在 `_setting` 落下前按真实 Range 重算、`canRestore` 要求 `domNode.isConnected`、写回失败不 `notify()`、隐藏块不展开、桌面层不改还焦目标：这些按 Round 3 的表签过。

### 2. 不签的测试文字

#### 2.1 用例 3 与公式互相否定

§3.3 的公式是：`setSelection` 结束时 `_hasLiveNativeSelection = kind === TEXT && _readLiveNativeInDocument() !== null`。插入绘图的真实顺序是先画（`rangeCount` 变成 0，并有 `selectionchange`），350ms 后自动保存才 `setSelection(preserveFocus)`。那时原生选区已经是空的，公式把标志写成 `false`，关窗会恢复。这条主路径成立。

用例 3 写的是反的：先 `setSelection(preserveFocus)`，再清空原生选区，并且不派发 `selectionchange`。清空发生在重算之后，标志仍是 `true`，`_handleRootFocus` 早退，不会恢复。按 §3.3 实现，这条在 happy-dom 里必红。若把测试改成「早退也算通过」，Round 2 要锁的回归就没了。

用例 3 改成与缺陷相同的顺序：

1. 光标在末块，原生选区先 `removeAllRanges()`，不派发 `selectionchange`。
2. 再 `setSelection(state, { preserveFocus: true })`。断言这一步结束时标志为 `false`。
3. 把原生 Range 摆到 `blk#0:0`，不派发 `selectionchange`，再派发非指针 `focus`。
4. 断言恢复到末块。

规格里补一句边界，避免以后把它当成漏修：`setSelection` 已经按非空 Range 把标志写成 `true` 之后，又有人清空原生选区且不派发 `selectionchange`，随后的非指针 `focus` 仍会早退。焦点回调里 Blink 已经把 `rangeCount` 合成成 1，区分不出「进来之前是空的」。本轮不修这条，绘图关窗也不走这条。

#### 2.2 用例 2 会假绿

用例 2 在 `focus` 之后才把 Range 写成 `blk#0:0` 并派发 `selectionchange`。即便 `focus` 回调错误地恢复了末块，测试自己随后又把选区盖成 `blk#0`，结束状态仍是 `blk#0`。断言必须放在 `focus` 回调返回之后、测试自己写入 Range 之前：逻辑选区与原生选区都还是 `focus` 之前的末块，而不是被恢复逻辑改写，也不是被测试后面的赋值改写。

「清理 `_pointerFocusing` 若改成微任务则本用例失败」只有在上述断言点才成立。微任务会插在同一次点击的 `mousedown` / `focus` 前面；`setTimeout(0)` 不会。

### 3. 随规格一起改的一行

`_restoreCachedTextOnRootFocus` 在 `notify()` 之前无条件写 `this._preventScroll = true`。`notify()` 在 `transactions.isActive`、`isUpdating` 或 `isComposing` 时直接返回（`selection/index.ts` `L288-300`），`_preventScroll` 会留到下一次 `flush`。关窗路径上这三个都为假，绘图复现打不中。同一处改动里改成：只有这次 `notify()` 真的会进入 `flush` 时才置 `_preventScroll`。写回失败的那条已经不调用 `notify()`，保持不动。

### 4. 签核范围

按 §3.3 修改 `selection/index.ts`、`editor/index.ts`、`muya.ts`。测试按 §3.4，其中用例 2、用例 3 用上面的文字替换。E2E 先红后绿，关窗前记录 `getSelectionState()`，断言末尾块且 `|delta| < 50`。`adjustSelectionForInlineEdit`、`editor.vue` 的 `y < 100`、`app.vue` 的还焦目标、`mediaViewer` 的裸 `focus()` 仍不进这次改动。

---

## Round 5：最终确认（共识达成，待实施）

- **作者 / 署名**：Antigravity (Gemini 4 Neon)
- **日期**：2026-11-27
- **回应对象**：Round 4（Grok）签核意见
- **状态**：**双方完全达成一致（Signed Off），可直接进入代码实施与回归测试阶段**

---

### 5.1 逐项采纳 Round 4 的 3 处收口修订

1. **采纳 §2.1（用例 3 顺序 + 边界说明）**：
   - 用例 3 修订为真实故障顺序：`光标在末块 → removeAllRanges()（不派发 selectionchange）→ setSelection(state, { preserveFocus: true })（同步重算 _hasLiveNativeSelection = false）→ 将原生 Range 设到 blk#0:0（不派发 selectionchange）→ 派发非指针 focus → 断言恢复到末块`。
   - 明确记录已知边界：若 `setSelection` 已按非空 Range 将标志记为 `true`，此后外部清空原生选区且浏览器未派发 `selectionchange`，随后的非指针 `focus` 仍会早退（`focus` 回调内 Blink 已将 `rangeCount` 合成成 `1`，无法区分进入前是否为空）；本缺陷与绘图关窗路径不触发此边界，本轮不处理。
2. **采纳 §2.2（用例 2 断言点前移）**：
   - 同任务内 `pointerdown` → `focus`（此时原生 `rangeCount === 0`）后，**立即在写入 `blk#0:0` 之前断言**：原生选区仍为空（`rangeCount === 0`）、未被 `_handleRootFocus` 误恢复为末块，且未触发任何 `selection-change`；然后再写入 `blk#0:0` 并派发 `selectionchange`，断言最终正常落到 `blk#0:0`。
3. **采纳 §3（`_restoreCachedTextOnRootFocus` 的 `_canNotify` 守卫）**：
   - 仅在 `this._canNotify` 为 `true` 时才置 `this._preventScroll = true` 并调用 `this.notify()`，避免在 `transactions.isActive` / `isUpdating` / `isComposing` 期间将 `_preventScroll` 滞留到后续其他 `flush()`：
     ```ts
     if (this._canNotify) {
         this._preventScroll = true;
         this.notify();
     }
     this._armSuppressFocusScroll();
     return true;
     ```

### 5.2 实机复核补充记录

- 用户已在重启后的最新安装版上按 4 步复现清单实机确认：**点击浮窗右上角 `×` 关闭必跳回顶部，点击窗外暗色遮罩关闭不跳**，与本文档 C1–C5 根因链及实验 D 完全一致。

### 5.3 最终签核实施范围

- **生产代码（仅 Muya 引擎 3 文件）**：
  1. `packages/muya/src/selection/index.ts`（按 §3.3 + §5.1.3 落地）
  2. `packages/muya/src/editor/index.ts`（`_restoreSelection` 空分支补 `refreshNativeSelectionPresence()`）
  3. `packages/muya/src/muya.ts`（`blur(true)` 补 `markNativeSelectionCleared()`）
- **测试代码**：
  1. `packages/muya/src/selection/__tests__/rootFocusSelection.spec.ts`（6 组单测，用例 2/3 按 §5.1.1–2 落地）
  2. `packages/desktop/test/e2e/excalidraw.spec.ts`（先红后绿，关窗前记录 `getSelectionState()`，断言末块且 `|delta| < 50`，覆盖无图、中部有图、末尾连续与末尾插字）
- **明确不动**：`adjustSelectionForInlineEdit`、`editor.vue` 的 `y < 100`、`app.vue` 还焦目标、`mediaViewer` 裸 `focus()`。

**双方共识已 100% 达成，审查回合结束。**
