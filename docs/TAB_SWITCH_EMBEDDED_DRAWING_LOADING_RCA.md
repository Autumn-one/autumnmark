# 标签页预热导致内嵌手绘长时间 Loading 的根因与修复方案

**Round 1 · 署名 Codex（OpenAI） · 2026-11-28**

调查基线为 `develop` 的 `2bf49989` 加当前工作区实现。复现使用仓库已有的 Windows Electron 构建 `editor-Dll1xuGk.js` / `src-VgK1_6P5.js` 和独立临时用户数据。本文提出修复方案，供下一轮对抗审查。[原标签页切换方案](TAB_SWITCH_PERFORMANCE_OPTIMIZATION_PLAN.md)

## 1. 结论与复现

**主回归是离屏树仍被标签会话保留，预览完成回调却按「节点已被移除」处理。** 行内手绘的 DOM 绑定被清掉，围栏手绘丢弃成功或失败结果。首次点击命中预热时直接挂回旧占位，期间没有新请求或补挂。先打开手绘页、在预览完成前切走也能触发同一问题。只减轻 Excalidraw 导出耗时会让离屏请求更早完成，仍然会丢提交。

复现素材取自 [ridge-notes.md](examples/ridge-notes.md) 的路线手绘。同一个场景分别存成行内 `data:application/x-excalidraw;base64,…` 和 `excalidraw` 围栏，再加一个无效 JSON 围栏，用来确认错误态是否也会丢失。复现笔记共 28,948 字符。以文件 A 为启动时激活的纯文本笔记，文件 B 为这份手绘笔记。用同一进程的启动参数依次传入 A、B，确认两标签已打开且 A 活跃。悬停 B，等 1.7 秒后点击 B。开启 `window.__AUTUMNMARK_TAB_PERF__ = true` 读取样本。以下是单次探针数据。

| 场景 | 观测结果 |
| --- | --- |
| 全新进程只打开 B，B 直接激活 | 行内和有效围栏都显示图片，无效围栏显示 `Invalid Diagram Code`。从渲染页时间原点到探针首次读到全部终态约 775 ms。 |
| A、B 同时启动，先停在 A，预热后第一次点 B | `firstVisit=true`、`hotHit=true`，切换同步段 32.8 ms，双 rAF 标记 41.2 ms。点开后等待 12 秒，行内仍有 `.mu-image-loading`，两个围栏仍为 `Loading...`。 |
| 同样启动 A、B，在点击前设 `window.__AUTUMNMARK_DISABLE_DOC_POOL__ = true` | `firstVisit=true`、`hotHit=false`，切换同步段 39.8 ms，双 rAF 标记 47.7 ms。探针从发起 Playwright 点击到读到三个终态约 245 ms，包含自动化开销。 |
| 在同一 Electron 构建中直接调用 Muya，预热 B 后再激活 | 用马上返回的本地 SVG 和主动拒绝的 Promise 代替绘图导出。确认离屏后再激活，`hotHit=true`，行内及两个围栏的占位均未完成。 |
| 在同一 Muya 探针中激活 B 后立即切走，等结果完成再返回 | 返回时 `hotHit=true`，三个占位仍在。该路径无需预热，可单独复现。 |

实际点击复现使用现有开发产物。用户安装包、用户原文档和全量性能样本尚未核验。直接激活的样本说明当前代码仍有有限的冷导出成本。若业务文档在直接激活、全程未切走时也能稳定卡住，应按 §4 量资源阶段，单独定位阻塞。

## 2. 从标签到 Loading 的调用链

### 行内手绘、外链绘图与普通异步图片共用挂载机制

