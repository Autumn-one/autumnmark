---
篇章: 七神下界篇 · 石昊
手记: 石国南门夜记
---

# 独战七神

> 那一夜，守城的人都在抬头看天。只有石昊转过身，往城里看了一眼。

七道天火
------------------

更鼓响过三遍，南门外还有一辆送粮的车。车轮卡在桥缝里，赶车的老人急得直跺脚。石昊把戟换到左手，替他抬了一把。**天上的第七道火，正落进他脚边的水洼。**

### 南门值夜簿

- [x] 把最后一辆粮车送进城
- [x] 收起吊桥，清点灯火
- [ ] 留一盏灯，照着回村的路

![城门上的灯](./featured/seven-gods.svg "石国南门夜记")

*七火临城*　云层裂开，七道火光落向下界。守卒把长矛攥得发烫，等着石皇下令。石昊只问了一句，南门外还有多少人没进来？[^lanterns]

#### 一人出城

粮车进城以后，吊桥又放下了一次。没有鼓，没有随行的旗队。白衣从那道窄窄的门缝里走出去，戟尖划过积水，桥上的灯火晃成了两半。

**皇道龙气**

>>>
两枚玉玺同时震响。长街上千家万户的瓦片都跟着颤了起来。赤云翻开，巨龙破空而下。石昊立在龙角之间，白发尽数扬起，身后的两条红绫绷得笔直。
>>>

##### 一夜白头

青铜殿影破碎的声音传到城里时，已经轻得像一片瓦落了地。风雪落在石昊的肩头。他抬手想拂去那一点白，才发现指间缠着的，原来是自己的头发。

---

###### 柳下归途

山路弯过最后一道石坎，村口那棵柳树就露了出来。有人从屋里端出一盏灯。隔着溪水，那人没喊陛下，只喊了一声，小昊。

<!-- fold -->

**夹在末页的纸条**

    外城  →  桥头  →  城楼  →  村口

~~陛下~~ → ==小昊==

<!-- /fold -->

**手记：**灯数是巡夜人的记号。石村那盏灯亮到了早上。

- [留灯数](#seven-gods)
- [手绘][gate]

<a name="seven-gods"></a>

<!-- table-layout: col-widths="1:104" -->

| 地点 | 留灯数 | 次序 |
| :--- | ---: | :---: |
| 外城 | 12 | 1 |
| 桥头 | 5 | 2 |
| 城楼 | 2 | 3 |
| 村口 | 1 | 4 |

> [!NOTE]
> 看桥下的倒影，就知道哪一盏灯还亮着。

合计　`lanterns`　$N$

$$
N = 12 + 5 + 2 + 1 = 20
$$

```yaml title="石国南门夜记" {3-5} max-lines=5
log: gate
lanterns:
  外城: 12
  桥头: 5
  城楼: 2
  村口: 1
total: 20
```

> [!WARNING]
> 北面的城垛已经松动。

<!-- tabs -->

### | 行迹

```mermaid
flowchart LR
  A[外城] --> B[桥头] --> C[城楼] --> D[村口]
```

### | 留灯数

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      { "x": "外城", "y": 12 },
      { "x": "桥头", "y": 5 },
      { "x": "城楼", "y": 2 },
      { "x": "村口", "y": 1 }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#efb760",
    "cornerRadiusTopLeft": 3,
    "cornerRadiusTopRight": 3
  },
  "encoding": {
    "x": {
      "field": "x",
      "type": "ordinal",
      "sort": null,
      "title": null,
      "axis": {
        "labelAngle": 0
      }
    },
    "y": {
      "field": "y",
      "type": "quantitative",
      "title": "留灯数",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | 岔路

```flowchart
st=>start: 外城
fork=>condition: 粮车到齐了吗?
left=>operation: 收桥
right=>operation: 等一等
st->fork
fork(yes)->left
fork(no)->right
```

### | 对话

```sequence
老兵->我: 还剩几盏?
我-->老兵: 村口留了一盏
```

````markdown title="PlantUML"
```plantuml
@startuml
老兵 -> 我: 还剩几盏?
我 --> 老兵: 村口留了一盏
@enduml
```
````

<!-- /tabs -->

<a name="seven-gods-sketch"></a>

<!-- fold open -->

**手绘 · 青石桥**

<!-- drawing-layout: width="280" -->

![青石桥](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjksInkiOjcyLCJ3aWR0aCI6MjI0LCJoZWlnaHQiOjIyLCJwb2ludHMiOltbMCwwXSxbMzksLTExXSxbODYsLTIyXSxbMTM2LC0yMl0sWzE4MywtMTJdLFsyMjQsMF1dLCJzdHJva2VDb2xvciI6IiNlZmI3NjAiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MTd9LHsidHlwZSI6ImxpbmUiLCJ4IjoxMCwieSI6OTQsIndpZHRoIjoyMjIsImhlaWdodCI6MzAsInBvaW50cyI6W1swLDBdLFszNCwtOV0sWzY1LC0yM10sWzg0LC0zMF0sWzEzNCwtMzBdLFsxNTQsLTIyXSxbMTkzLC04XSxbMjIyLDBdXSwic3Ryb2tlQ29sb3IiOiIjOGNkZGM3Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjE4fSx7InR5cGUiOiJsaW5lIiwieCI6MzUsInkiOjgzLCJ3aWR0aCI6MTIsImhlaWdodCI6MzAsInBvaW50cyI6W1swLDBdLFswLC0zMF0sWzEyLC0zMF0sWzEyLC0yXV0sInN0cm9rZUNvbG9yIjoiIzhjZGRjNyIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoxOX0seyJ0eXBlIjoibGluZSIsIngiOjE5NCwieSI6ODEsIndpZHRoIjoxMiwiaGVpZ2h0IjozMSwicG9pbnRzIjpbWzAsMF0sWzAsLTI4XSxbMTIsLTI4XSxbMTIsM11dLCJzdHJva2VDb2xvciI6IiM4Y2RkYzciLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjB9LHsidHlwZSI6ImxpbmUiLCJ4Ijo4MiwieSI6NjcsIndpZHRoIjoxMiwiaGVpZ2h0IjoyNSwicG9pbnRzIjpbWzAsMF0sWzAsLTI1XSxbMTIsLTI1XSxbMTIsLTNdXSwic3Ryb2tlQ29sb3IiOiIjOGNkZGM3Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjIxfSx7InR5cGUiOiJsaW5lIiwieCI6MTQ1LCJ5Ijo2NSwid2lkdGgiOjEyLCJoZWlnaHQiOjI3LCJwb2ludHMiOltbMCwwXSxbMCwtMjNdLFsxMiwtMjNdLFsxMiw0XV0sInN0cm9rZUNvbG9yIjoiIzhjZGRjNyIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyMn1dLCJhcHBTdGF0ZSI6eyJuYW1lIjoic2V2ZW4tZ29kcyIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjMWUzMDMwIn19)

1. 先用铅笔勾出轮廓。
2. 再用彩笔标出青石桥。

> [!TIP]
> 沿着第一笔画，最后再补上细节。

<!-- /fold -->

> [!CAUTION]
> 过桥时避开第三块木板。

[-陛下-] {+小昊+}

<u>村口留了几盏灯？</u> <u data-blank="一盏">＿＿＿＿</u>

```input
一盏
```

> [!IMPORTANT]
> 回村的路留给他自己走。

<details>
<summary>石国南门夜记</summary>
<p><ruby>荒<rt>huāng</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[gate]: #seven-gods-sketch "手绘"

[^lanterns]: 排版参考 https://commonmark.org/help/
