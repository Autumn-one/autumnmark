# AutumnMark 秋笺 · 桌面端主要功能与潜在缺陷排查

> **复验更新**　请以[第二轮真实性审查](./FEATURE_BUG_VALIDATION.md)为准。32 项中，30 项在限定条件下确认，1 项只确认了应用内部状态，1 项需明确产品预期。下文保留首轮证据及复现假设，便于对照。

2026-12-26 · 版本 `0.32.16` · [develop 基线 `c3968a07`](https://github.com/Autumn-one/autumnmark/tree/c3968a0728778dbdeefe3ac6ba4ce6065808b663)

本次将桌面端划分为 **15 个功能点**。3 个子智能体分批逐项排查，随后交叉核对调用链、对照测试和跨功能场景，共保留 **32 项潜在缺陷**。其中 7 项 P1、22 项 P2、3 项 P3。优先保护已经写入磁盘的内容，其次检查正文替换和跨文档操作。

| 证据 | 数量 | 判定依据                                                                                     |
| ---- | ---: | -------------------------------------------------------------------------------------------- |
| 实测 |   10 | 直接调用当前版本的解析、匹配、转换、存储或文件函数，使用合成输入观察结果。                   |
| 模拟 |   20 | 运行项目实际处理逻辑，模拟窗口、事件、模型回复、磁盘接口等依赖。结论限于已观测到的处理过程。 |
| 待验 |    2 | 模拟中发现状态异常，但用户能否看到该现象仍取决于实际重绘或平台安装器。                       |

本次验证集中在函数和模拟环境，未逐项进行 Electron 界面端到端复验。P1 表示可能丢失、覆盖或混用内容，P2 表示功能结果错误或操作受阻，P3 表示局部呈现或提示异常。优先级表示建议处理顺序，证据类型表示已验证的范围。

## 优先处理的 7 项

| 编号          | 主要风险                       | 影响位置       | 首个回归检查                             |
| ------------- | ------------------------------ | -------------- | ---------------------------------------- |
| [F11A](#f11a) | 离线修改覆盖外部刚保存的内容   | 磁盘写入       | 用可控回调构造两次写入，确保外部版本保留 |
| [F07A](#f07a) | 正则替换时用原捕获组回填仍丢字 | 正文替换       | 用组合重音、肤色和组合表情做恒等替换     |
| [F10C](#f10c) | 跨标签粘贴后只剩视频内部引用   | 保存检查点     | 在来源标签关闭后核对目标文件的媒体字节   |
| [F02A](#f02a) | 旧的重新加载提示会恢复过期内容 | 当前草稿       | 让外部版本先不同再相同，检查旧回调已失效 |
| [F08A](#f08a) | 内嵌图片标题内的竖线改变表格列 | 文档结构       | 重解析后检查最后一列的文字               |
| [F12A](#f12a) | Pandoc 导入乱码或只导入半篇    | 导入结果       | 逐字节输出并模拟转换失败                 |
| [F12B](#f12b) | 导出期间切换标签导致文档混用   | 导出路径和资源 | 两目录放同名不同图，延迟图表准备再切换   |

## 主要功能清单与排查范围

功能清单依据[中文介绍](../README.zh-CN.md)、[桌面菜单](../packages/desktop/src/main/menu/templates/)、[偏好设置](../packages/desktop/src/renderer/src/prefComponents/)、[编辑器组件](../packages/desktop/src/renderer/src/components/editorWithTabs/)和 [Muya 引擎](../packages/muya/src/)整理。每行对应一次专项任务，包含相关子功能。官网、构建发布流程和第三方服务自身不在本次排查范围内。

| 功能             | 用户入口                             | 已检查的主要路径                                                 | 仍需实机覆盖                  | 发现                                        |
| ---------------- | ------------------------------------ | ---------------------------------------------------------------- | ----------------------------- | ------------------------------------------- |
| 文件与版本       | 文件菜单、命令面板、恢复草稿         | 打开、保存与另存、自动保存、编码、历史配额、恢复检查点           | 磁盘故障与崩溃恢复            | [F01A](#f01a)、[F01B](#f01b)、[F01C](#f01c) |
| 工作区与标签     | 打开文件夹、侧栏文件树、标签栏       | 外部改动、重命名、剪切、拖动、标签与多窗口归属                   | 系统文件监听时序              | [F02A](#f02a)、[F02B](#f02b)                |
| 所见即所得编辑   | 正文、选区、格式工具栏、剪贴板       | 行内格式、链接、列表、表格、撤销、Markdown 往返                  | 输入法组合与连续撤销          | [F03A](#f03a)、[F03B](#f03b)                |
| 编辑视图         | 视图菜单、分屏与源码侧               | CodeMirror、阅读、专注、打字机、多面板、预览勾选与滚动同步       | 多面板切换焦点                | [F04A](#f04a)                               |
| 扩展语法         | `/tabs`、`/fold`、围栏和公式         | 内容选项卡、折叠、代码标题与行高亮、KaTeX、Mermaid、PlantUML     | 在线图表服务与交互动效        | [F05A](#f05a)、[F05B](#f05b)                |
| 大文件与导航     | 分页视口、大纲、标题补全             | 分块、跨页编辑、保存格式、标题索引、全文选择与复制               | 超大真实文件连续滚动          | [F06A](#f06a)、[F06B](#f06b)、[F06C](#f06c) |
| 查找与替换       | 文内搜索栏、文件夹搜索               | 正则、全词、单个与全部替换、媒体过滤、分页扫描、ripgrep          | 目录变化与取消竞态            | [F07A](#f07a)、[F07B](#f07b)                |
| 图片与视频       | 粘贴、拖放、媒体菜单和批量转换       | 内嵌、外链、Base64 与紧凑存储、图床、预览、调宽和另存            | 真实图床、播放及系统拖放      | [F08A](#f08a)、[F08B](#f08b)                |
| Excalidraw 手绘  | 新建手绘、`/excalidraw`、文档卡片    | 内嵌与外链、章节卡片、预览、宽度、保存和关闭                     | 连续笔触、弹窗与实时重绘      | [F09A](#f09a)、[F09B](#f09b)                |
| 文档 AI 与翻译   | AI 侧栏、划词翻译、复制纯净 Markdown | 模型配置、上下文范围、修改建议、翻译分段、跨标签媒体还原         | 真实模型和系统翻译包          | [F10A](#f10a)、[F10B](#f10b)、[F10C](#f10c) |
| 外部助手与 Skill | 运行中和离线文档命令                 | 会话锁定、选区、版本校验、定向编辑、媒体占位符与搜索             | 多个真实应用实例              | [F11A](#f11a)、[F11B](#f11b)                |
| 导入、导出与打印 | 文件菜单、导出设置                   | Pandoc、HTML、PDF、PPTX、打印样式、资源路径和标题                | 真实 Pandoc、打印机及成品目检 | [F12A](#f12a)、[F12B](#f12b)                |
| 主题与外观       | 主题库、工坊、文档封面               | 在线主题缓存、CSS、封面、手势动效、减少动态效果和混音            | 真实下载、GPU 和声音          | [F13A](#f13a)、[F13B](#f13b)                |
| 偏好与快捷操作   | 偏好设置、快速打开、命令面板         | 设置持久化、快捷键、工具栏、拼写、本地化和系统集成               | 系统注册与原生菜单            | [F14A](#f14a)、[F14B](#f14b)                |
| 更新与帮助       | 检查更新、启动说明、帮助和关于       | 自动与手动检查、下载重试、忽略版本、Windows、macOS 和 Linux 分支 | 真实安装、退出和降级          | [F15A](#f15a)、[F15B](#f15b)                |

## 分项发现

复验写入、批量转换、覆盖和升级场景时使用临时副本或隔离环境。源码链接指向本仓库，行号以页首基线为准。对已实测的逻辑，操作步骤给出对应的桌面复验方法。

### F01　文件与版本

<a id="f01a"></a>

#### F01A　ISO 8859-1 选项拒绝可表示的字符

**P2 · 模拟**　在普通文档输入 `Café`，在命令面板执行更改编码，选择 `Western (ISO 8859-1)` 后保存。

选项传给写入器的编码名为 `ascii`。实际编码得到 `4361663f`，回读不同，写入器抛出 `EncodingLossError`。ISO-8859-1 可写为 `436166e9`。原文件受到保护。

**修复与回归**　修正选项映射并兼容已有配置。验证 `Café` 无损往返，中文仍触发防损检查。

[encoding.ts:7](../packages/desktop/src/common/encoding.ts#L7) · [fileEncoding.ts:49](../packages/desktop/src/renderer/src/commands/fileEncoding.ts#L49) · [fileEncoding.ts:71](../packages/desktop/src/renderer/src/commands/fileEncoding.ts#L71) · [markdown.ts:189](../packages/desktop/src/main/filesystem/markdown.ts#L189)

<a id="f01b"></a>

#### F01B　从 UTF-8 with BOM 切到 UTF-8 没有效果

**P2 · 模拟**　打开字节为 `EF BB BF 61 62 63` 的文件，明确选择无 BOM 的 UTF-8，保存。

列表区分两项，但事件处理器只比较编码名，既没清除 BOM，也没将文档标为已修改。模拟写入仍为 `efbbbf616263`，预期 `616263`。

**修复与回归**　比较编码名和 BOM 标记。断言去 BOM 后出现未保存状态，再次选择同一无 BOM 编码不触发修改。

[fileEncoding.ts:39](../packages/desktop/src/renderer/src/commands/fileEncoding.ts#L39) · [editor.ts:2428](../packages/desktop/src/renderer/src/store/editor.ts#L2428) · [markdown.ts:189](../packages/desktop/src/main/filesystem/markdown.ts#L189)

<a id="f01c"></a>

#### F01C　编码面板默认选中相邻编码

**P2 · 模拟**　使当前编码为不带 BOM 的 GBK，重新打开更改编码面板，不移动选项就按 Enter。

实测 GBK 被移到首行，高亮索引仍指向原位置，实际对应 GB18030。回车逻辑按该索引执行。

**修复与回归**　在列表定序后按当前项 ID 计算索引。检查所有非首项编码，直接确认应保持原编码。

[fileEncoding.ts:48](../packages/desktop/src/renderer/src/commands/fileEncoding.ts#L48) · [index.vue:201](../packages/desktop/src/renderer/src/components/commandPalette/index.vue#L201) · [index.vue:305](../packages/desktop/src/renderer/src/components/commandPalette/index.vue#L305)

### F02　工作区与标签

<a id="f02a"></a>

#### F02A　磁盘内容已与草稿一致，旧提示仍能加载过期内容

**P1 · 模拟**　关闭自动保存。把初始正文 A 改成未保存的 L，外部先写入 B，待冲突提示出现后再写入 L。等第二次通知到达，确认旧提示。

第二次正文相同，仅在此前文件被删除时清理提示。模拟两次通知后仍有 1 条提示，`diskConflict` 为真，点击确认向 `loadChange` 传入旧 B。当前视图可能回退，未证明磁盘 L 已被覆盖。

**修复与回归**　内容重新一致时核对保存格式和磁盘基线，废弃旧回调。测试确认前再次发生外部写入也不会加载过期版本。

[editor.ts:2490](../packages/desktop/src/renderer/src/store/editor.ts#L2490) · [editor.ts:805](../packages/desktop/src/renderer/src/store/editor.ts#L805) · [editor.ts:719](../packages/desktop/src/renderer/src/store/editor.ts#L719) · [notifications.vue:63](../packages/desktop/src/renderer/src/components/editorWithTabs/notifications.vue#L63)

<a id="f02b"></a>

#### F02B　侧栏改名或剪切后，另一窗口仍指向旧路径

**P2 · 模拟**　窗口 A 修改 `a.md`，窗口 B 只打开父目录。分别用拖动、剪切粘贴和重命名尝试移动该文件。

拖动检查所有窗口并拒绝，通用移动只检查发起窗口。模拟改名执行了一次移动，A 的路径没变，后续删除通知会让 A 把原文件标为缺失。

**修复与回归**　三个入口共用跨窗口占用检查，或统一同步重定位。覆盖文件、包含已打开文件的目录及未保存草稿。

[project.ts:507](../packages/desktop/src/renderer/src/store/project.ts#L507) · [project.ts:609](../packages/desktop/src/renderer/src/store/project.ts#L609) · [fs.ts:191](../packages/desktop/src/main/ipc/fs.ts#L191) · [sessionHost.ts:1856](../packages/desktop/src/main/applicationState/sessionHost.ts#L1856) · [sessionHost.ts:1898](../packages/desktop/src/main/applicationState/sessionHost.ts#L1898) · [editor.ts:2463](../packages/desktop/src/renderer/src/store/editor.ts#L2463)

### F03　所见即所得编辑

<a id="f03a"></a>

#### F03A　复制纯净 Markdown 时，缩进的 YAML 页头变成非法映射

**P2 · 模拟**　普通短文档的 YAML 页头两行分别写 `  title: Title`、`  author: Me`，每行前均有两个空格。所见即所得模式不选文字，执行“复制纯净 Markdown（用于 AI）”。

解析器去掉开头所有空白，只让首键顶格。复制结果在 `yaml` 中解析失败，原文能解析出两个字段。源码模式复制保留缩进。

**修复与回归**　只去掉分隔符所需的换行。回归断言复制后两键及多行值语义一致。普通正文局部保存的对照结果见下文。

[markdownToState.ts:398](../packages/muya/src/state/markdownToState.ts#L398) · [stateToMarkdown.ts:429](../packages/muya/src/state/stateToMarkdown.ts#L429) · [editor.vue:751](../packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue#L751) · [editor.vue:1986](../packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue#L1986)

<a id="f03b"></a>

#### F03B　在英文感叹号后粘贴网址把文字链接变成图片

**P2 · 模拟**　所见即所得模式输入 `Hello!Docs`，只选 `Docs`，粘贴 `https://example.com/`。

期望文字链接并保留感叹号。拼接后为 `Hello![Docs](https://example.com/)`，行内解析得到文字和图片。对照 `Hello! Docs` 生成文字和链接。

**修复与回归**　结合选区左边界转义 Markdown。回归覆盖 `!`、已转义感叹号、反斜杠和空格，检查解析节点类型。

[paste.ts:809](../packages/muya/src/clipboard/paste.ts#L809) · [pasteUrl.ts:85](../packages/muya/src/clipboard/pasteUrl.ts#L85) · [pasteUrl.ts:105](../packages/muya/src/clipboard/pasteUrl.ts#L105)

### F04　编辑视图

<a id="f04a"></a>

#### F04A　源码标题命令改写引用块中的代码

**P2 · 实测**　在源码模式或分屏源码侧输入三行 `> ~~~js`、`> let n = 1`、`> ~~~`，光标位于第二行，执行一级标题。

标题编辑函数生成 `> # let n = 1`，对顶层围栏则不生成修改。保护逻辑在去除引用前缀前就已检查围栏。

**修复与回归**　按容器解析围栏范围，内部和边界都跳过。覆盖多层引用、反引号和波浪号，结束后的普通段落仍可转标题。

[sourceCode.vue:385](../packages/desktop/src/renderer/src/components/editorWithTabs/sourceCode.vue#L385) · [sourceHeading.ts:48](../packages/desktop/src/renderer/src/util/sourceHeading.ts#L48) · [sourceHeading.ts:123](../packages/desktop/src/renderer/src/util/sourceHeading.ts#L123) · [sourceHeading.ts:247](../packages/desktop/src/renderer/src/util/sourceHeading.ts#L247)

### F05　扩展语法

<a id="f05a"></a>

#### F05A　复制图表时丢失围栏附加参数

**P2 · 模拟**　用 `~~~mermaid title="Workflow" {1} max-lines=2` 开始图表，填入图表内容并闭合。所见即所得模式无选区复制纯净 Markdown。

图表状态只保留类型、内容和宽度等字段，输出围栏仅剩语言。Mermaid、PlantUML 序列化均可复现，普通 JS 围栏保留参数。

**修复与回归**　保留原始围栏信息串，验证复制与重新解析均不丢第三方参数。图表能否显示这些属性与原文保留分开检查。

[markdownToState.ts:579](../packages/muya/src/state/markdownToState.ts#L579) · [fence.ts:13](../packages/muya/src/utils/diagram/fence.ts#L13) · [stateToMarkdown.ts:548](../packages/muya/src/state/stateToMarkdown.ts#L548) · [editor.vue:1995](../packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue#L1995)

<a id="f05b"></a>

#### F05B　导出 HTML 漏掉代码块最后一个空行及其高亮

**P3 · 实测**　保留代码首尾空行。源码使用 `~~~txt title="sample" {3}`，接 `a`、`b`、一个空行和结束围栏，导出 HTML。

高亮渲染函数对已经移除围栏换行的文本再删一次换行。实际只有 2 个代码行元素，0 个高亮，预期 3 行且第 3 行高亮。

**修复与回归**　保留解析后的有效空行。分别测试末尾空行、中间空行与普通末行的行数和高亮位置。

[exportHtml.ts:188](../packages/desktop/src/renderer/src/util/exportHtml.ts#L188) · [markdownToHtml.ts:222](../packages/muya/src/state/markdownToHtml.ts#L222) · [codeFenceAnnotations.ts:49](../packages/muya/src/utils/marked/extensions/codeFenceAnnotations.ts#L49) · [MARKDOWN_SYNTAX.md:845](../packages/website/content/docs/end-user/MARKDOWN_SYNTAX.md#L845)

### F06　大文件与导航

<a id="f06a"></a>

#### F06A　磁盘分页文件更改保存格式后，显示已保存但字节未按要求转换

**P2 · 模拟**　打开无末尾换行、实际采用磁盘分页的 UTF-8 文件，选择 `Ensure single newline`，不改正文，保存到原路径。另测更改编码后保存。

无正文和行尾样式变化时进入 `confirmOnly`，仅核对旧版本，标签被标为已保存。正文修改分支也没有向分页写入器传递末尾换行策略。另经静态核对，分页检查点固定沿用原编码。

**修复与回归**　支持流式转码与末尾换行策略，或在此模式禁用不支持的命令并解释原因。测试无正文改动、改正文和另存后的真实字节、BOM 与末尾换行数。

[editor.ts:2441](../packages/desktop/src/renderer/src/store/editor.ts#L2441) · [sessionHost.ts:315](../packages/desktop/src/main/applicationState/sessionHost.ts#L315) · [sessionHost.ts:1629](../packages/desktop/src/main/applicationState/sessionHost.ts#L1629) · [sessionHost.ts:1720](../packages/desktop/src/main/applicationState/sessionHost.ts#L1720) · [documentRegistry.ts:193](../packages/desktop/src/main/applicationState/documentRegistry.ts#L193) · [windowSession.ts:884](../packages/desktop/src/renderer/src/services/windowSession.ts#L884)

<a id="f06b"></a>

#### F06B　已打开的分页文件在跨文档标题补全中被当成空文档

**P2 · 模拟**　让含 `## Setup` 的 `guide.md` 保持打开且只装入部分磁盘页。在同目录 `note.md` 源码输入 `[阅读](guide.md#Set`。

补全把空字符串当成完整草稿，得到零候选，模拟的外部读取调用数为 0。期望出现 `Setup`。本文件大纲有单独处理。

**修复与回归**　以目标文档 ID 取包含未保存修改的分页大纲。覆盖目标已开、已关、索引中和标题刚修改四种状态。

[largeFileViewport.ts:503](../packages/desktop/src/renderer/src/components/editorWithTabs/largeFileViewport.ts#L503) · [largeFileViewport.ts:2830](../packages/desktop/src/renderer/src/components/editorWithTabs/largeFileViewport.ts#L2830) · [editor.ts:988](../packages/desktop/src/renderer/src/store/editor.ts#L988) · [headingLinkPicker.vue:43](../packages/desktop/src/renderer/src/components/editorWithTabs/headingLinkPicker.vue#L43)

<a id="f06c"></a>

#### F06C　分页文档全选后，复制纯净 Markdown 可能得到空串或局部内容

**P2 · 模拟**　在头尾各有唯一标记的磁盘分页文件中，确保还有页面未载入。全选整篇后执行“复制纯净 Markdown（用于 AI）”。

模拟整篇选区时，所见即所得分支向剪贴板提交空字符串。它跳过局部选区读取，缺少视口修订号又使 `readMarkdown` 返回空值，回退到空的 `tab.markdown`。源码分支只取当前 CodeMirror 选区或窗口文本。

**修复与回归**　复用跨页范围读取，超限时明确提示并保留原剪贴板。断言首尾标记、顺序与长度正确，覆盖全选和跨页部分选择。

[largeFileViewport.ts:3866](../packages/desktop/src/renderer/src/components/editorWithTabs/largeFileViewport.ts#L3866) · [largeFileViewport.ts:511](../packages/desktop/src/renderer/src/components/editorWithTabs/largeFileViewport.ts#L511) · [editor.ts:988](../packages/desktop/src/renderer/src/store/editor.ts#L988) · [editor.vue:751](../packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue#L751) · [editor.vue:1986](../packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue#L1986) · [sourceCode.vue:1106](../packages/desktop/src/renderer/src/components/editorWithTabs/sourceCode.vue#L1106)

### F07　查找与替换

<a id="f07a"></a>

#### F07A　正则用原捕获组回填会删掉重音或表情的一部分

**P1 · 实测**　在已完整载入的短文档中，分别输入 `e` 加 U+0301、`👍🏽`、`👩‍💻`。启用正则，把 `(.)` 全部替换为 `$1`。

预期原样保留。实际分别得到 `e`、`👍`、`👩`。匹配范围扩到整个可见字符并合并重叠项，捕获组却仍只含第一段。对照 `$0` 能保留完整字符。

**修复与回归**　保证替换区间和捕获内容一致，无法无损解释时拒绝有歧义的替换。两种编辑模式都断言 `$1` 回填后码点序列完全不变。

[search.ts:68](../packages/muya/src/utils/search.ts#L68) · [search.ts:149](../packages/muya/src/utils/search.ts#L149) · [search.ts:166](../packages/muya/src/utils/search.ts#L166) · [index.ts:291](../packages/muya/src/search/index.ts#L291) · [sourceSearch.ts:201](../packages/desktop/src/renderer/src/components/editorWithTabs/sourceSearch.ts#L201)

<a id="f07b"></a>

#### F07B　中文和带重音词的全词搜索选错位置

**P2 · 实测**　在 `中文 A中文B` 中全词搜索 `中文`，对比文内、分页扫描和工作区搜索。再测 `café caféx`。

常规文内与分页匹配仅返回从 0 起算的索引 4，命中了夹在字母中的词。项目自带 ripgrep 仅命中索引 0。两边数量相同，位置相反。JS 的 `\b` 与 ripgrep 的全词规则不同。

**修复与回归**　明确并统一 Unicode 词边界。断言命中位置和替换结果，并以 `cat catch` 作对照。

[search.ts:141](../packages/muya/src/utils/search.ts#L141) · [documentSearch.ts:53](../packages/desktop/src/shared/documentSearch.ts#L53) · [ripgrepTextSearch.ts:89](../packages/desktop/src/main/ipc/ripgrepTextSearch.ts#L89)

### F08　图片与视频

<a id="f08a"></a>

#### F08A　表格内引用式图片转为内嵌后，标题里的竖线挤掉后列

**P1 · 实测**　双列表格中有一行 `| ![pic][art] | KEEP |`，表格外定义 `[art]: pic.png "left | right"`。批量转 Base64 后重新解析。

转换把标题原样搬入表格，未转义 `|`。生成的源码仍有 `KEEP`，重解析时第二列变成 `right")`，再由 Muya 整表序列化时 `KEEP` 消失。尚未证明桌面端每次保存都重写整表。

**修复与回归**　保留引用结构或按表格规则转义标题。用双列和多列表格断言转换、重开、复制和二次保存后尾列值不变。

[pastedImageSources.ts:18](../packages/muya/src/clipboard/pastedImageSources.ts#L18) · [pastedImageSources.ts:223](../packages/muya/src/clipboard/pastedImageSources.ts#L223) · [batchMedia.ts:115](../packages/desktop/src/renderer/src/services/batchMedia.ts#L115) · [batchMedia.ts:214](../packages/desktop/src/renderer/src/services/batchMedia.ts#L214)

<a id="f08b"></a>

#### F08B　相对目录含单引号时，批量转换会截断 HTML 图片路径

**P2 · 模拟**　将相对目录设为 `Bob's`，对使用单引号的 `<img src='data:image/png;base64,…'>` 执行批量转相对路径。

目录编码保留了单引号，替换时延用原有引号。模拟输出 `<img src='Bob's/pic.png'>`，HTML 解析得到的 `src` 只有 `Bob`。

**修复与回归**　把路径段中的单引号编码为 `%27`，或按属性引号安全序列化。测试单双引号、无引号和文件名模板。

[mediaAssets.ts:30](../packages/desktop/src/renderer/src/util/mediaAssets.ts#L30) · [pastedImageSources.ts:18](../packages/muya/src/clipboard/pastedImageSources.ts#L18) · [pastedImageSources.ts:34](../packages/muya/src/clipboard/pastedImageSources.ts#L34) · [batchMedia.ts:214](../packages/desktop/src/renderer/src/services/batchMedia.ts#L214)

### F09　Excalidraw 手绘

<a id="f09a"></a>

#### F09A　手绘文档卡片选第二个同名章节，实际引用第一节

**P2 · 模拟**　在同一文档建两个 `## Setup`，正文分别为 `First`、`Second`。在保存过的手绘文件中添加文档卡片，选择第二节。

两项均以 `setup` 为值。卡片按首个匹配切片，实测正文为 `First`，生成链接也使用 `#setup`。大纲已有去重后的 `setup-1`。

**修复与回归**　选择项、预览和链接统一用唯一 `anchor`，兼容旧卡片。重新打开后应仍指向 `Second`，另测纯标点标题。

[drawingCanvas.vue:129](../packages/desktop/src/renderer/src/components/drawingCanvas.vue#L129) · [drawingCanvas.vue:954](../packages/desktop/src/renderer/src/components/drawingCanvas.vue#L954) · [drawingScene.ts:46](../packages/desktop/src/renderer/src/services/drawingScene.ts#L46) · [markdownOutline.ts:94](../packages/muya/src/state/markdownOutline.ts#L94) · [getTOC.ts:25](../packages/muya/src/state/getTOC.ts#L25)

<a id="f09b"></a>

#### F09B　分页文档中修改外链手绘后，当前页预览可能不刷新

**P2 · 待验**　让未完全载入的磁盘分页文档当前页含 `![A](diagram.excalidraw)`，打开手绘修改并保存，关闭弹窗后不切页。

刷新通知带有路径，但处理函数从空的 `file.markdown` 找候选。模拟分页状态对 `refreshImagePreview` 调用 0 次，有全文时为 1 次。其他布局事件可能触发重绘，尚未证明画面必然滞后。

**修复与回归**　优先用通知路径刷新已挂载图片。桌面复验时记录关窗后、滚动前的预览，单独核对外链文件已保存。

[app.vue:472](../packages/desktop/src/renderer/src/pages/app.vue#L472) · [editor.vue:1830](../packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue#L1830) · [editor.vue:1864](../packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue#L1864) · [editor.ts:988](../packages/desktop/src/renderer/src/store/editor.ts#L988) · [drawingPreviews.ts:94](../packages/desktop/src/renderer/src/services/drawingPreviews.ts#L94)

### F10　文档 AI 与翻译

<a id="f10a"></a>

#### F10A　文档助手无法给完全空白的文件生成首段修改建议

**P2 · 模拟**　源码模式打开 0 字节 Markdown。模型读完全文后返回空 `find` 和非空 `replace`，或直接返回 `replaceMarkdown`。

协议允许空文档使用空查找串。两条模拟回复均得到 `sawDocument: true` 和 `invalidEdits`。空串从索引 1 再查仍得到 0，被当成第二个匹配。

**修复与回归**　对空文档允许一次 `[0,0)` 插入。两种回复都应生成可应用的建议，非空正文仍拒绝空查找串。

[documentChatContext.ts:29](../packages/desktop/src/shared/documentChatContext.ts#L29) · [documentChatModel.ts:29](../packages/desktop/src/main/ipc/documentChatModel.ts#L29) · [documentChatModel.ts:39](../packages/desktop/src/main/ipc/documentChatModel.ts#L39) · [documentChatModel.ts:101](../packages/desktop/src/main/ipc/documentChatModel.ts#L101)

<a id="f10b"></a>

#### F10B　系统翻译和 MyMemory 把缩进围栏内的代码列为待翻译文本

**P2 · 实测**　源码模式选中 `Hello` 和 `End` 之间的 JS 代码块。起止围栏为三个波浪号，围栏与代码各缩进两格。

两种服务的分段计划都将 `~~~js`、`let x = 1`、`~~~` 标为待翻译。四个波浪号的围栏中出现三个波浪号也可能提前结束保护。没有真的发送文本。

**修复与回归**　按 Markdown 的缩进、围栏字符与长度识别代码范围，断言待翻译列表只包含首尾正文。

[selectionTranslation.ts:39](../packages/desktop/src/shared/selectionTranslation.ts#L39) · [selectionTranslation.ts:102](../packages/desktop/src/shared/selectionTranslation.ts#L102) · [selectionTranslation.ts:142](../packages/desktop/src/main/ipc/selectionTranslation.ts#L142) · [systemTranslation.ts:35](../packages/desktop/src/renderer/src/components/editorWithTabs/systemTranslation.ts#L35)

<a id="f10c"></a>

#### F10C　跨标签粘贴纯净 Markdown，视频占位符还原后仍缺少视频数据

**P1 · 实测**　同一窗口的普通源码标签 A 内嵌视频，使视频数据 URL 超过 65,536 个字符且仍在内存附件表中。复制纯净 Markdown，粘到空标签 B 后保存。

用 98,304 个 Base64 字符的合成载荷验证。还原计数为 1，A 能展开原文，B 的保存检查点不足 100 个字符且含私用区字符 U+E200。窗口缓存只记住 A 的短引用，B 的附件表没有对应载荷。未做视频播放测试。

**修复与回归**　缓存前按来源标签展开附件，再由目标标签接收并压缩。测试跨标签、关闭 A 后粘贴、保存重开和同标签回贴，比较原始字节。

[sourceCode.vue:1094](../packages/desktop/src/renderer/src/components/editorWithTabs/sourceCode.vue#L1094) · [sourceCode.vue:1106](../packages/desktop/src/renderer/src/components/editorWithTabs/sourceCode.vue#L1106) · [cleanMarkdownClipboard.ts:27](../packages/desktop/src/renderer/src/services/cleanMarkdownClipboard.ts#L27) · [cleanMarkdownClipboard.ts:59](../packages/desktop/src/renderer/src/services/cleanMarkdownClipboard.ts#L59) · [videoAttachments.ts:39](../packages/desktop/src/renderer/src/util/videoAttachments.ts#L39) · [videoAttachments.ts:94](../packages/desktop/src/renderer/src/util/videoAttachments.ts#L94) · [windowSession.ts:705](../packages/desktop/src/renderer/src/services/windowSession.ts#L705)

### F11　外部助手与 Skill

<a id="f11a"></a>

#### F11A　离线编辑会覆盖版本检查期间写入的新内容

**P1 · 实测**　仅用临时副本。读出 `old` 的版本，发起 `old` 改为 `AI` 的离线编辑。在查询文档是否打开的异步回调中把文件改为 `human edited this`，随后返回未打开。

实际返回成功且 `changed` 为真，磁盘文件只剩 `AI`。异步查询后比较的仍是查询前的快照，最后直接重命名替换目标。若外部写入在调用前完成，则能正确拒绝。

**修复与回归**　提交替换前尽可能靠近写入点复核目标版本，同文件操作串行化。用可控回调覆盖上述时序，断言返回 `file-changed` 并保留外部内容。

[offlineFiles.ts:181](../packages/desktop/src/skill/offlineFiles.ts#L181) · [offlineFiles.ts:201](../packages/desktop/src/skill/offlineFiles.ts#L201) · [offlineFiles.ts:100](../packages/desktop/src/skill/offlineFiles.ts#L100) · [bridge.ts:257](../packages/desktop/src/skill/bridge.ts#L257)

<a id="f11b"></a>

#### F11B　外部助手把重叠的两处匹配误判成唯一目标

**P2 · 实测**　对 `banana` 请求将 `ana` 改为 `X`，不指定 `replaceAll`。

两处起点为 1、3，按约定应报 `edit-target-ambiguous`。实际得到 `bXna`，因为查第二处从第一处末尾才开始。运行中和离线编辑共用该函数。

**修复与回归**　从首个起点加 1 开始查重。覆盖 `banana/ana`、`aaaa/aaa`、普通重复、唯一命中与显式全替换。

[skillMedia.ts:315](../packages/desktop/src/shared/skillMedia.ts#L315) · [skillDocuments.ts:75](../packages/desktop/src/renderer/src/services/skillDocuments.ts#L75) · [offlineFiles.ts:190](../packages/desktop/src/skill/offlineFiles.ts#L190) · [SKILL.md:56](../packages/desktop/static/skills/autumnmark/SKILL.md#L56)

### F12　导入、导出与打印

<a id="f12a"></a>

#### F12A　Pandoc 导入可能产生乱码，失败后的部分输出也会被接受

**P1 · 模拟**　模拟导入输出 `A中B`，在“中”的第一个 UTF-8 字节后切块。另模拟输出 `partial` 后以状态码 1 退出。

第一组得到 `A���B`，第二组仍成功返回 `partial`。导入逐块转字符串，在标准输出结束时就返回，未等待进程退出。影响新标签内容，原始输入文件未被改写。

**修复与回归**　使用流式 UTF-8 解码，读取错误输出并等进程正常退出再建标签。逐字节切分中文和表情，并检查非零退出时显示失败。

[pandoc.ts:296](../packages/desktop/src/main/utils/pandoc.ts#L296) · [file.ts:369](../packages/desktop/src/main/menu/actions/file.ts#L369) · [index.ts:659](../packages/desktop/src/main/app/index.ts#L659)

<a id="f12b"></a>

#### F12B　等待导出时切换标签，PPTX 正文和资源目录来自不同文档

**P1 · 模拟**　让不同目录的 A、B 各含不同的 `logo.png`。从带耗时图表的 A 导出 PPTX，在图表准备期间切到 B。

模拟 IPC 收到 A 的正文、B 的路径和标题。提交导出时重新读取活动标签，可能用错默认文件名和相对图片。HTML、非分页 PDF 也在异步返回后读取当前标签的元信息，这两条仅静态核对。

**修复与回归**　发起时固定文档 ID、标题、路径与正文，或切换后取消。延迟图表解析，断言所有参数和相对资源都属于 A。

[editor.vue:2532](../packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue#L2532) · [editor.ts:2299](../packages/desktop/src/renderer/src/store/editor.ts#L2299) · [file.ts:152](../packages/desktop/src/main/menu/actions/file.ts#L152) · [file.ts:180](../packages/desktop/src/main/menu/actions/file.ts#L180) · [pptxExport.ts:312](../packages/desktop/src/main/filesystem/pptxExport.ts#L312) · [editor.vue:2472](../packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue#L2472) · [editor.vue:2505](../packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue#L2505)

### F13　主题与外观

<a id="f13a"></a>

#### F13A　Windows 同一文档换路径大小写打开，封面偏好回到默认值

**P2 · 模拟**　在不区分大小写的 Windows 目录里，用 `README.md` 选定第 2 张封面和仅风效果，关闭后以 `readme.md` 打开同一文件。

文件身份比较认为路径相同，但封面键直接使用原路径。模拟存储从旧键读到 `[2]`，新键读到默认 `[1,2,3,4,5]`。旧配置仍在。

**修复与回归**　沿用文件身份规则生成键并兼容旧值。回归覆盖大小写变化、不同主题、不同文件和无路径草稿。

[identity.ts:27](../packages/desktop/src/main/applicationState/identity.ts#L27) · [windowSession.ts:370](../packages/desktop/src/renderer/src/services/windowSession.ts#L370) · [coverPicker.vue:168](../packages/desktop/src/renderer/src/themeCovers/coverPicker.vue#L168) · [library.ts:198](../packages/desktop/src/renderer/src/themeCovers/library.ts#L198)

<a id="f13b"></a>

#### F13B　主题工坊的原生窗口背景计算忽略 CSS 优先级

**P3 · 实测**　固定主题并关闭跟随系统，使用 `:root { --editorBgColor: #111111 !important; --editorBgColor: #FFFFFF; }`。

规则通过校验。背景计算只取最后一项，返回白色并选择浅色原生主题。CSS 优先级应使深色生效，尚未实测启动闪白。

**修复与回归**　先比较声明重要性，再比较出现顺序。测试两条声明同优先级与不同优先级时，原生和页面配色一致。

[themeCss.ts:27](../packages/desktop/src/shared/themeCss.ts#L27) · [nativeTheme.ts:12](../packages/desktop/src/main/app/nativeTheme.ts#L12) · [nativeTheme.ts:36](../packages/desktop/src/main/app/nativeTheme.ts#L36) · [editor.ts:90](../packages/desktop/src/main/windows/editor.ts#L90)

### F14　偏好与快捷操作

<a id="f14a"></a>

#### F14A　快速打开在新结果返回前按 Enter，会打开旧文件

**P2 · 模拟**　Windows 下按 `Ctrl+P`，查询 `alpha` 并等结果，将输入换成 `beta`，在 300 毫秒内按回车。

查询已是 `beta`，加载状态为真，仍向主进程请求打开 `alpha.md`。防抖等待期间未清空旧项，回车也未核对结果对应的查询。

**修复与回归**　新请求开始时清空旧选择，等待期间禁止执行旧结果。断言仅最新结果完成后才可打开 `beta.md`。

[quickOpen.ts:63](../packages/desktop/src/renderer/src/commands/quickOpen.ts#L63) · [quickOpen.ts:100](../packages/desktop/src/renderer/src/commands/quickOpen.ts#L100) · [index.vue:293](../packages/desktop/src/renderer/src/components/commandPalette/index.vue#L293) · [index.vue:331](../packages/desktop/src/renderer/src/components/commandPalette/index.vue#L331)

<a id="f14b"></a>

#### F14B　取消快速打开后，普通命令面板可能一直显示加载动画

**P2 · 模拟**　快速打开后输入文字，300 毫秒内按 Esc，再按 `Ctrl+Shift+P` 打开命令面板。

取消会拒绝尚未完成的延迟任务。关闭逻辑及无错误消息的取消分支均没有复位忙碌标记。实测等待 350 毫秒后已有命令数据，模板仍隐藏列表。

**修复与回归**　关闭时复位加载状态，旧请求不得影响新面板。覆盖取消、立即重开、请求交错等操作。

[quickOpen.ts:112](../packages/desktop/src/renderer/src/commands/quickOpen.ts#L112) · [index.ts:17](../packages/desktop/src/renderer/src/util/index.ts#L17) · [index.vue:24](../packages/desktop/src/renderer/src/components/commandPalette/index.vue#L24) · [index.vue:230](../packages/desktop/src/renderer/src/components/commandPalette/index.vue#L230) · [index.vue:341](../packages/desktop/src/renderer/src/components/commandPalette/index.vue#L341)

### F15　更新与帮助

<a id="f15a"></a>

#### F15A　常规安装更新被中止后，可能一直显示安装中

**P2 · 待验**　仅在隔离测试环境复验。模拟 Windows NSIS 或 Linux AppImage 更新就绪，发起安装后让关闭流程被未完成的保存中止，随后手动重查。

若安装器未异步报错，取消事件因没有便携安装对象或准备任务而被忽略。状态机仍为 `installing`，重查没有发起新的版本查询。平台安装器是否会另行退出或报错仍待验证。

**修复与回归**　协调关闭与安装状态，在确认中止后允许重试。分平台测试保存取消、失败、检查点超时及二次检查，独立验证便携版和 macOS 分支。

[sessionHost.ts:195](../packages/desktop/src/main/applicationState/sessionHost.ts#L195) · [updates.ts:222](../packages/desktop/src/main/updates.ts#L222) · [updates.ts:277](../packages/desktop/src/main/updates.ts#L277) · [updates.ts:304](../packages/desktop/src/main/updates.ts#L304)

<a id="f15b"></a>

#### F15B　短暂回退版本后，同一份启动说明再次弹出

**P3 · 模拟**　以同一份可写配置模拟已读 `0.31.0`，随后依次启动 `0.32.16 → 0.31.0 → 0.32.16`。

实际依次提示 `0.32.0`、无、`0.32.0`。降级时不展示通知，却把已读版本回写到较低值。按一次性提示的语义，同一说明只应出现一次。

**修复与回归**　保存最高已读版本。测试全新安装、连续升级、回退后再升级及独立配置。

[releaseNotice.ts:193](../packages/desktop/src/shared/releaseNotice.ts#L193) · [releaseNotice.ts:37](../packages/desktop/src/main/releaseNotice.ts#L37)

## 复核结果与限制

- **正文保存与复制的区别**　用同一份含缩进 YAML 和 Mermaid 附加参数的短文档对照。对正文末尾追加一个感叹号，桌面端的 [局部编辑映射](../packages/desktop/src/renderer/src/components/editorWithTabs/largeFileText.ts#L844) 保留了原缩进和参数。复制纯净 Markdown 时，[无选区处理](../packages/desktop/src/renderer/src/components/editorWithTabs/editor.vue#L1986) 会取 Muya 序列化结果，因此 F03A 和 F05A 限定于该路径。
- **分页条件**　[内存缓冲与磁盘分页](../packages/desktop/src/renderer/src/services/windowSession.ts#L365) 共用部分视口代码。F06B、F06C 和 F09B 需要磁盘分页且并未装入全部页。不能仅凭文件较大就判定受影响。
- **旧问题复核**　基线包含 [9b712a06 的修订](https://github.com/Autumn-one/autumnmark/commit/9b712a06)。抽查了历史版本配额、代码围栏长度、表格原有转义、外部监听和内嵌绘图定位。未将旧结论直接加入本次计数。F08A 的触发点是转换时新移入的标题。
- **尚待桌面复验**　F09B 需要排除其他绘制事件带来的刷新。F15A 需要确认各平台安装器在退出被取消后如何响应。未访问真实模型或图床，未执行真实更新、系统打印和跨平台端到端测试。

## 验证记录

Windows x64，Node.js 22.18.0，pnpm 10.33.4。以下为选定的回归套件和独立诊断结果。现有测试通过只说明已有断言成立，新增问题的回归建议见各条目。

| 检查                 | 结果                                                                                                                                                                             |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 桌面端 36 个测试文件 | 485 项通过，2 项因本机无 Pandoc 跳过。首轮 7 项触及 5 秒超时，其中两项清理临时目录时报文件占用。将单项和钩子超时调到 45 秒后整组重跑，未再失败。                                 |
| Muya 10 个测试文件   | 183 项通过。                                                                                                                                                                     |
| 临时诊断             | 在仓库外运行 15 个检查，覆盖附件还原、两类复制、序列化与局部保存对照、编码预选、搜索、表格、并发写入、翻译、章节定位和主题背景等。断言用于确认现象或对照，不计入仓库测试通过数。 |
| 静态检查             | `pnpm run typecheck` 通过。`pnpm run lint` 通过，有 356 条既存警告，0 个错误。                                                                                                   |

<details>
<summary>从仓库根目录复跑所选测试（PowerShell）</summary>

```powershell
$desktopSpecs = @(
  'test/unit/specs/markdown-save-encoding.spec.ts'
  'test/unit/specs/encoding.spec.ts'
  'test/unit/specs/file-change-content-check.spec.ts'
  'test/unit/specs/editor-preview-tab.spec.ts'
  'test/unit/specs/sidebar-move.spec.ts'
  'test/unit/specs/sidebar-name-input-commit.spec.ts'
  'test/unit/specs/source-heading-shortcuts.spec.ts'
  'test/unit/specs/split-preview-tasks.spec.ts'
  'test/unit/specs/buffered-editing-regression.spec.ts'
  'test/unit/specs/buffered-outline.spec.ts'
  'test/unit/specs/large-file.spec.ts'
  'test/unit/specs/source-search-fixes.spec.ts'
  'test/unit/specs/media-search-fixes.spec.ts'
  'test/unit/specs/ripgrep-media.spec.ts'
  'test/unit/specs/batch-media-files.spec.ts'
  'test/unit/specs/sidebar-image-storage.spec.ts'
  'test/unit/specs/drawing-previews.spec.ts'
  'test/unit/specs/video-attachments.spec.ts'
  'test/unit/specs/clean-markdown-clipboard.spec.ts'
  'test/unit/specs/document-chat-context.spec.ts'
  'test/unit/specs/document-chat-scope.spec.ts'
  'test/unit/specs/selection-translation.spec.ts'
  'test/unit/specs/skill-media.spec.ts'
  'test/unit/specs/skill-offline-bridge.spec.ts'
  'test/unit/specs/autumnmark-skill-session.spec.ts'
  'test/unit/specs/exportHtml.spec.ts'
  'test/unit/specs/pptx-export.spec.ts'
  'test/unit/specs/pdf-export-title.spec.ts'
  'test/unit/specs/pandoc-reader.spec.ts'
  'test/unit/specs/theme-covers.spec.ts'
  'test/unit/specs/theme-dev-updates.spec.ts'
  'test/unit/specs/preference-file-sync.spec.ts'
  'test/unit/specs/command-center-keybindings.spec.ts'
  'test/unit/specs/spellchecker-language-command.spec.ts'
  'test/unit/specs/update-retry.spec.ts'
  'test/unit/specs/portable-updates.spec.ts'
)
pnpm -C packages/desktop exec vitest run --maxWorkers=3 --testTimeout=45000 --hookTimeout=45000 @desktopSpecs

$muyaSpecs = @(
  'pasteUrl.spec.ts'
  'pastedImageSources.spec.ts'
  'codeFenceLength.spec.ts'
  'codeFenceInfoString.spec.ts'
  'foldCodeAnnotations.spec.ts'
  'markdownToState.spec.ts'
  'searchInteraction.spec.ts'
  'utils/__tests__/search.spec.ts'
  'embeddedDrawingUpdate.spec.ts'
  'foldBlocks.spec.ts'
)
pnpm -C packages/muya exec vitest run --maxWorkers=3 @muyaSpecs
```

</details>
