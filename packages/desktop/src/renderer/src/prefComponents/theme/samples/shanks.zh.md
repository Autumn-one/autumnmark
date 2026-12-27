---
人物: 香克斯
海域: 东海
---

# 红发香克斯

风车村的约定
------------

那天，海风把码头上的酒桶吹得咕噜作响。路飞攥着拳头，冲着即将启航的**红发海贼团**喊出自己的梦想。香克斯停下脚步，摘下那顶带着红缎带的草帽，轻轻扣在了男孩头上。

> 等你成了出色的海贼，再把这顶帽子还给我。

### 赌在新时代

很多年后，白胡子问起那条留在*东海*的手臂。香克斯笑了。他还记得那双藏在帽檐下的眼睛，也记得那孩子说过的话。

---

#### 风向变了

海风又起，==雷德·佛斯号==扬起了帆。

![赤日下的帆船](./featured/shanks.svg "新世界")

##### 先看见的那片海

港口还很安静。可在香克斯的**见闻色霸气**里，火光已经沿着船队一路炸开。他收起笑意，右手握住了格里芬的刀柄。

###### 神避

从看见未来，到改写它，只隔着一剑。[^shanks]

**瞭望手记：**我在纸上记下四个瞬间，最后一格留给重新浮出水面的桅杆。

- 帽檐的红缎带
- 暗下来的海面
- 剑锋上的赤黑电弧

<!-- table-layout: col-widths="1:120" -->

| 画面 | 拍数 |
| :--- | ---: |
| 预见 | 3 |
| 握剑 | 2 |
| 神避 | 5 |
| 浪落 | 2 |

> [!NOTE]
> 把最宽的一格留给神避。

>>>
浪花落下时，你听到了什么？

只有风。
>>>

$$
3 + 2 + 5 + 2 = 12
$$

> [!TIP]
> 先勾出海平线，再补上浪尖。

<!-- fold -->

**起稿**

    预见 ── 握剑 ── 神避 ── 浪落

<!-- /fold -->

```yaml title="甲板分镜" {2-5} max-lines=4
镜头:
  预见: 3
  握剑: 2
  神避: 5
  浪落: 2
```

> [!WARNING]
> 别让桅杆挡住刀光。

<!-- tabs -->

### | 动作

```mermaid
flowchart LR
  A[预见] --> B[握剑] --> C[神避] --> D[浪落]
```

### | 节奏

```vega-lite
{
  "width": 260,
  "height": 140,
  "data": {
    "values": [
      {
        "shot": "预见",
        "beats": 3
      },
      {
        "shot": "握剑",
        "beats": 2
      },
      {
        "shot": "神避",
        "beats": 5
      },
      {
        "shot": "浪落",
        "beats": 2
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#de4a2f"
  },
  "encoding": {
    "x": {
      "field": "shot",
      "type": "ordinal",
      "sort": null,
      "title": null,
      "axis": {
        "labelAngle": 0
      }
    },
    "y": {
      "field": "beats",
      "type": "quantitative",
      "title": null
    }
  }
}
```

### | 取景

```flowchart
st=>start: 预见
op=>operation: 握剑
e=>end: 神避
st->op->e
```

### | 呼应

```sequence
瞭望手->舵手: 前方有浪
舵手-->瞭望手: 收帆
```

````markdown title="PlantUML"
```plantuml
@startuml
Lookout -> Helm: Swell ahead
Helm --> Lookout: Reef the sails
@enduml
```
````

<!-- /tabs -->

- [x] 铺上海面的底色
- [ ] 点亮刀锋

海风~~停了~~，帆布[-落下-] {+鼓起+}。

<!-- fold open -->

**航海速写**

<!-- drawing-layout: width="280" -->

![赤日与浪线](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsImlkIjoid2FrZTAiLCJ4IjowLCJ5IjowLCJ3aWR0aCI6MjcwLCJoZWlnaHQiOjcwLCJwb2ludHMiOltbMCw0Ml0sWzQxLDM3XSxbOTMsNDZdLFsxNDgsMzRdLFsyMDMsNDNdLFsyNzAsMzVdXSwic3Ryb2tlQ29sb3IiOiIjZjE0NDI4Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjgyOX0seyJ0eXBlIjoibGluZSIsImlkIjoid2FrZTEiLCJ4IjowLCJ5IjowLCJ3aWR0aCI6MjcwLCJoZWlnaHQiOjcwLCJwb2ludHMiOltbMCw1NV0sWzU1LDUwXSxbMTE4LDYxXSxbMTcwLDQ5XSxbMjQyLDUxXSxbMjcwLDQ2XV0sInN0cm9rZUNvbG9yIjoiI2RlOTgyZCIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjo4MzB9LHsidHlwZSI6ImxpbmUiLCJpZCI6Indha2UyIiwieCI6MCwieSI6MCwid2lkdGgiOjY3LCJoZWlnaHQiOjcwLCJwb2ludHMiOltbMCwwXSxbNDQsMjJdLFsyOSw4XSxbNjcsMjVdXSwic3Ryb2tlQ29sb3IiOiIjYTcyMjE1Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjgzMX0seyJ0eXBlIjoiZWxsaXBzZSIsImlkIjoic3VuIiwieCI6MTEzLCJ5IjoyLCJ3aWR0aCI6NDIsImhlaWdodCI6NDIsInN0cm9rZUNvbG9yIjoiI2ZmYmQ3NSIsImJhY2tncm91bmRDb2xvciI6IiNmYTQ1MjYiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyNzF9XSwiYXBwU3RhdGUiOnsibmFtZSI6InNoYW5rcyJ9LCJmaWxlcyI6e319)

1. 画一道弧线。
2. 把日轮藏在浪后。

> [!CAUTION]
> 第二道线要避开日轮。

<!-- /fold -->

<u>哪一幕最长？</u> <u data-blank="神避">＿＿＿＿</u>

```input
神避
```

> [!IMPORTANT]
> 最后一格要留白，等浪声消失。

<details>
<summary>题记</summary>
<p><ruby>红发<rt>あかがみ</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[^shanks]: 本页为主题创作的航海手记。作品资料见 https://one-piece.com/
