---
系列: 仙逆
卷次: 3
---

# 二战天道

> 婉儿的指尖触到脸颊时，王林忘了身后还有天道。

月星再战
----------------

月星上空裂开一道缝。王林循着熟悉的气息探手一抓，将隐在虚空里的**天道使者**一把拽了出来。漫天碎石间，一双眼睛缓缓睁开，那人眉心的四颗星也跟着亮了起来。

原来，天道也有一副古神之躯。

### 雨之仙剑

剑锋掠过，寂静的月星上落起了雨。每一滴雨里都有一轮明月，万千月影随着王林这一剑，齐齐撞向那道身影。

身后传来一声轻唤。==是李慕婉。==

![月星残卷](./featured/xianni-moon.svg "月星残卷")

- 第一滴雨落在剑脊上。
- 第二滴落在婉儿手背上。
- 第三滴沉进了水里的月亮。[^xianni-moon]

<!-- table-layout: col-widths="1:96" -->

| 地点 | 星点数 | 手记 |
| :--- | ---: | :--- |
| 月背 | 2 | 星光微弱 |
| 断崖 | 4 | 碎石悬空 |
| 水面 | 3 | 剑雨落下 |
| 掌心 | 1 | 余光未灭 |

> [!NOTE]
> 等水面静下来，才能看见倒影。

#### 天逆珠

李慕婉伸手抚过王林的脸颊。他想抓住她的手，指间却只剩下细碎的光。王林两手合拢，小心地聚起那些微光，送入天逆珠中。

>>>
你在看什么

看水里的月亮
>>>

**手记：**月星残卷 · ~~碎光~~ → 月影

> [!TIP]
> 月影碎了四次，最后又合成了一轮。

把四处拾得的星点合在掌心。

$$
N = 2 + 4 + 3 + 1 = 10
$$

<!-- fold -->

**月星残卷**

    月背 ── 断崖 ── 水面 ── 掌心

<!-- /fold -->

```yaml title="月星残卷" {3-5} max-lines=5
volume: 3
unit: 颗
observations:
  月背: 2
  断崖: 4
  水面: 3
  掌心: 1
```

> [!WARNING]
> 月背的裂缝还在扩大。

<!-- tabs -->

### | 行迹

```mermaid
flowchart LR
  A[月背] --> B[断崖] --> C[水面] --> D[掌心]
```

### | 星点数

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "x": "月背",
        "y": 2
      },
      {
        "x": "断崖",
        "y": 4
      },
      {
        "x": "水面",
        "y": 3
      },
      {
        "x": "掌心",
        "y": 1
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#91defd",
    "cornerRadiusTopLeft": 3,
    "cornerRadiusTopRight": 3
  },
  "encoding": {
    "x": {
      "field": "x",
      "type": "ordinal",
      "title": null,
      "sort": null,
      "axis": {
        "labelAngle": 0
      }
    },
    "y": {
      "field": "y",
      "type": "quantitative",
      "title": "星点数",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | 岔路

```flowchart
st=>start: 月背
ready=>condition: 断崖?
a=>operation: 水面
b=>end: 掌心
st->ready
ready(yes)->a->b
ready(no)->b
```

### | 回声

```sequence
A->B: 你在看什么
B-->A: 看水里的月亮
```

````markdown title="PlantUML"
```plantuml
@startuml
A->B: 你在看什么
B-->A: 看水里的月亮
@enduml
```
````

<!-- /tabs -->

##### 掌中微光

珠子静静躺在掌心。他等了很久，那里面再没有传来第二声呼唤。

他摊开手，掌心有一粒被月光照得发白的砂。他把那粒砂放回了岸边。

- [x] 画下月背的景色
- [x] 对照旧日手记
- [ ] 重访最后一站

页边批注　[-碎光-] {+月影+}

<!-- fold open -->

**悬剑 · 水面**

<!-- drawing-layout: width="280" -->

![悬剑](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjEwLCJ5Ijo5MSwid2lkdGgiOjIyNiwiaGVpZ2h0Ijo3LCJwb2ludHMiOltbMCwwXSxbNzIsMF0sWzEwNiw3XSxbMTQ4LDBdLFsyMjYsMF1dLCJzdHJva2VDb2xvciI6IiNlZGFiZGYiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjV9LHsidHlwZSI6ImxpbmUiLCJ4IjoxMTMsInkiOjUsIndpZHRoIjoxNCwiaGVpZ2h0Ijo4NiwicG9pbnRzIjpbWzAsMF0sWzAsMjFdLFstNywyOV0sWzAsODZdLFs3LDI5XSxbMCwyMV1dLCJzdHJva2VDb2xvciI6IiM5MWRlZmQiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjZ9LHsidHlwZSI6ImxpbmUiLCJ4Ijo5MywieSI6MjYsIndpZHRoIjozOSwiaGVpZ2h0IjowLCJwb2ludHMiOltbMCwwXSxbMzksMF1dLCJzdHJva2VDb2xvciI6IiNlZGFiZGYiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6Mjd9LHsidHlwZSI6ImxpbmUiLCJ4Ijo3OSwieSI6ODEsIndpZHRoIjoxMTEsImhlaWdodCI6OCwicG9pbnRzIjpbWzAsMF0sWy0yNSw1XSxbMTIsN10sWzQ4LDddLFs4NiwyXSxbNTQsLTFdXSwic3Ryb2tlQ29sb3IiOiIjOTFkZWZkIiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjI4fV0sImFwcFN0YXRlIjp7Im5hbWUiOiJ4aWFubmktbW9vbiIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjMTIxYTM2In19)

1. 先画一把垂向水面的剑。
2. 再从剑尖起笔，画出第一圈水纹。

> [!CAUTION]
> 别踩在悬空的碎石上。

<!-- /fold -->

<u>谁喊了他的名字？</u> <u data-blank="李慕婉">＿＿＿＿</u>

```input
李慕婉
```

> [!IMPORTANT]
> 把最后一点微光也收进珠中。

---

###### 生死轮回

后来，王林松开了手。父亲和母亲的魂魄并肩远去。走到最后，母亲回过头来，朝他笑了笑。

<details>
<summary>月星残卷</summary>
<p><ruby>仙逆<rt>Xiān Nì</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[^xianni-moon]: 更多排版示例见 https://commonmark.org/help/
