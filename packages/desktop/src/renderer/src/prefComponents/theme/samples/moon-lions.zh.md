---
人物: 日向雏田
地点: 木叶隐村
---

# 月下双狮

白眼之下
--------

木叶的灯一盏盏熄了。雏田站在屋脊上，听见一片枫叶擦过瓦面，轻得像谁收住了脚步。

她闭了闭眼。再睁开时，**查克拉**在夜色里显出细密的脉络，沿着手臂，一直亮到指尖。

> 这一次，换我来保护你。

### 柔步双狮拳

她压低重心，向前踏出半步。两团蓝焰贴着手腕升起，在拳锋凝成了狮首。

---

#### 掌心的距离

夜风将那片枫叶送到了她面前。叶尖几乎碰到了狮子的鼻子。她摊开手，收住了力道。

##### 一片叶子

==叶子稳稳落在掌心。== 很久以前，她在练习场上试过上百次，风一过，手里只剩下叶柄。

###### 天亮之前

身后传来脚步声。雏田没有回头，把手向后递了递。一只小手接过了那片完好的红叶。

![环绕八卦的查克拉经络](./featured/moon-lions.svg "掌心")

---

**分镜手记：**用四格画出她收拳的过程。第一格从眼睛开始，最后一格只画两只手和一片叶子。[^moon-lions]

- 红色留给枫叶。
- 靛紫色留给逆风扬起的长发。
- 最亮的一笔画在两只狮子的眼睛上。

<!-- table-layout: col-widths="1:120" -->

| 画面 | 景别 | 格宽 |
| :--- | :--- | ---: |
| 凝望 | 特写 | 2 |
| 狮焰 | 远景 | 4 |
| 落叶 | 近景 | 3 |
| 双手 | 特写 | 3 |

> [!NOTE]
> 整页横分十二格。远景占四格，让人看清狮鬃与叶尖之间的距离。

>>>
纸上最亮的地方在哪里？

在她眼里，也在她指节上。
>>>

$$
2 + 4 + 3 + 3 = 12
$$

> [!TIP]
> 先画出手心和叶片，再补上两侧的狮鬃。

<!-- fold -->

**铅笔底稿**

    屋脊 ── 狮首 ── 风声 ── 枫叶

<!-- /fold -->

```yaml title="四格草图" {3-6} max-lines=5
纸张: 米白
格宽:
  凝望: 2
  狮焰: 4
  落叶: 3
  双手: 3
留白: 左侧
```

> [!WARNING]
> 别让屋脊的线穿过眼睛。把它往下移，目光就清楚了。

<!-- tabs -->

### | 顺序

```mermaid
flowchart LR
  A[凝望] --> B[狮焰] --> C[落叶] --> D[双手]
```

### | 格宽

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "panel": "凝望",
        "columns": 2
      },
      {
        "panel": "狮焰",
        "columns": 4
      },
      {
        "panel": "落叶",
        "columns": 3
      },
      {
        "panel": "双手",
        "columns": 3
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#8975e1",
    "cornerRadiusTopLeft": 3,
    "cornerRadiusTopRight": 3
  },
  "encoding": {
    "x": {
      "field": "panel",
      "type": "ordinal",
      "title": null,
      "sort": null,
      "axis": {
        "labelAngle": 0
      }
    },
    "y": {
      "field": "columns",
      "type": "quantitative",
      "title": "格宽"
    }
  }
}
```

### | 构图

```flowchart
st=>start: 草稿
clear=>condition: 看得清双手吗
move=>operation: 拉近
end=>end: 上色
st->clear
clear(yes)->end
clear(no)->move->clear
```

### | 对话

```sequence
小葵->雏田: 叶子呢
雏田-->小葵: 在这里
```

````markdown title="PlantUML"
```plantuml
@startuml
小葵->雏田: 叶子呢
雏田-->小葵: 在这里
@enduml
```
````

<!-- /tabs -->

- [x] 铺一层淡紫色
- [x] 加深衣褶
- [ ] 等纸干透再擦去铅笔线

页边改稿　~~远去~~　[-攥紧-] {+摊开+}

<!-- fold open -->

**屋脊与月光**

<!-- drawing-layout: width="280" -->

![山脊上方的月轮](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjAsInkiOjQ1LCJ3aWR0aCI6MjY2LCJoZWlnaHQiOjQwLCJwb2ludHMiOltbMCwwXSxbMzUsOV0sWzk0LDMxXSxbMTI1LDI2XSxbMTc0LDE1XSxbMjMxLC01XSxbMjY2LC05XV0sInN0cm9rZUNvbG9yIjoiIzc0NTc4NCIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoxMTEsImlkIjoiZGF3bjExMSJ9LHsidHlwZSI6ImxpbmUiLCJ4Ijo1LCJ5Ijo2OCwid2lkdGgiOjI1OCwiaGVpZ2h0IjozMiwicG9pbnRzIjpbWzAsMF0sWzQwLDEyXSxbNzgsMjJdLFsxNzAsMTldLFsyMjAsLTJdLFsyNTgsLTEwXV0sInN0cm9rZUNvbG9yIjoiI2E5OTBiNyIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoxMTIsImlkIjoiZGF3bjExMiJ9LHsidHlwZSI6ImxpbmUiLCJ4IjoxMDYsInkiOjI5LCJ3aWR0aCI6NDQsImhlaWdodCI6NDQsInBvaW50cyI6W1swLDBdLFsxLDZdLFszLDExXSxbNiwxNl0sWzExLDE5XSxbMTYsMjFdLFsyMiwyMl0sWzI4LDIxXSxbMzMsMTldLFszOCwxNl0sWzQxLDExXSxbNDMsNl0sWzQ0LDBdLFs0MywtNl0sWzQxLC0xMV0sWzM4LC0xNl0sWzMzLC0xOV0sWzI4LC0yMV0sWzIyLC0yMl0sWzE2LC0yMV0sWzExLC0xOV0sWzYsLTE2XSxbMywtMTFdLFsxLC02XSxbMCwwXV0sInN0cm9rZUNvbG9yIjoiI2E1OTlmZiIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoxMTMsImlkIjoiZGF3bjExMyJ9XSwiYXBwU3RhdGUiOnsibmFtZSI6Im1vb24tbGlvbnMifSwiZmlsZXMiOnt9fQ==)

1. 用两道弧线勾出屋脊。
2. 在山脊上方留一圈白。

> [!CAUTION]
> 水彩还湿时，第二笔容易洇进留白。

<!-- /fold -->

<u>哪一格最宽？</u> <u data-blank="狮焰">＿＿＿＿</u>

```input
狮焰
```

> [!IMPORTANT]
> 收笔前，把整页放远一点。你还能一眼找到那抹红吗？

<details>
<summary>题记</summary>
<p><ruby>日向雏田<rt>ひゅうが ヒナタ</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[^moon-lions]: 本页为主题原创短篇。作品资料见 https://naruto-official.com/
