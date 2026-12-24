---
篇章: 完结篇 · 桔梗的告别
手记: 群星闪耀的夜晚
---

# 星落桔梗

> 她守了那么多年的夜。这一次，终于有人替她看着天亮。

把弓放下
------------------

风从草尖擦过去，吹弯了几朵桔梗。犬夜叉低下头，才发现她握弓的手已经松开了。那些一路跟随她的微光，**一盏一盏，向星河深处飘去**。

### 留在草地上的东西

- [x] 把散落的白羽箭收好
- [x] 解开缠在弓弦上的红线
- [ ] 记住她最后一次微笑的样子

![溪畔的弓与桔梗](./featured/kikyo-starlight.svg "群星闪耀的夜晚")

*林间微光*　桔梗在水边停了一会儿。死魂虫从林子里游出来，尾巴扫过溪面。一只小小的光团停在她袖口，像在等她发话。[^lights]

#### 破魔之矢

戈薇把弦拉到颊边。她知道这一箭要穿过怎样的瘴气，也知道自己最想救的是谁。指尖松开，紫光划进夜色。

**循光而来**

>>>
犬夜叉跑得很快。银发被树枝挂住，他连头也没回。那些从前让他知道桔梗就在附近的光，今晚都在往高处飞。
>>>

##### 星下告别

那一身用来挡住风雪的红衣，轻轻覆在白衣旁边。她终于不用再看守四魂之玉，也不用再为谁引路。她只是桔梗。

---

###### 花开如故

天亮以前，草叶上多了一层露。后来每逢花开，村里的孩子都喜欢来这里看星星。有人问起这是什么花，他低声念了一遍她的名字。

<!-- fold -->

**夹在末页的纸条**

    林间  →  溪边  →  草叶  →  袖口

~~故人~~ → ==花名==

<!-- /fold -->

**手记：**山里的人把这种花也叫作桔梗。

- [微光](#kikyo-starlight)
- [手绘][meadow]

<a name="kikyo-starlight"></a>

<!-- table-layout: col-widths="1:104" -->

| 地点 | 微光 | 次序 |
| :--- | ---: | :---: |
| 林间 | 9 | 1 |
| 溪边 | 6 | 2 |
| 草叶 | 3 | 3 |
| 袖口 | 1 | 4 |

> [!NOTE]
> 弓弦松下来，缠住的线也就解开了。

合计　`lights`　$N$

$$
N = 9 + 6 + 3 + 1 = 19
$$

```yaml title="群星闪耀的夜晚" {3-5} max-lines=5
log: meadow
lights:
  林间: 9
  溪边: 6
  草叶: 3
  袖口: 1
total: 19
```

> [!WARNING]
> 夜里溪水涨了，不要过河。

<!-- tabs -->

### | 行迹

```mermaid
flowchart LR
  A[林间] --> B[溪边] --> C[草叶] --> D[袖口]
```

### | 微光

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      { "x": "林间", "y": 9 },
      { "x": "溪边", "y": 6 },
      { "x": "草叶", "y": 3 },
      { "x": "袖口", "y": 1 }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#d0b4fc",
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
      "title": "微光",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | 岔路

```flowchart
st=>start: 林间
fork=>condition: 露水干了吗?
left=>operation: 收好弓弦
right=>operation: 再等一会
st->fork
fork(yes)->left
fork(no)->right
```

### | 对话

```sequence
孩子->犬夜叉: 这花叫什么?
犬夜叉-->孩子: 桔梗
```

````markdown title="PlantUML"
```plantuml
@startuml
孩子 -> 犬夜叉: 这花叫什么?
犬夜叉 --> 孩子: 桔梗
@enduml
```
````

<!-- /tabs -->

<a name="kikyo-starlight-sketch"></a>

<!-- fold open -->

**手绘 · 花瓣**

<!-- drawing-layout: width="280" -->

![花瓣](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjExMiwieSI6NTIsIndpZHRoIjoyNCwiaGVpZ2h0Ijo0NiwicG9pbnRzIjpbWzAsMF0sWy0xMiwtMjBdLFstOSwtMzNdLFswLC00Nl0sWzksLTMzXSxbMTIsLTIwXSxbMCwwXV0sInN0cm9rZUNvbG9yIjoiI2QwYjRmYyIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoxN30seyJ0eXBlIjoibGluZSIsIngiOjExMiwieSI6NTIsIndpZHRoIjo0NCwiaGVpZ2h0IjoyNCwicG9pbnRzIjpbWzAsMF0sWzE1LC0xOF0sWzI5LC0xOV0sWzQ0LC0xNF0sWzM0LC0yXSxbMjMsNV0sWzAsMF1dLCJzdHJva2VDb2xvciI6IiM4ZmRmZGQiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MTh9LHsidHlwZSI6ImxpbmUiLCJ4IjoxMTIsInkiOjUyLCJ3aWR0aCI6MjcsImhlaWdodCI6MzcsInBvaW50cyI6W1swLDBdLFsyMSw5XSxbMjcsMjFdLFsyNywzN10sWzEyLDMyXSxbMiwyM10sWzAsMF1dLCJzdHJva2VDb2xvciI6IiM4ZmRmZGQiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MTl9LHsidHlwZSI6ImxpbmUiLCJ4IjoxMTIsInkiOjUyLCJ3aWR0aCI6MjcsImhlaWdodCI6MzcsInBvaW50cyI6W1swLDBdLFstMiwyM10sWy0xMiwzMl0sWy0yNywzN10sWy0yNywyMV0sWy0yMSw5XSxbMCwwXV0sInN0cm9rZUNvbG9yIjoiIzhmZGZkZCIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyMH0seyJ0eXBlIjoibGluZSIsIngiOjExMiwieSI6NTIsIndpZHRoIjo0NCwiaGVpZ2h0IjoyNCwicG9pbnRzIjpbWzAsMF0sWy0yMyw1XSxbLTM0LC0yXSxbLTQ0LC0xNF0sWy0yOSwtMTldLFstMTUsLTE4XSxbMCwwXV0sInN0cm9rZUNvbG9yIjoiIzhmZGZkZCIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyMX1dLCJhcHBTdGF0ZSI6eyJuYW1lIjoia2lreW8tc3RhcmxpZ2h0Iiwidmlld0JhY2tncm91bmRDb2xvciI6IiMyNjI4NDQifX0=)

1. 先用铅笔勾出轮廓。
2. 再用彩笔标出花瓣。

> [!TIP]
> 沿着第一笔画，最后再补上细节。

<!-- /fold -->

> [!CAUTION]
> 白羽沾了露水，轻些拿。

[-故人-] {+花名+}

<u>她的名字是哪一种花？</u> <u data-blank="桔梗">＿＿＿＿</u>

```input
桔梗
```

> [!IMPORTANT]
> 请把最后一朵花留在原处。

<details>
<summary>群星闪耀的夜晚</summary>
<p><ruby>桔梗<rt>ききょう</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[meadow]: #kikyo-starlight-sketch "手绘"

[^lights]: 排版参考 https://commonmark.org/help/