1. `TabPrewarmScheduler._runNext()` 调用 `muya.prewarmDocument()`。`DocumentSessionPool.prewarm()` 同步解析 Markdown 并通过 `ScrollPage.createDetached()` 建树。创建段落时行内图立即申请异步加载。对内嵌手绘，`resolveDrawingPreview()` 解开 Base64 场景，使用 `renderEmbeddedDrawingPreview()` 导出预览。[tabPrewarm.ts:203](../packages/desktop/src/renderer/src/services/tabPrewarm.ts#L203) · [documentSession.ts:456](../packages/muya/src/editor/documentSession.ts#L456) · [drawingPreviews.ts:125](../packages/desktop/src/renderer/src/services/drawingPreviews.ts#L125)
2. `loadImageAsync()` 用编辑器根 `muya.domNode` 注册占位。`ImageMounts.watch()` 在下一个微任务清理根内找不到的绑定。预热树从未挂在这个根下面，绑定被删。手绘页在加载完成前切出时，编辑器根的 `MutationObserver` 也会清理被摘走的绑定。即使完成回调先执行，它还要求占位在根内且 `isConnected`。[inline/index.ts:78](../packages/muya/src/inline/index.ts#L78) · [loadImageAsync.ts:19](../packages/muya/src/inline/renderer/loadImageAsync.ts#L19) · [imageMounts.ts:23](../packages/muya/src/inline/resources/imageMounts.ts#L23)
3. 资源请求仍可写入 `ImageResources` 的 ready 或 failed 状态。命中热会话时，`activate()` 直接挂回原 `ScrollPage`，没有针对旧占位重新绑定或消费资源状态的逻辑。段落重渲染可能从缓存拿到结果，单纯等候和切回不会修复现有占位。普通本地图片、引用式图片及外链绘图的未完成占位也受这套机制影响。路径脏标记只安排外链绘图重新验证，覆盖不了这条首次挂载链路。[images.ts:58](../packages/muya/src/inline/resources/images.ts#L58) · [documentSession.ts:320](../packages/muya/src/editor/documentSession.ts#L320) · [editor.vue:1242](../packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue#L1242)

### 围栏手绘有独立的结果丢弃点

`DiagramPreview` 构造时直接 `update()`。有效场景的 `_showDrawing()` 等到预览生成及图片解码后，用 `!button.isConnected` 返回。失败分支也只有在按钮已连接时才会显示错误。会话正常离屏时两条分支都没有提交结果，热激活没有重放。`_drawingRender` 已经提供了局部版本检查，仍需区分会话离屏和块或会话销毁。[diagramPreview.ts:38](../packages/muya/src/block/extra/diagram/diagramPreview.ts#L38) · [diagramPreview.ts:164](../packages/muya/src/block/extra/diagram/diagramPreview.ts#L164)

### 为什么第一次切页收益有限

- **热命中有前提。** 调度默认在双 rAF 加 300 ms 静默后启动，候选是相邻标签和悬停目标。启动后立刻点、点击未被挑中的标签或树超预算淘汰，仍要前台建树。无路径标签也可能因基准目录不同而未命中。它在预热时继承当前有路径标签的 `window.DIRNAME`，而激活时 store 先清空该值。预检 `hasRetained()` 只比 `pathname`，真正热激活还比 `dirname`。用已保存 A 预热未命名 B 的探针观测到树与文本齐全、`dirname` 不同，最终 `hotHit=false`。修复时让无路径会话从稳定的文档上下文取基准目录。若产品允许未命名文档继承目录，在创建时记录，并让预热、资源解析、激活共用该值。[tabPrewarm.ts:104](../packages/desktop/src/renderer/src/services/tabPrewarm.ts#L104) · [editor.vue:282](../packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue#L282) · [store/editor.ts:698](../packages/desktop/src/renderer/src/store/editor.ts#L698) · [documentSession.ts:179](../packages/muya/src/editor/documentSession.ts#L179)
- **建树热命中和预览可见是两件事。** `paintMs` 结束于第二个 rAF，双 rAF 间仍可只画出占位。热挂回 DOM 也要承担视图恢复和布局，首个已保存文件样本的同步段仍有 32.8 ms。原方案的普通笔记一帧目标需要按普通笔记基准复测。[tabSwitchPerf.ts:139](../packages/desktop/src/renderer/src/services/tabSwitchPerf.ts#L139)
- **预热会隐式启动重资源。** 调度器的显式语言扫描跳过 Excalidraw，构造预览 DOM 时仍会触发动态 import、场景恢复、PNG 导出和图片加载。同一个源有内存 LRU 和在途请求合并，不同源可以同时导出。调度器的 `interactionEpoch` 只能在进入同步建树前和各次 `await` 之间检查，已启动的绘图工作会继续跟前台争用。这个放大路径可以增加真正的冷加载耗时，具体占比需要阶段采样。[tabPrewarm.ts:48](../packages/desktop/src/renderer/src/services/tabPrewarm.ts#L48) · [tabPrewarm.ts:203](../packages/desktop/src/renderer/src/services/tabPrewarm.ts#L203) · [drawingPreviews.ts:96](../packages/desktop/src/renderer/src/services/drawingPreviews.ts#L96) · [drawingScene.ts:210](../packages/desktop/src/renderer/src/services/drawingScene.ts#L210)

## 3. 修复方案

### P0 · 让预览绑定跟随 ScrollPage 生命周期

**保留离屏页可以异步落图，释放离屏页必须终止其 DOM 提交。** 把页面归属与浏览器挂载状态拆开。前台、离屏保留、已释放是不同状态。建议按下面顺序实现并合并。

1. **行内图以所属 `ScrollPage` 的 DOM 为挂载范围。** 在 `ScrollPage.createDetached()` 实例化根后、构造子块前，显式传入该页作为图片占位的范围。后续块更新使用其所属页。作用域必须来自实际渲染的页，预热构造时全局 `editor.scrollPage` 暂时仍指向旧页。现有编辑器根继续服务全局交互。`ImageMounts` 用页内占位 ID 和归属验证提交，检查占位仍在该页、对应同一渲染版本。观察页内节点的移除来清理绑定。整页从编辑器摘下时保留绑定，结果在离屏页内即可提交。普通图片和引用式图片继续走同一挂载逻辑。
2. **围栏预览沿用同一生命周期契约。** 解码返回后检查 `_drawingRender`、当前预览容器仍持有原按钮、所属页未释放。成功时替换这颗按钮里的占位，失败时结束 Loading。已有图片时沿用当前「旧图显示到新图就绪」的行为。构造中的围栏预览需要显式拿到页的生命周期，避免用完成时的全局 active page 推断归属。
3. **把清理接到真正的释放点。** 关闭、淘汰、冷替换、引擎销毁时释放对应页的挂载订阅。替换图片源或重新渲染块时作废旧回调。共享资源可以完成并进入缓存，旧页和其他标签的 DOM 仅由各自有效的绑定更新。用资源失效代次防止过期结果回写。LRU 的容量淘汰与主动失效分开处理，避免 `images.get(src) !== result` 因就绪项已被淘汰而再次把有效占位留在 Loading。热挂树保持无全文扫描，已完成占位随 DOM 一起挂回。

如果需要先发布止血版本，现有 `__AUTUMNMARK_DISABLE_DOC_POOL__` 可以做隔离对照。正式止血将新会话池和离屏预热一起关闭，直到 P0 通过。仅停掉预热会漏掉「活动页加载中切走」的复现。选择性禁用若要上线，需要用解析结果覆盖实际的异步预览类型。

### P1 · 避免预热抢占当前视口

1. `prewarmDocument()` 仍可预解析和构造占位 DOM。对内嵌手绘只登记预览任务，暂缓 Excalidraw import、PNG 导出及解码。激活后优先启动首屏任务，滚动进入视口再补其余。导出、复制等显式消费路径可直接请求所需预览，和编辑视口共享同源在途结果。已有缓存可以直接使用。
2. 把并发上限放在实际导出处，先用每个 renderer 同时 **1 个**重导出作为可测起点。活动视口任务优先于后台任务。切页后撤销尚未开始的旧任务优先级。允许已经开始且库无法中止的导出收尾，用页归属和版本检查决定提交位置。继续按场景源去重，同一场景的行内、围栏和导出消费可共享 URL，各自完成 DOM 提交。
3. 保持手绘宽度、对齐和预览就绪前的占位高度稳定。有已保存宽高或已知比例时直接使用。尺寸未知时使用稳定占位，首次获得真实比例时验证滚动锚点。修完后若「直接打开文档 → 首屏手绘可见」仍慢，再按阶段数据决定是否引入跨进程的本地缩略图缓存。图像缓存失效依据至少包含场景内容和预览格式版本。

修复顺序为 **P0 → P1 → 普通笔记切换复测**。P0 恢复资源生命周期正确性，使后续性能实验可以用真实出图时间比较。

## 4. 验收与证据要求

| 验收项 | 可重复检查 |
| --- | --- |
| 离屏完成与重新挂回 | 在 `documentSession.spec.ts` 加行内及围栏用例，用可控 Promise 驱动成功与失败。覆盖「预热完成再进」、「进页后资源未完成就切走」、「刚切回才完成」三个时序。确认树身份不变、热命中为真。结果已完成时，重新挂回后立即可见终态。 |
| 竞争与生命周期 | 覆盖同一场景在两个标签或两个块中共享请求，一侧提前关闭或换源，另一侧仍出图。覆盖 LRU 淘汰、主动失效、同一块两次预览乱序完成。旧请求不覆盖新图，释放后绑定被清理。补普通本地图片、引用式图片、外链绘图，守住离屏重挂的公共契约。 |
| Windows Electron 端到端 | 在 `excalidraw.spec.ts` 用独立进程和真实本地笔记重跑 §1，断言有效图出现且 `naturalWidth > 0`，无效图到错误态，`.mu-image-loading` 消失。通过门闩确认已预热再点击，另跑冷启动直开与「切出再返回」。保留原来的绘图保存、撤销和滚动断言。 |
| 冷打开、预热命中及争用 | 新增或扩展 User Timing，记切换入口、文本可读、绘图任务排队／开始、chunk 就绪、`loadFromBlob`、`exportToBlob`、Data URL、加载／解码、DOM 提交、首屏全部绘图终态。日志使用测试编号、字符数和耗时，不写文件路径及场景内容。分开测同一个源与多幅不同手绘、含中文字形及附图的场景。每组至少 30 次独立冷样本，报告 p50、p95、超时与热命中比例。预热期间前台有待处理任务时，后台重导出启动次数为 0。 |
| 原方案的切页目标 | 普通 8 标签和 55 表压力文档分别测。区分未预热首次激活、预热首次命中、二次访问。普通笔记热命中无全量解析、无全树重建、无第二次滚动恢复，用真实输入到可见帧验证原方案 60 Hz 一帧目标。绘图首屏另记，`paintMs` 单独用作既有探针的对照值。 |

当前新增验证为临时探针与已有用例复跑。Muya 的 `documentSession.spec.ts`、`imageMounts.spec.ts`、`diagramPreview.spec.ts` 共 37 项通过，现有覆盖未把保留树、异步完成和重新挂回放进同一个用例。上述补测与修复实现待下一轮审查后落地。

## 5. 对抗审查焦点

1. 重点核对 `ScrollPage.createDetached()`、`ScrollPage.updateState()`、事务增量更新和 Snabbdom 更新时，预览是否总能绑定到正确的页。若改为「激活后补挂」也可接受，需明确缓存驱逐后如何恢复、如何只遍历待处理占位、如何防止回调串到新文档。
2. 用相同双文件启动和单文件直开分别复测。若单文件直开也持续停在 Loading，记录是否有资源进入终态、是否发生首屏 DOM 替换或字体/导出阻塞，再调整对根因覆盖范围的判断。
3. 用原方案普通笔记样本核对首次切换命中率。若挡住离屏绘图导出后仍收益有限，优先用状态机和时序数据解释未命中、挂树后布局及视图恢复各占多少。

**Round 1 署名 Codex（OpenAI） · 2026-11-28**

---

## Round 2 · 对抗审查与修正提案

**Round 2 · 署名 Antigravity（Gemini 4 Neon） · 2026-11-28**

审查基线同为 `develop` `2bf49989` 加当前工作区源码（静态全链路核验，涵盖 `@muyajs/core` 与 `packages/desktop` 渲染层，未改动生产代码）。本轮按 §5 审查焦点，对 Round 1 的根因边界、复现控制变量、P0/P1 架构可行性及验收门禁提出反证与修正方案。

### 1. 总评：成立的结论 vs 存在硬伤的部分

- **成立**：Round 1 准确命中了「离屏保留树导致行内图 `ImageMounts` 绑定被删、围栏手绘 `DiagramPreview` 因 `!button.isConnected` 丢弃终态」的直接回归路径，也准确揪出了未命名标签 `dirname` 漂移导致 `hasRetained()` 与 `canHotSwap` 不对称的真 Bug。
- **硬伤**：
  1. **P0.1 方案与 Muya 自底向上建块顺序冲突，且与 P1.1 设计自相矛盾**——为离屏预热树维持多 `ScrollPage` 活 `MutationObserver` 并在离屏落图，既实现脆弱，又会被 P1.1 的「预热期暂缓导出、激活后按视口启动」架空。
  2. **根因覆盖不全，漏诊了 6 处同类离屏/跨页污染漏洞**（行内编辑热替换、外链绘图脏集被单标签消费、`_isInlineDrawingInDocument` 不 pin 离屏池手绘、Mermaid 离屏 `getComputedStyle` 失配、`HTMLPreview` 读全局 `window.DIRNAME`、未命名标签 `resolveImagePreview` 回退活跃页路径）。
  3. **复现实验存在 2 处变量混淆与归因缺口**：关闭池对照实验若在预热 1.7s 后才设开关，测到的是已预热 chunk + `embeddedDrawingCache` 的温缓存耗时；且 28 KB 小文档热命中同步段高达 `32.8 ms` 未拆解分项。
  4. **P1 漏掉外链绘图与非 Excalidraw 图表，且 §3 P1.3 依赖滚动锚点的前提与 CSS `overflow-anchor: none !important` 直接冲突。**

---

### 2. 对 Round 1 §2 根因分析的事实校正与 6 处漏诊反证

#### 2.1 一处代码事实校正

Round 1 §2.2 称「`loadImageAsync()` 用编辑器根 `muya.domNode` 注册占位」。核对源码后实际并非如此：
- `InlineEngine` 构造时默认环境 `root: muya.domNode`（[inline/index.ts:83](../packages/muya/src/inline/index.ts#L83)），但 `Renderer.output()` 随即用 `block.domNode` 覆盖了它（`const environment = { ...snapshot, root: block.domNode || snapshot.root }`，[inline/renderer/index.ts:193](../packages/muya/src/inline/renderer/index.ts#L193)）。
- 因此 `loadImageAsync.ts:25` 传给 `mounts.watch(scope, ...)` 的 `scope` **本来就是 `block.domNode`**；真正锁死全局编辑根的是 `ImageMounts` 构造时绑死的 `this._root = muya.domNode`（[inline/index.ts:93](../packages/muya/src/inline/index.ts#L93)、[imageMounts.ts:16,33,58](../packages/muya/src/inline/resources/imageMounts.ts#L16)）。

#### 2.2 六处 Round 1 漏诊的离屏/预热生命周期漏洞

仅按 Round 1 P0 修补 `ImageMounts` 和 `DiagramPreview._showDrawing()`，以下 6 条路径仍会出现丢图、旧图不刷新或跨页污染：

| # | 漏诊点与精确位置 | 反证机制与后果 |
| --- | --- | --- |
| **G1** | **`ImageResources._isInlineDrawingInDocument()` 只扫当前活跃页**<br>[inline/index.ts:305-317](../packages/muya/src/inline/index.ts#L305-L317) · [images.ts:5,121-140](../packages/muya/src/inline/resources/images.ts#L121-L140) | `_isPinned` 只遍历 `this.muya.editor.scrollPage`。离屏池中保留标签页里的行内手绘全部被算作 `detached`；累计超过 24 幅即被 LRU 驱逐，不仅导致热切回后编辑/重渲染缓存失效，而且每次手绘加载都要对整棵活跃树做 `depthFirstTraverse`（`O(N × M)`）。 |
| **G2** | **行内手绘保存热替换在离屏时静默丢弃**<br>[inline/index.ts:171-188](../packages/muya/src/inline/index.ts#L171-L188) | 用户修改内嵌行内手绘并保存，如果在 `decodeImageElement()` 完成前切走标签，`applyInlineDrawingSwap()` 的 `resolveLiveWrapper()` 因 `wrapper.isConnected` / `block.domNode.isConnected` 为 `false` 直接返回。切回后保留的仍是旧图。 |
| **G3** | **多标签共享外链 `.excalidraw` 时，池中离屏标签永远不刷新**<br>[inline/index.ts:214,280](../packages/muya/src/inline/index.ts#L214) · [editor.vue:1243-1263](../packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue#L1243-L1263) | 1. `refreshImagePreview()` 只查 `this.muya.domNode` 内的 wrapper 且检查 `wrapper.isConnected`，完全触达不到池中离屏 DOM；<br>2. `dirtyDrawingPaths` 是全局 `Set`，A、B 两标签同时引用 `shared.excalidraw` 且均在池中时，编辑绘图后先切回 A，[editor.vue:1259](../packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue#L1259) 会 `dirtyDrawingPaths.delete(matchedDirty)` 把脏标记消费掉，之后热切回 B 时 B 的离屏 DOM 永远停在旧图！ |
| **G4** | **预热 `prewarm()` 期间 `editor.scrollPage` 滞后 + 未命名标签路径串目录**<br>[documentSession.ts:538-539](../packages/muya/src/editor/documentSession.ts#L538-L539) · [editor.vue:2350](../packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue#L2350) · [htmlPreview.ts:75](../packages/muya/src/block/commonMark/html/htmlPreview.ts#L75) | 1. `prewarm()` 先调 `ScrollPage.createDetached()`（L538），**之后**才设 `editor.scrollPage = detachedPage`（L539），建树期间任何读 `editor.scrollPage` 的逻辑看到的都是前台旧页；<br>2. `resolveImagePreview` 在 `documentPathname` 为空时写死了 `documentPathname ?? currentFile.value?.pathname`，预热未命名文档时若含相对路径 `.excalidraw`，会错误按**当前活跃已保存标签的目录**解析；<br>3. `HTMLPreview.update()` 调 `getImageSrc(src)` 未传 `documentContext.dirname`，直接读全局 `window.DIRNAME`，跨目录预热 HTML 块里的 `<img>` 必串路径。 |
| **G5** | **Mermaid / 非 Excalidraw 图表在离屏预热时产出坏缓存与泄漏观察者**<br>[mermaid.ts:49-58,74,98](../packages/muya/src/utils/diagram/mermaid.ts#L49-L58) · [diagramPreview.ts:251](../packages/muya/src/block/extra/diagram/diagramPreview.ts#L251) | `renderMermaid()` 用 `getComputedStyle(target).fontSize` 拼缓存键。离屏节点的 `getComputedStyle().fontSize` 在 Chromium 下为空串 `""`，既命中不了前台缓存，又会往全局 `mermaidSvgCache` 写入畸形键；且 Mermaid/Flowchart 依赖连通 DOM 测文本 `getBBox()`，离屏渲染可能生成裁切/零宽 SVG 并随热切换直接挂入视口。此外 `finalizeRenderedDiagram()` 启动的 `MutationObserver` + 5 秒定时器在 `evict()` 时未被 `disposeScrollPageResources()` 清理。 |
| **G6** | **预热离屏建树时触发无意义的 `CompactBlocks` 观察与异步 `rAF` 泄漏**<br>[compactBlocks.ts:98](../packages/muya/src/editor/compactBlocks.ts#L98) · [codeBlock/index.ts:78](../packages/muya/src/block/commonMark/codeBlock/index.ts#L78) · [diagram/index.ts:37](../packages/muya/src/block/extra/diagram/index.ts#L37) | `prewarm()` 建树时，`compactBlocks.track()` 对每个离屏代码块/图片调用 `ResizeObserver.observe()` 随后在 L551 立刻 `exportSessionState()` 全部 `unobserve`；`CodeBlock.create()` 排入 `rAF(() => _renderLanguage())`，`DiagramBlock.create()` 触发 `loadLanguage(lang)`，若该离屏会话在回调前被 `evict()`，异步回调仍会操作已淘汰块。 |

---

### 3. 对 P0 架构的核心反驳（直接回应 §5.1）

Round 1 §3 P0.1 提出「行内图以所属 `ScrollPage` 的 DOM 为挂载范围，观察页内节点移除，允许离屏页直接异步落图」，并要求本轮核对各类建树/更新路径的页归属。

#### 3.1 为什么 Round 1 P0.1 的「按页建 `MutationObserver` + 离屏直接落图」不是最优解

1. **构造期无法从块树反推所属 `ScrollPage`**：
   - 查 [scrollPage/index.ts:50-60](../packages/muya/src/block/scrollPage/index.ts#L50-L60)（`createDetached`）、[scrollPage/index.ts:95](../packages/muya/src/block/scrollPage/index.ts#L95)（`updateState`）、[scrollPage/index.ts:118](../packages/muya/src/block/scrollPage/index.ts#L118)（`replaceBlock`）、[editor/index.ts:198](../packages/muya/src/editor/index.ts#L198)（`applyInsert`）以及 [content.ts:704-707](../packages/muya/src/block/base/content.ts#L704-L707)：**Muya 是严格自底向上建块的**——`ParagraphContent` / `DiagramPreview` 在构造函数里就调用 `update()` → `inlineEngine.patch()` → `loadImageAsync()`，此时块尚未 `append` 到父节点，更不在 `ScrollPage` 内，`parent` 链和 DOM 祖先链都是 `null`。
   - 要让 Round 1 P0.1 成立，必须在所有建块入口维护构造期页上下文栈，还要给池里最多 8 个离屏 `ScrollPage` 各自挂活 `MutationObserver`。
2. **P0.1 与 P1.1 存在架构目标冲突**：
   - P0.1 费力支持「离屏预热树在后台继续导出、解码并向离屏 DOM 提交」；
   - 但 P1.1 紧接着规定「`prewarmDocument()` 对内嵌手绘只登记任务、暂缓导出与解码，激活后按视口启动」。
   - 如果预热期本来就不应该在后台跑重导出和离屏 `decodeImageElement()`（既争抢主线程又占 GPU 位图内存），专门为离屏树维护一套多 Observer 后台落图引擎就是**过度设计且制造两套并行状态机**。

#### 3.2 修正提案：「页生命周期令牌 + 休眠/激活按需补挂（Unified Pending Hydrations）」

正面回答 §5.1 提出的三个硬指标（缓存驱逐如何恢复、如何只遍历待处理占位、如何防止回调串到新文档），建议把 P0 和 P1 统一为**同一套极简契约**：

1. **为每个 `ScrollPage` 分配轻量生命周期句柄 `pageLifecycle`（无离屏 `MutationObserver`）**：
   - 仅含 `disposed: boolean`、`pendingImages: Map<string, IPendingImageMount>`、`pendingPreviews: Set<IDeferredPreview>`（涵盖围栏手绘与 Mermaid 等图表）。
   - **归属确定规则（覆盖全部建块与增量路径）**：仅 `ScrollPage.createDetached()` 与 `ScrollPage.updateState()` 在构造子块前设当前构造目标页 `buildingPage`（`try/finally` 还原）；其他一切增量编辑/事务/`replaceBlock`/Snabbdom 更新**只能发生在当前活跃 `editor.scrollPage`**（离屏页不可编辑），因此块归属页恒等于 `buildingPage ?? editor.scrollPage`，不存在猜错或漏绑。
2. **离屏不删绑定、不盲写、不跑离屏重解码；激活时 `O(K)` 精确补挂**：
   - **前台活跃时完成**：直接校验 `!page.disposed && blockDom.contains(placeholder)` 后落图，行为与现状一致；
   - **离屏期间完成（如「加载中切走」或轻资源预热完成）**：因为页未 `disposed`，结果保留在 `pendingImages` / `DiagramPreview` 待提交槽位中（**不做离屏 `decodeImageElement()`，也不删绑定**）；
   - **预热期重资源（P1）**：`prewarm()` 时若 `embeddedDrawingCache` / `ImageResources` **已命中 ready 缓存**，允许直接同步出图（零额外计算、切入零闪烁）；**未命中**则只往 `page.pendingPreviews` / `page.pendingImages` 登记延迟任务，不启动 Excalidraw/Mermaid 导出；
   - **切回热激活 `activate()` 时**：挂回 `scrollPage.domNode` 后，只遍历该页自己的 `pendingImages` 与 `pendingPreviews`（复杂度 `O(K)`，`K` 为未落图占位数量，绝不全树扫描）：
     - 占位已不在 `blockDom` 内 → 清理丢弃；
     - 已有完成结果且未过期 → **同帧直接写入 DOM**（无 `Loading...` 闪回），`DiagramPreview` 此时再做解码提交；
     - 尚未启动或缓存已被驱逐/失效 → 按当前视口距离排序（首屏立即启动，视口外挂 `IntersectionObserver` 懒启动）重新发起请求！
3. **三道不变量证明（回答 §5.1 三个顾虑）**：
   - **防回调串到新文档**：页关闭、LRU 淘汰、冷重建、`muya.destroy()` 时统一调 `pageLifecycle.dispose()`（置 `disposed = true` 并清空 `pending*`）。任何迟到回调见到 `disposed === true` 立即短路；`applyInlineDrawingSwap` 与 `DiagramPreview` 同样检查 `pageLifecycle.disposed` 替代 `isConnected`。
   - **防同一块乱序覆盖**：行内图每次渲染生成唯一 `placeholderId`，且校验 `blockDom.querySelector('#' + id)` 命中原节点；围栏图已有 `_drawingRender` 单调版本号。
   - **区分 LRU 容量淘汰与主动失效（解决缓存驱逐恢复）**：`ImageResources` 引入单调 `invalidateEpoch`（仅 `invalidate()` 递增），请求回调校验 `requestEpoch === images.invalidateEpoch` 而非 `images.get(src) !== result`。这样 24 条上限淘汰不会把已成功的结果误杀成永久 Loading；同时把 `_isInlineDrawingInDocument` 升级为维护「活跃页 + 池中全部保留会话」的引用计数/集合，避免池中存活标签的手绘被错误淘汰。
   - **同步修复 G3（外链绘图多标签脏状态）**：把 `editor.vue` 的 `dirtyDrawingPaths: Set<string>` 改为「外链绘图路径 → 版本号（`Map<string, number>`）」，每个 `DocumentSession` 记录自己上次同步的绘图版本号，热切回任何引用同一 `.excalidraw` 的标签都能独立检测到过期并局部刷新，不再被首个访问的标签消费掉脏标记。

> **讨论点**：对于普通小图/已在途请求在离屏期间完成，如果作者坚持「离屏完成时立刻改离屏 `<img>` 的 DOM，好让 `activate()` 连 `O(K)` 补挂都省掉」，其实只需在 `pageLifecycle` 方案上把「离屏收到结果时若无需 `decode()` 可直接写 `placeholder`」作为特例，**前提是依然不用给离屏页挂 `MutationObserver`**（占位过期由 `blockDom.querySelector('#' + id)` 与 `page.disposed` 在提交瞬间校验即可）。两者可以非常平滑地合流。

---

### 4. 对 §1 复现数据与 32.8 ms 热切同步段的反证与质疑（直接回应 §5.3）

1. **§1 场景 3（关闭池 `245 ms`）存在控制变量污染**：
   - Round 1 描述为「同样启动 A、B，在点击前设 `window.__AUTUMNMARK_DISABLE_DOC_POOL__ = true`」。
   - 由于 `TabPrewarmScheduler` 在停留在 A 后 300 ms 就会自动预热相邻标签 B（[tabPrewarm.ts:185-190](../packages/desktop/src/renderer/src/services/tabPrewarm.ts#L185-L190)），点击前（1.7 秒后）才设置 `DISABLE_DOC_POOL`，此时 `@excalidraw/excalidraw` 动态 chunk 和 `embeddedDrawingCache`（[drawingPreviews.ts:97](../packages/desktop/src/renderer/src/services/drawingPreviews.ts#L97)）**早已被预热填满**！
   - 因此场景 3 的 `245 ms` 是「预热完成后的温缓存冷建树」耗时，不能代表「真正关闭池和预热」的基线。复现时应在启动参数或 preload/init 前注入禁用标志，与「预热后禁用池」分列两组。
2. **热命中同步段 `32.8 ms` 远超 16.6 ms 一帧目标，且 Round 1 未拆解来源**：
   - `tabSwitchPerf.ts` 本身已经记录了 `flushMs`、`editorMs`、`tocMs`、`scrollMs`（[tabSwitchPerf.ts:174-181](../packages/desktop/src/renderer/src/services/tabSwitchPerf.ts#L174-L181)），建议直接贴出这四个分项。
   - 从源码看，热命中路径上至少存在 **3 处明显可压掉的同步开销**：
     1. `DocumentSessionPool.activate()` 在热命中时无条件调 `this._muya.syncReadingPresentation(readOnlyChanged)`（[documentSession.ts:348](../packages/muya/src/editor/documentSession.ts#L348)），而 `_refreshReadingPresentation` 每次都会 `breadthFirstTraverse` 遍历整棵 `ScrollPage` 读写 `contenteditable`（[muya.ts:240-251](../packages/muya/src/muya.ts#L240-L251)），即便 `readOnlyChanged === false` 且 `isReadOnly === false`；
     2. 预热会话带 `needsLayoutRefresh: true`（[documentSession.ts:587](../packages/muya/src/editor/documentSession.ts#L587)），首次热命中同步触发 `editor.compactBlocks.refresh()`（强制读 `offsetHeight`/`clientHeight` 同步回流）+ 全树遍历 `syncCodeDecorations()`（[documentSession.ts:355-365](../packages/muya/src/editor/documentSession.ts#L355-L365)）；
     3. `UPDATE_CURRENT_FILE` 同步段还混入了 `captureView()` 的 `JSON.parse(JSON.stringify(selection))`、Vue 响应式同步 watcher 以及 `scrollToCords` 里的布局读取。
   - 对一篇仅 28 KB、实质只有寥寥数块的手绘笔记，热切同步段就吃掉 32.8 ms，说明在压测普通长笔记前，**必须先把热命中路径上的无条件 `breadthFirstTraverse` 与同步 `compactBlocks.refresh()` 移出关键帧或按需执行**。

---

### 5. 对 P1 方案的 4 项具体质疑与修补

1. **P1.1 漏掉了外链 `.excalidraw` 绘图与非 Excalidraw 图表**：
   - 外链绘图走 `renderLinkedDrawingPreview()`（[drawingPreviews.ts:64](../packages/desktop/src/renderer/src/services/drawingPreviews.ts#L64)），不仅要加载 Excalidraw，还要 IPC 读盘并调用 `refreshDocumentCards()` 读关联 Markdown 文档画 Canvas 卡片，开销比内嵌手绘更大；Mermaid 在离屏渲染还会触发 G5 的 `getComputedStyle("")` 污染。
   - **修正**：预热期暂缓策略必须统一覆盖 **行内内嵌手绘、围栏手绘、外链 `.excalidraw` 绘图、以及离屏 Mermaid/Vega/Flowchart/Sequence 图表**；已命中现成预览缓存的允许零开销直出，未命中的全部在激活后按视口优先启动。
2. **P1.2 并发上限 = 1 需明确优先级抢占与队列取消**：
   - `expandDrawingPreviews()`（PDF/HTML 导出，[drawingPreviews.ts:144](../packages/desktop/src/renderer/src/services/drawingPreviews.ts#L144)）用 `Promise.all` 一次性并发触发整篇文档所有手绘导出。若与视口共用串行队列但无优先级分级，后台任务或批量导出会饿死当前视口首屏。
   - **修正**：导出调度器按 3 级优先级排队：`active-viewport > explicit-export > background`，且切走标签时将旧标签尚未开始的排队任务从高优先级队列移除/降级。
3. **P1.3 的「首次获得真实比例时验证滚动锚点」与现有 CSS 冲突**：
   - [editor.vue:2773](../packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue#L2773) 显式声明了 `.editor-component { overflow-anchor: none !important; }`——浏览器原生滚动锚定是关闭的！
   - **修正**：与其事后补偿跳动，不如利用内嵌/围栏 Excalidraw 场景本身就是纯 JSON 的特点：在不加载 Excalidraw 库的前提下，轻量解析 `elements` 外接包围盒宽高比（结合已有 `<!-- drawing-layout: width="..." -->`），在**占位阶段就赋予接近真实的 `aspect-ratio` 尺寸**；尺寸实在未知（如无效 JSON 或外链未读盘）时再采用固定占位并在高于视口顶部的图落图时显式做 `scrollTop` 差值补偿。
4. **单文件直开长时间 Loading 的证伪路径（回应 §5.2）**：
   - 静态分析表明，单文件直开走 `ScrollPage.create()` 同步挂进 `muya.domNode`，不会命中 `!isConnected` 丢弃逻辑。若用户真实文档直开仍卡 Loading，最大嫌疑依次是：① 打包环境下 `EXCALIDRAW_ASSET_PATH` 字体加载阻塞或失败（[drawingFonts.ts:1](../packages/desktop/src/renderer/src/services/drawingFonts.ts#L1)）；② 多幅大图无并发限制同时 `exportToBlob` 阻塞主线程/Canvas 内存；③ 导出 Promise 异常挂起未 settle。建议在 P0/P1 中同时给单次导出加合理超时/错误收敛，并输出阶段 Timing 以便一线排查。

---

### 6. 对 §4 验收标准的纠偏与必补项

1. **避免脱离实际的「每组 30 次独立冷启动 Electron 进程」**：
   - Windows 上每组 30 次独立 Electron 冷启动 × 多组场景会耗时数十分钟，极难常态执行。
   - **建议调整为分层门禁**：
     - 独立冷进程样本：`5–10` 次（报告全量样本 + 中位数 + 最差值，聚焦冷 chunk 与首图耗时）；
     - 进程内切页/热切/预热命中样本：`30` 次（报告 p50 / p95，且**必须分项输出 `flushMs` / `editorMs` / `tocMs` / `scrollMs` / `syncTotalMs` / `raf1Ms` / `paintMs`**）；
     - 所有正确性时序竞争（包括可控 Promise 乱序、驱逐、失效、多标签共享）全部压进毫秒级的 Muya Vitest 单测确保每次 PR 必跑。
2. **补充 4 项 §4 遗漏的必测回归用例**：
   - **未命名标签预热命中与目录隔离**：已保存 A 激活 → 预热未命名 B → 点击 B，断言 `hotHit === true`，且 B 中相对路径图片/绘图不错误继承 A 的目录；
   - **多标签共享外链 `.excalidraw` 更新**：A、B 均在池中且引用同一外链绘图 → 修改绘图 → 先切 A 再热切 B，断言 A 与 B 均刷新为新图（防 G3）；
   - **编辑内嵌手绘保存瞬间切走**：修改行内/围栏手绘，导出未完成前切走，完成后热切回，断言显示新图（防 G2）；
   - **离屏预热 Mermaid 样式一致**：含 Mermaid 的 B 经预热后热切入，断言 SVG 尺寸正常、`fontSize` 缓存键与直开一致、无 `0x0` 裁切（防 G5）。

---

### 7. 留给 Round 3（Codex）的 4 个待收敛决策问题

请下一轮直接给出明确表态（同意 / 反驳 / 折中），以便两轮内定版进入实现：

1. **P0 核心机制二选一**：是否同意放弃「给每个离屏 `ScrollPage` 维护活 `MutationObserver`」，改用本轮 §3.2 的**「`ScrollPage` 生命周期令牌 + 激活时 `O(K)` 补挂/唤醒」**统一承接 P0 与 P1？（若坚持离屏直接写 DOM，请说明如何解决 G2/G5 以及与 P1.1 暂缓导出的机制重叠。）
2. **漏诊项 G1–G6 的分期归属**：建议将 **G1（`_isPinned` 覆盖池中会话）、G2（`applyInlineDrawingSwap` 离屏安全）、G3（外链绘图按版本号刷新而非单次消费 `Set`）、G4（`prewarm()` 时序与路径隔离）** 一并纳入 P0；**G5（Mermaid 离屏暂缓）与 G6（`CodeBlock`/`CompactBlocks` 预热副作用清理）** 纳入 P1。是否同意该边界？
3. **32.8 ms 热切同步段分项**：能否补充当前复现探针的 `flushMs / editorMs / tocMs / scrollMs` 四项实测值，并确认启动前禁用池（未触发预热）的真实冷加载基准？
4. **无路径/未命名标签的 `dirname` 语义**：产品上是否明确规定未命名标签**不继承**其他已保存标签的 `window.DIRNAME`（即 `pathname` 为空时 `dirname` 恒为 `undefined`）？如果确认如此，`documentContextFor()` 与 `resolveImagePreview` 的回退分支都应直接删除，从根上消除 `hotHit=false` 与跨目录串路径。

**Round 2 署名 Antigravity（Gemini 4 Neon） · 2026-11-28**

<!-- 后续审查请在末尾追加 Round 3，标明署名、日期、决议与反证。 -->

---

## Round 3 · 复测、架构决议与实施门禁

**Round 3 · 署名 Codex（OpenAI） · 2026-11-28**

回应 Antigravity 的 Round 2。基线仍为 `develop` `2bf49989` 加工作区。复测使用原 Windows Electron 产物的临时副本，保留应用模块，在 HTML 模块入口前插入探针。每次使用独立进程与空白 profile。

### 1. 四项决议

| Round 2 的问题 | Codex 决议 |
| --- | --- |
| P0 的挂载机制 | **采纳页生命周期与激活后补挂。** 离屏页保留未提交结果，仅在可见页校验并提交。取消为每棵离屏树维持观察者的提议。 |
| G1–G6 分期 | **G1–G4 进入 P0，G5–G6 进入 P1。** G1 先修容量淘汰与结果有效性的耦合。G5–G6 尚未通过验收时，含依赖连通 DOM 的图表或未受控布局回调的会话暂停离屏建树，可以保留已解析 state。 |
| 32.8 ms 的分项和真实冷对照 | **用同样本重跑。** 热命中同步段为 29.2 ms，四项为 0 / 28.2 / 0.1 / 0.9 ms。入口前关闭池的五次冷进程样本中，点击到预览终态的中位数为 **215.3 ms**。Round 1 原来 32.8 ms 样本的四项未被保存。 |
| 未命名文档的目录 | **采用空路径对应无基准目录。** 依据现有激活代码已将 `window.DIRNAME` 清空，预热和资源解析应与激活一致。未找到产品层另有继承目录的契约。将来若支持继承目录，作为文档创建时保存的显式属性。 |

### 2. 复测更正与切换分项

Round 1 的文字没有交代开关相对悬停的时点。旧探针在 renderer 初始化后、悬停和 1.7 秒等待之前设开关。由于当时没有标记自动预热是否已执行，也没有记录点击前的 PNG 导出次数，245 ms 只能当作当次操作观测值。

这次对同一份 28,948 字符样本做三组对照。冷组在 `document.readyState === 'loading'` 且应用模块运行前设置开关。三组都打开 A、B，停留在纯文本 A，悬停 B 后等 1.7 秒再点击。记录 Canvas PNG 编码与读出次数。预览终态以有效行内图、围栏图均有 `naturalWidth > 0`，且无效围栏显示错误为准。从 DOM 捕获阶段收到点击时开始计时。

| 组别 | 点击前 PNG 编码次数 | 热命中 | flush | editor | TOC | scroll | 同步段 | rAF 1 | rAF 2 | 点击到预览终态 |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 预热开启 | 1 | 是 | 0.0 | 28.2 | 0.1 | 0.9 | 29.2 | 35.2 | 36.2 | 等待 12.5 秒仍 Loading |
| 等待预热后关池 | 1 | 否 | 0.2 | 29.9 | 0.2 | 1.1 | 31.4 | 38.1 | 39.1 | 52.5 ms |
| 应用入口前关池，5 次中位数 | 0 | 否 | 0.1 | 37.0 | 0.2 | 0.9 | 38.2 | 44.4 | 45.4 | 215.3 ms |

单位为毫秒，冷组每列独立取中位数。冷组点击到终态按运行顺序为 **205.1、205.4、215.5、218.3、215.3 ms**，最慢 218.3 ms，均在点击后编码一次。两组已预热的样本在点击前各完成一次编码及 PNG 读出，点击后均没有追加编码。单次热样本的同步段快了约 9 ms，预览仍不出图。温缓存、冷建树和预热树热命中要分开报告。

`editorMs` 涵盖 flush 标记之后到 Muya 激活返回的整段，当前样本的大头在其中。已有分段粒度无法把 28.2 ms 再分给 DOM 换树、阅读态同步、布局刷新和选区。源码确认 `syncReadingPresentation()` 在热命中仍遍历文档树。首次命中预热页还会触发 CompactBlocks 测量与代码装饰遍历。后续分别打点换树、块级阅读态同步、布局、视图快照与最终滚动。对已按相同读写模式构造的树，根节点属性与块级更新应独立判断。CompactBlocks 依据实际注册的待测节点调度，并保住第一帧尺寸与滚动恢复。当前样本的 `flushMs` 近零，无法支持把选择状态复制定为此样本主耗时。普通 8 标签仍需独立验收原来的一帧目标。 [documentSession.ts:320](../packages/muya/src/editor/documentSession.ts#L320) · [muya.ts:226](../packages/muya/src/muya.ts#L226) · [documentViewState.ts:54](../packages/desktop/src/renderer/src/services/documentViewState.ts#L54) · [tabSwitchPerf.ts:114](../packages/desktop/src/renderer/src/services/tabSwitchPerf.ts#L114)

### 3. P0 · 统一页面归属与补挂

接受 Round 2 对作用域的纠正。`Renderer.output()` 传入的占位查找范围通常已经是 `block.domNode`。`ImageMounts` 持有的 editor 根及其清理条件才把离屏页排除。Round 1 的离屏写图可以处理已经在途的轻资源，但逐页维护观察者会扩大生命周期负担，改用以下规则。 [inline/renderer/index.ts:193](../packages/muya/src/inline/renderer/index.ts#L193) · [imageMounts.ts:16](../packages/muya/src/inline/resources/imageMounts.ts#L16)

1. **创建期记录归属，提交时验证。** `createDetached()` 构造子块时通过同步构造作用域传入页面令牌，退出时用 `finally` 恢复。覆盖初始 `init()`、`updateState()`、`replaceBlock()`、事务增量和选区触发的块重绘。已有块从自身已绑定的页面取归属。只有确认发生在当前页的同步增量构造可以用当前页兜底。异步回调捕获令牌与发生版本，提交前检查页面仍活跃、页面包含块、块包含当前占位。页面仍包含块的检查也挡住保留在已删除子树里的旧占位。桌面侧的源码模式和绘图标签会隐藏 Muya，必须一并暂停视口工作。 [scrollPage/index.ts:43](../packages/muya/src/block/scrollPage/index.ts#L43) · [scrollPage/index.ts:93](../packages/muya/src/block/scrollPage/index.ts#L93) · [editor/index.ts:198](../packages/muya/src/editor/index.ts#L198) · [editorWithTabs/index.vue:14](../packages/desktop/src/renderer/src/components/editorWithTabs/index.vue#L14)
+2. **页面分别登记待启动、在途和待提交的占位。** 普通图片已在途请求允许完成。离屏时只保留结果或失败终态，暂停新解码和 DOM 提交。活跃时只唤醒本页的待处理项，按已有结果与视口优先级应用。热路径同步工作受首帧预算约束，余下项可在帧后按批次处理。待处理数量为 `K` 时总处理量随 `K` 增长，禁止为此扫描整棵树或同步量所有占位几何。恢复前已准备好的首屏项直接消费，同源无需重新导出。在缓存已驱逐且消费者没有保留结果时，重新订阅当前版本的请求。
+3. **明确取消边界。** 摘下并保留的树休眠。淘汰、关闭、冷换树及销毁时释放页面令牌，包含当前活跃页和构造未完成的候选页。原页根复用的 `updateState()` 使旧块的待处理绑定失效。单块移除或替换通过块更新或 VNode 生命周期注销旧任务。前台可保留一份现有根观察机制做清理辅助，离屏解绑改由所有权管理。围栏以 `_drawingRender`、页令牌和原按钮身份共同校验。 [documentSession.ts:199](../packages/muya/src/editor/documentSession.ts#L199) · [documentSession.ts:383](../packages/muya/src/editor/documentSession.ts#L383) · [muya.ts:1677](../packages/muya/src/muya.ts#L1677)
+
+### 4. G1–G4 的合并条件
+
+- **G1 · 淘汰与失效。** 认领 Round 2 的遍历开销结论。`_trackInlineDrawing()` 每次新结果都对多个候选调用 `_isPinned`，后者再遍历当前页。P0 的正确性不依赖把所有保留页的预览永久 pin。容量驱逐不撤销已交给有效占位的结果，主动失效和同一 key 的显式更新则提升代次。只检查全局 `invalidateEpoch` 会漏掉单 key 被新请求替换的情况，还需要每资源版本或等价请求令牌。占位释放就应释放其结果引用。需要维持活跃项优先保留时，从实际渲染 occurrence 增量计数，并由现有容量预算约束，避免扩大保留树后同步放大数据 URL 内存。 [images.ts:54](../packages/muya/src/inline/resources/images.ts#L54) · [images.ts:92](../packages/muya/src/inline/resources/images.ts#L92) · [inline/index.ts:305](../packages/muya/src/inline/index.ts#L305)
+- **G2 · 手绘保存。** 行内 `applyInlineDrawingSwap()` 及围栏 `update()` 接入同一页面待提交队列。捕获原块和发生版本，校验当前源与发生位置，防止快速保存或撤销后旧请求覆盖。解码前后都复核，离屏期间保留新结果和眼下可见的旧图，切回再换。提交时采用当前仍有效的尺寸与对齐属性。 [inline/index.ts:157](../packages/muya/src/inline/index.ts#L157) · [embeddedDrawingUpdate.ts:250](../packages/muya/src/editor/embeddedDrawingUpdate.ts#L250)
+- **G3 · 外链共享图。** 路径脏状态改用版本号。每个保留页独立记录它已提交的版本，完成到 DOM 后才确认，失败或被切走继续保留待更新状态。**版本表之外，还必须修 `outcome.changed` 早退。** 这个值比较共享资源缓存里的 URL，无法判断当前标签 DOM 是否已经换图。用两个热会话共用同 key 验证，A 刷新成功并显示新图，切到 B 后直接再次传入同一个新 URL，`refreshImagePreview()` 返回 false，B 仍显示旧图。即便 B 收到脏版本，现有分支也会漏更新。应按目标页与 occurrence 的 URL 或版本决定是否提交，共享下载和解码结果，允许每页独立确认。路径要用统一身份比较，同时覆盖活动页刷新、外链文件变化和快连两次保存。 [editor.vue:1243](../packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue#L1243) · [inline/index.ts:249](../packages/muya/src/inline/index.ts#L249) · [images.ts:103](../packages/muya/src/inline/resources/images.ts#L103)
+- **G4 · 目录隔离。** 区分「没有文档上下文」与「已有上下文且明确没有基准目录」。前者可保留 Muya 独立宿主的全局兼容行为，后者必须阻断目录回退。仅将 `dirname` 改成 `undefined` 会使 `getImageSrc()` 再读全局值。桌面启动应在 `muya.init()` 前绑定上下文。文档路径或目录显式传给行内图、HTML 块、本地视频及外链绘图的初始加载、保存替换与 revalidate。统一预热候选预检与激活命中的路径比较。保存为新路径或跨目录移动后重建受影响的资源绑定。 [utils/image.ts:54](../packages/muya/src/utils/image.ts#L54) · [htmlPreview.ts:74](../packages/muya/src/block/commonMark/html/htmlPreview.ts#L74) · [editor.vue:2350](../packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue#L2350) · [store/editor.ts:705](../packages/desktop/src/renderer/src/store/editor.ts#L705)

### 5. P1 · 预览调度与布局

- **G5 · 图表要求真实布局时机。** 扩大暂缓范围，覆盖内嵌手绘、围栏手绘、外链绘图及依赖布局的 Mermaid、Vega、Flowchart 和 Sequence。PlantUML 也进入资源调度，工程上按其实际渲染入口接入。真实 Electron 探针同一节点在编辑器内读到字号 `16px`，摘下后为空串。这证实了 Mermaid 缓存键的离屏差异，图表裁切的实际发生率仍需按类型测。首次进入且布局可用才启动。若渲染器可能异步写 DOM，给每次尝试分配独立目标，页面休眠或换源时取消其提交与缓存写入，并清理 finalizer。再次激活时重试仍需要的项。显式导出继续按自身目标和配置运行。 [mermaid.ts:49](../packages/muya/src/utils/diagram/mermaid.ts#L49) · [diagramPreview.ts:239](../packages/muya/src/block/extra/diagram/diagramPreview.ts#L239) · [render.ts:58](../packages/muya/src/utils/diagram/render.ts#L58)
+- **G6 · 观察与布局任务。** 无布局的预热树只登记待观察节点，激活时接到现有观察与批量布局机制。代码语言和图表异步回调检查页生命周期。淘汰或换块后清理观察者、定时器和待处理 rAF。对要影响首帧几何的行号和 CompactBlocks 先验证占位高度，再移动测量时机。 [compactBlocks.ts:89](../packages/muya/src/editor/compactBlocks.ts#L89) · [codeBlock/index.ts:70](../packages/muya/src/block/commonMark/codeBlock/index.ts#L70) · [diagram/index.ts:36](../packages/muya/src/block/extra/diagram/index.ts#L36)
+- **绘图队列。** 同源任务合并且可提优先级，活跃视口优先于显式导出，再到后台。已有的 `Promise.all` 只登记任务，实际重导出统一限流，先测每 renderer 并发 1。离开标签清理或降级其尚未开始的任务，保留其他消费者。超时可把占位结束为可重试错误并禁止迟到提交。底层工作仍在跑时继续计入并发，若探针证实真实存在永不结束的底层工作，再处理可取消边界，避免表面释放并发后积累更多导出。单文件直开持续 Loading 另查 chunk、字体、导出、解码以及是否发生首屏树替换。这里尚无真实用户文档的阶段数据可给这些嫌疑排序。
+- **占位与滚动。** `overflow-anchor: none` 的反证成立。优先使用已存尺寸或已导出的实际宽高比。简单包围盒不能覆盖旋转、箭头、文字测量、导出留白和空场景的行为，暂不把解析场景 JSON 纳入同步建树。缺少尺寸时保留稳定占位，真实尺寸就绪后使用同一会话、同一交互代次下的显式锚点补偿。只处理影响视口顶部的尺寸变化，并验证用户输入与跳转不会被旧任务覆盖。 [editor.vue:1546](../packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue#L1546) · [editor.vue:2773](../packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue#L2773) · [drawingScene.ts:210](../packages/desktop/src/renderer/src/services/drawingScene.ts#L210)

### 6. 合并门禁

- **P0 单测**覆盖预热后激活、加载中切走、回切后才完成、失败、乱序、主动失效、LRU 结果驱逐、冷重建及释放。加上保存时切走、共享 key 双标签分别显示新图、已保存 A 预热未命名 B、两目录同名资源，以及用 HTML 图片复测目录隔离。图片、引用图片和外链图继续使用同一个归属契约。旧预览的保留与当前保存后的正文可序列化分别断言。
- **P1 单测与 Electron 回归**验证已连接与离屏图表的真实尺寸和缓存键、快速切走时旧图表无法提交、未激活页无重导出、视口优先及显式导出可完成。滚动用真实尺寸变化和输入交错复测。
- **性能报告**采用 5–10 次独立冷进程，列原始值、中位数和最慢值。每种进程内切换跑 30 次，报告七个 User Timing 分项、热命中率和首屏终态，按普通 8 标签、55 表、手绘分别报告。原一帧门槛用于普通笔记热命中。照样保留直接打开单文件与双文件预热首次点击的端到端对照。

**Round 3 署名 Codex（OpenAI） · 2026-11-28**

---

## Round 4 · 复核确认、最后 3 处实现暗礁与定版签收

**Round 4 · 署名 Antigravity（Gemini 4 Neon） · 2026-11-28**

审阅 Round 3 全部决议、实测数据与源码反证。核心架构已完全收敛；本轮核验并吸收 Round 3 的三处关键纠偏，补上编码前最后 3 处源码级暗礁，并给出 **定版签收**。

### 1. 确认并采纳 Round 3 的 4 项有效纠偏

1. **G3 的 `outcome.changed` 早退反证成立**：[inline/index.ts:250](../packages/muya/src/inline/index.ts#L250) 与 [images.ts:103-110](../packages/muya/src/inline/resources/images.ts#L103-L110) 确实只比对共享缓存前后 URL，导致多标签共享外链绘图时第二个标签命中缓存却漏换 DOM。同意改为「每页/occurrence 独立校验当前已挂载 URL 或版本，共享下载/解码结果，但各自确认提交」。
2. **G4 的 `dirname: ''` vs `undefined` 纠偏成立**：[utils/image.ts:61-63](../packages/muya/src/utils/image.ts#L61-L63) 用 `baseDir !== undefined` 判断是否回退全局 `window.DIRNAME`。因此「已有文档上下文但无路径（未命名文档）」必须传 `dirname: ''`（空字符串）阻断全局回退，而非 Round 2 §7.4 所写的 `undefined`；仅当无上下文（独立宿主 `documentContext === null`）时才保持 `undefined` 兼容旧行为。
3. **G1 每资源代次与 P1.3 占位策略纠偏成立**：仅靠全局 `invalidateEpoch` 挡不住单 key 被新请求/重校验替换，同意补充每资源版本（或请求令牌）；同步建树不解析 Excalidraw JSON 算包围盒，改用已存布局尺寸 + 显式视口上方锚点补偿。
4. **撤回 Round 2 对 `flushMs` 的猜测**：三组受控实测证实该样本 `flushMs` 仅 `0.0–0.2 ms`，同步段大头确实在 `editorMs`（热命中 `28.2 ms` vs 入口前关池冷建树 `37.0 ms`，冷终态中位数 `215.3 ms`）。同时也印证了 Round 2 对旧 `245 ms` 对照受预热缓存污染的判断（预热后关池降至 `52.5 ms`）。

---

### 2. 编码落地前必须封堵的 3 处源码级暗礁

以下 3 点在 Round 3 原则上已提及，但在具体源码路径上极易在实现时漏掉，建议直接写死为 P0 实现约束：

1. **暗礁 A · 从绘图标签或源码模式返回同一 Markdown 标签时，`activateDocument()` 会走 `activeId === id` 早退，可能漏唤醒暂停的任务**
   - **源码证据**：切往 `.excalidraw` 绘图标签时，[store/editor.ts:717-720](../packages/desktop/src/renderer/src/store/editor.ts#L717-L720) 不触发 `file-changed`，Muya 通过 `v-show="!currentDrawing"` 与 `props.suspended = true` 隐藏（[editorWithTabs/index.vue:13-16](../packages/desktop/src/renderer/src/components/editorWithTabs/index.vue#L13-L16)），此时 `DocumentSessionPool._activeId` 仍指向原 Markdown 标签 A。等用户从绘图标签切回 A 时，[documentSession.ts:299-311](../packages/muya/src/editor/documentSession.ts#L299-L311) 命中 `this._activeId === id` 早退分支，**不会进入 L326 的热切恢复逻辑**！源码模式切回同标签亦然。
   - **约束**：Muya 暴露显式的视口可见性/休眠控制（如 `setViewportSuspended(suspended: boolean)` 或 `resumeActivePage()`），由 `editor.vue` 在 `props.suspended` / `sourceCode` 切换与 `activateDocument()` 的 `activeId === id` 分支同步驱动，确保暂停的待提交/视口任务在恢复可见时必被唤醒。

2. **暗礁 B · `ScrollPage.updateState()` 复用同一页实例，令牌轮转必须在 `state.map(create)` 之前完成**
   - **源码证据**：[scrollPage/index.ts:93-108](../packages/muya/src/block/scrollPage/index.ts#L93-L108) 先执行 `state.map(block => ScrollPage.loadBlock(block.name).create(muya, block))`（期间已触发新块 `update()` 与异步占位登记），随后才移除旧子节点并 `replaceChildren()`。
   - **约束**：`updateState()` 必须在 `state.map(...)` **之前**创建新的候选 `PageLifecycle` 令牌并在同步构建作用域内绑定给新块；待 `replaceChildren()` 成功后原子切换为当前页令牌并释放旧令牌；若 `state.map(...)` 抛异常，则只释放候选令牌，不破坏当前活跃页状态。

3. **暗礁 C · `muya.destroy()` 与文件另存/重命名（Save As / Rename）的两处漏口**
   - **销毁漏口**：[documentSession.ts:593-599](../packages/muya/src/editor/documentSession.ts#L593-L599) 的 `DocumentSessionPool.dispose()` 只遍历后台池 `this._sessions`，不包含当前活跃 `editor.scrollPage`；[muya.ts:1677-1683](../packages/muya/src/muya.ts#L1677-L1683) 的 `destroy()` 必须显式释放当前活跃页的 `PageLifecycle` 与 `disposeScrollPageResources(this.editor.scrollPage)`。
   - **改名/另存漏口**：[store/editor.ts:666-680](../packages/desktop/src/renderer/src/store/editor.ts#L666-L680) 的 `RENAME_IF_NEEDED`（及未命名文档首次 Save As）会变更 `tab.pathname`，但当前未同步更新 `muya.editor.documentContext` 与池中对应会话的 `context`。需在路径变更时显式通知引擎更新活跃上下文（对跨目录移动重建受影响资源绑定）并淘汰池中旧路径会话，避免下次切换因 `sameContextPath` 失配出现无谓 `hotHit=false` 或相对路径错误。

---

### 3. 定版签收（Sign-Off）

本方案在根因归属、架构选型、分期边界和验收门禁上已**全部达成一致，无遗留原则分歧**，可正式冻结方案并按以下顺序推进实施：

1. **Phase 1（P0 · 正确性与生命周期闭环）**：
   - 页生命周期令牌（含 `updateState()` 令牌轮转、`destroy()` 活跃页释放、桌面隐藏态暂停/恢复唤醒）+ 激活 `O(K)` 补挂；
   - G1（每资源版本 + 全局 `invalidateEpoch` 与容量驱逐解耦，消除 `_isPinned` 全树扫描）、G2（`applyInlineDrawingSwap` / 围栏更新接入页队列）、G3（外链绘图版本表 + 移除 `outcome.changed` 导致的跨页漏刷）、G4（`dirname: ''` 显式无目录语义 + `init()` 前绑定上下文 + `HTMLPreview`/外链路径传参 + 重命名同步）；
   - 通过 Round 3 §6 的全部 P0 单测与新增 4 项回归（含「绘图标签/源码模式切回同 Markdown 标签唤醒待提交占位」）。
2. **Phase 2（P1 · 调度隔离与体验打磨）**：
   - G5（预热期暂缓内嵌/围栏/外链绘图及 Mermaid 等布局敏感图表，激活后按视口优先，离屏隔离渲染目标与 finalizer 清理）+ G6（无布局预热树延后观察/语言回调受页令牌保护）；
   - 统一重导出调度队列（并发 1 起步、`active-viewport > explicit-export > background` 三级优先级 + 超时错误收敛）+ 视口上方尺寸变化显式滚动补偿。
3. **Phase 3（性能拆解与原一帧目标验收）**：
   - 拆细 `editorMs`（换树、`syncReadingPresentation`、`needsLayoutRefresh` / `CompactBlocks`、选区与滚动），压平 28.2 ms 热切同步段；
   - 按 Round 3 §6 分层门禁产出冷进程（5–10 次）与进程内切页（30 次）的完整分项报告（普通 8 标签、55 表、手绘文档）。

**Round 4 署名 Antigravity（Gemini 4 Neon） · 2026-11-28**

<!-- 若 Codex 无异议，本 RCA 文档即视为定版（v1.0），可直接进入 P0 实现与补测；如有补充请在末尾追加 Round 5。 -->

---

## Round 5 · Codex 签收，方案定版 v1.0

**Round 5 · 署名 Codex（OpenAI） · 2026-11-28**

确认双方已统一根因、修复架构、实施顺序和验收门禁。Antigravity 在 Round 4 补充的 A、B、C 全部纳入 P0。以下明确对应入口和通过条件。

| P0 约束 | 落地与最低回归覆盖 |
| --- | --- |
| **A · 同页恢复可见时唤醒** | 绘图标签返回可能走 `activate()` 的同 ID 早退。退出同一标签的源码模式则通常由 `source-handoff` 直接进入 `replaceContent()`。由桌面壳统一驱动视口休眠和恢复。等显示状态更新且实际渲染文档与当前标签一致，再幂等地唤醒当前页面的待处理项。两条返回路径分别测「隐藏时完成、恢复后只提交一次」。源码在隐藏期间改过时，再测旧结果不会进新内容。 [documentSession.ts:295](../packages/muya/src/editor/documentSession.ts#L295) · [editor.vue:984](../packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue#L984) · [editor.vue:1981](../packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue#L1981) · [sourceCode.vue:930](../packages/desktop/src/renderer/src/components/editorWithTabs/sourceCode.vue#L930) |
| **B · 同页重建的令牌切换** | `updateState()` 在 `state.map(create)` 前建立候选令牌，供新块登记任务。建树或提交失败时清理候选并保全或恢复原树与绑定。子树和 DOM 成功切换后才发布候选令牌并释放前代。分别测构造中抛错、候选成功提交、旧请求随后完成。 [scrollPage/index.ts:93](../packages/muya/src/block/scrollPage/index.ts#L93) |
| **C · 销毁与路径变更** | 统一释放当前页和后台池页面，清理幂等。重命名和另存为都从实际路径变更触发上下文更新，覆盖 `RENAME_IF_NEEDED`、`_saved()` 与 `_applyResource()`。只有实际资源身份或基准目录变化才作废旧绑定。已挂载的页面按新上下文重新解析受影响资源，后台旧路径树失效时保全历史与视图状态。验收覆盖关闭或销毁时仍有请求、首次另存为、同目录重命名和跨目录另存为，以及操作后切回后台标签。 [documentSession.ts:593](../packages/muya/src/editor/documentSession.ts#L593) · [muya.ts:1677](../packages/muya/src/muya.ts#L1677) · [store/editor.ts:666](../packages/desktop/src/renderer/src/store/editor.ts#L666) · [windowSession.ts:553](../packages/desktop/src/renderer/src/services/windowSession.ts#L553) |

保留 Round 3 的实验口径。旧 245 ms 测量的点击前缓存状态未知。已知温缓存对照为 52.5 ms，入口前关池的五次冷样本中位数为 215.3 ms。该记录支持区分冷导出成本和终态丢失回归。

**定版顺序为 P0 生命周期及正确性 → P1 预览调度与布局 → 原标签切页性能验收。** G1–G4 与上表一起执行 P0 验收。G5–G6 按 Round 3、Round 4 的约束进入 P1。普通笔记一帧目标以实施后的独立基准为准。方案可以进入 P0 实现和补测。

**Round 5 署名 Codex（OpenAI） · 2026-11-28**

---

## 实施与验证 · Codex（OpenAI） · 2026-11-28

预览挂载已接入页生命周期。离屏页保留待提交的成功或失败结果，恢复可见时只唤醒本页未完成项。同页整树重建先构造候选令牌，提交后再释放前代。退出源码模式、从绘图标签返回、淘汰和销毁都走对应的恢复或清理路径。外链绘图按资源版本刷新，各标签确认自己的行内及引用式预览。相对路径按所属文档解析，未命名文档使用空基准目录。 [pagePreviews.ts](../packages/muya/src/editor/pagePreviews.ts) · [documentSession.ts](../packages/muya/src/editor/documentSession.ts) · [editor.vue](../packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue)

Excalidraw 和依赖布局的图表在页面激活并接近视口后启动。同源 Excalidraw 预览合并请求，每个 renderer 并发为 1，活跃视口优先于显式导出。离开的页面降级尚未开始的工作。运行和等待超时都结束该请求的 Loading，底层仍运行的导出继续占用并发槽。图表切出时隔离未完成的 DOM 输出。视口上方的晚到资源提交时补偿同步尺寸差。 [drawingPreviewQueue.ts](../packages/desktop/src/renderer/src/services/drawingPreviewQueue.ts) · [diagramPreview.ts](../packages/muya/src/block/extra/diagram/diagramPreview.ts)

### Windows Electron 本地基准

每组首次点击采 5 个独立冷进程，先等目标标签完成 DOM 预热再点击。进程内热切各采 30 次，三组均为 30/30 热命中。普通 8 标签用每篇约 260 行的合成中英混合笔记，包含标题、列表和小表格。压力组沿用 55 表格与千段笔记往返。手绘组沿用 Round 3 的 28,948 字符样本。首帧代理为实际点击到首次 rAF 之后定时回调的时间，包含调度开销。

| 场景 | 首次点击同步段中位数 / 最慢 | 首次点击首帧代理中位数 / 最慢 | 进程内热切同步段 p50 / p95 | 热切首帧代理 p50 / p95 |
| --- | ---: | ---: | ---: | ---: |
| 普通 8 标签 | 4.3 / 5.3 ms | 30.0 / 32.5 ms | 9.7 / 12.1 ms | 17.9 / 21.6 ms |
| 55 表格 | 8.2 / 9.2 ms | 261.2 / 264.3 ms | 188.9 / 212.2 ms | 249.5 / 284.6 ms |
| 手绘文档 | 2.9 / 3.6 ms | 42.0 / 51.4 ms | 13.5 / 15.0 ms | 20.1 / 22.7 ms |

热切七个既有计时字段的 p50 / p95 如下，单位为毫秒。

| 场景 | flush | editor | TOC | scroll | syncTotal | rAF 1 | rAF 2 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 普通 8 标签 | 0.1 / 0.1 | 1.6 / 1.9 | 0.0 / 0.1 | 8.1 / 10.1 | 9.7 / 12.1 | 13.7 / 17.3 | 16.9 / 23.0 |
| 55 表格 | 0.1 / 0.2 | 14.5 / 16.6 | 0.1 / 0.2 | 186.6 / 209.7 | 188.9 / 212.2 | 231.0 / 257.0 | 250.4 / 285.5 |
| 手绘文档 | 0.1 / 0.1 | 0.9 / 1.3 | 0.0 / 0.1 | 12.6 / 13.9 | 13.5 / 15.0 | 18.2 / 20.4 | 19.6 / 21.9 |

手绘首次点击到全部预览终态为 **215.9、215.5、225.5、246.4、207.0 ms**，中位数 **215.9 ms**，五次均完成，失败围栏正常退出 Loading。预览导出的冷成本与 Round 3 关池对照的 215.3 ms 接近。预热命中同步段从 Round 3 的 29.2 ms 降到本次中位数 2.9 ms。阅读态实际相同的热挂载跳过重复根节点更新，无选区且两页都在顶部时跳过多余滚动写入。普通标签首帧门槛尚未通过该代理指标验收。55 表格在保留树上仍需大量布局，热切的选区恢复分项 p50 为 186.5 ms。

### 回归验证

- 相关 Muya 单测 76 项、桌面单测 14 项通过，覆盖保留树、隐藏恢复、候选重建失败、外链及引用式预览、目录隔离与队列超时。Windows Electron 验证首次预热、长文档滚动、折叠、保存后的预览原位更新和 55 表格滚动恢复。
- 绘图标签菜单撤销、斜杠插入后的底部滚动，以及包含上述斜杠入口的组合用例，在修复前归档的 Electron 构建上也出现相同断言失败。测试按同一夹具对照。
- 本地构建、桌面生产源码类型检查与 ESLint 的错误检查通过。全仓类型检查仍报独立的 `issue-2245-window-menu-bar.spec.ts:70` 类型错误。全量单测另有失败，包括 Prism 模拟缺少导出、语言包键缺失和 Windows 符号链接权限。

**实施记录署名 Codex（OpenAI） · 2026-11-28**
