---
系列: 仙逆
卷次: 1
---

# 藤家人头堡

> 离家时，他还叫铁柱。再回赵国，已是满头白发。

结婴归赵
----------------

王林认得这条路。小时候跟父亲进城卖木器，走到坡顶，就能看见远处的城楼。那时他总要在路旁的大石头上歇一歇。如今他已结成**元婴**。从山坡到城门，只消一步。

这一步，他走了四百年。

### 城外的血月

残旗在风里翻卷。王林立在人头堡上，望着紧闭的城门，叫出了那个在心底念过无数次的名字。

==藤化元。==

![回乡路](./featured/xianni-teng.svg "回乡路")

- 父亲的刻刀，木柄已经磨得发亮。
- 一只车轮，轮缘有三道旧裂纹。
- 半张路引，最后一行墨迹已淡。[^xianni-teng]

<!-- table-layout: col-widths="1:96" -->

| 地点 | 里程 | 手记 |
| :--- | ---: | :--- |
| 坡顶 | 2 | 风吹草低 |
| 旧井 | 5 | 石槽还在 |
| 城门 | 11 | 旗已破 |
| 故园 | 18 | 村口无声 |

> [!NOTE]
> 井边那条小路，只有推过木车的人才认得。

#### 藤家城破

城楼上有人探出头来，又很快缩了回去。王林等着。那一年，王家院子里的人，连躲进屋里去的工夫都没有。

>>>
记得回去的路吗

沿着井边的车辙走
>>>

**手记：**回乡路 · ~~木屑~~ → 刀痕

> [!TIP]
> 把旧地图翻过来，背面还有一条铅笔线。

赵国旧道全程十八里，坡顶在第二里。

$$
d = 18 - 2 = 16
$$

<!-- fold -->

**回乡路**

    坡顶 ── 旧井 ── 城门 ── 故园

<!-- /fold -->

```yaml title="回乡路" {3-5} max-lines=5
volume: 1
unit: 里
observations:
  坡顶: 2
  旧井: 5
  城门: 11
  故园: 18
```

> [!WARNING]
> 南门的栈桥已经断了。

<!-- tabs -->

### | 行迹

```mermaid
flowchart LR
  A[坡顶] --> B[旧井] --> C[城门] --> D[故园]
```

### | 里程

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "x": "坡顶",
        "y": 2
      },
      {
        "x": "旧井",
        "y": 5
      },
      {
        "x": "城门",
        "y": 11
      },
      {
        "x": "故园",
        "y": 18
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#fa7964",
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
      "title": "里程",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | 岔路

```flowchart
st=>start: 坡顶
ready=>condition: 旧井?
a=>operation: 城门
b=>end: 故园
st->ready
ready(yes)->a->b
ready(no)->b
```

### | 回声

```sequence
A->B: 记得回去的路吗
B-->A: 沿着井边的车辙走
```

````markdown title="PlantUML"
```plantuml
@startuml
A->B: 记得回去的路吗
B-->A: 沿着井边的车辙走
@enduml
```
````

<!-- /tabs -->

##### 父亲的刻刀

他想起父亲磨刀的样子。磨石搁在井台边上，一瓢水泼下去，灰白的石浆顺着砖缝往下淌。

一块木料劈成两半，父亲总把没有木节的那半留给他。

- [x] 画下坡顶的景色
- [x] 对照旧日手记
- [ ] 重访最后一站

页边批注　[-木屑-] {+刀痕+}

<!-- fold open -->

**城墙 · 山村**

<!-- drawing-layout: width="280" -->

![城墙](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjYsInkiOjk1LCJ3aWR0aCI6MjM1LCJoZWlnaHQiOjUzLCJwb2ludHMiOltbMCwwXSxbMTgsLTIwXSxbNDAsLTIwXSxbNzUsLTUzXSxbOTgsLTI0XSxbMTUwLC0yNF0sWzE3NiwtMV0sWzIzNSwtMV1dLCJzdHJva2VDb2xvciI6IiNmZmNkOTciLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjN9LHsidHlwZSI6ImxpbmUiLCJ4IjoxODMsInkiOjkwLCJ3aWR0aCI6NDIsImhlaWdodCI6NDUsInBvaW50cyI6W1swLDBdLFswLC00NV0sWzQyLC00NV0sWzQyLDBdXSwic3Ryb2tlQ29sb3IiOiIjZmE3OTY0Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjI0fSx7InR5cGUiOiJsaW5lIiwieCI6MTcxLCJ5Ijo0Nywid2lkdGgiOjY1LCJoZWlnaHQiOjIyLCJwb2ludHMiOltbMCwwXSxbMzMsLTIyXSxbNjUsMF1dLCJzdHJva2VDb2xvciI6IiNmZmNkOTciLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjV9XSwiYXBwU3RhdGUiOnsibmFtZSI6InhpYW5uaS10ZW5nIiwidmlld0JhY2tncm91bmRDb2xvciI6IiMyMTE2MTkifX0=)

1. 从井台起笔，沿旧路画到城门。
2. 在路旁添一棵树，树下留两个人的位置。

> [!CAUTION]
> 不要在夜间走那条废弃的山道。

<!-- /fold -->

<u>他最惦记的是什么？</u> <u data-blank="门前的树">＿＿＿＿</u>

```input
门前的树
```

> [!IMPORTANT]
> 火熄了才能进村。

---

###### 故园

等到城头的火光熄了，王林转身往村子的方向走。家门口有一棵树，他想去看看还在不在。

<details>
<summary>回乡路</summary>
<p><ruby>仙逆<rt>Xiān Nì</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[^xianni-teng]: 更多排版示例见 https://commonmark.org/help/
