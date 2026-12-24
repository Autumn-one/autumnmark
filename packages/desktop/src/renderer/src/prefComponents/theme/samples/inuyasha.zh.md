---
地点: 御神木
物件: 枫叶
---

# 穿越时空的思念

井那边的秋天
----------------

今天放学回家，我在鞋柜里捡到一片红枫。东京的枫树还青着，我一眼就认出了它。

五百年前，**御神木**最靠近井口的那根枝桠，总是比别处先红。

> 原来那边已经是秋天了。你有没有记得，把窗纸补好？

### 带去战国的东西

书包收拾了三次。课本留在桌上，换洗的衣服压到底下，最上面塞了两盒你爱吃的泡面。

妈妈从厨房追出来，又往我手里放了两个热饭团。

==她朝我眨眨眼，说这回可别一个人全吃光了。==

- 从神社
- 经井口
- 到村口[^inuyasha]

<!-- table-layout: col-widths="1:102" -->

| 路标 | 累计分钟 |
| :--- | ---: |
| 神社 | 0 |
| 井口 | 12 |
| 树下 | 28 |
| 村口 | 45 |

> [!NOTE]
> 这张表从出发时算起。

#### 落在掌心的光

井底的泥土很凉。我仰起头，天色从浅蓝一点点沉下去，几缕紫光从指缝之间升起来。

>>>
树叶沙沙响了一阵，井沿上忽然垂下来一截红色的衣袖。

你还是那句话，怎么这么慢啊。
>>>

**手记：**最后一段路走了十七分钟。

> [!TIP]
> 算一算从第三个路标到终点花了多久。

$$
45 - 28 = 17
$$

<!-- fold -->

**沿途记录**

    神社 ── 井口 ── 树下 ── 村口

<!-- /fold -->

```yaml title="沿途记录" {3-5} max-lines=5
unit: 分钟
from: 神社
route:
  神社: 0
  井口: 12
  树下: 28
  村口: 45
```

> [!WARNING]
> 途中有一处岔路，别错过第二个路标。

<!-- tabs -->

### | 路线

```mermaid
flowchart LR
  A[神社] --> B[井口] --> C[树下] --> D[村口]
```

### | 分钟

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "place": "神社",
        "minutes": 0
      },
      {
        "place": "井口",
        "minutes": 12
      },
      {
        "place": "树下",
        "minutes": 28
      },
      {
        "place": "村口",
        "minutes": 45
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#ac3923"
  },
  "encoding": {
    "x": {
      "field": "place",
      "type": "ordinal",
      "sort": null,
      "title": null
    },
    "y": {
      "field": "minutes",
      "type": "quantitative",
      "title": "分钟"
    }
  }
}
```

### | 岔路

```flowchart
st=>start: 神社
next=>condition: 井口?
pause=>operation: 树下
end=>end: 村口
st->next
next(yes)->pause->end
next(no)->end
```

### | 问路

```sequence
A->B: 下一站？
B-->A: 树下
```

````markdown title="PlantUML"
```plantuml
@startuml
A->B: 下一站？
B-->A: 树下
@enduml
```
````

<!-- /tabs -->

##### 书包里的清单

- [x] 带上药箱和弓弦
- [ ] 给七宝留一包金平糖

行囊　~~神社~~　[-井口-] {+枫叶+}

<!-- fold open -->

**路线草图**

<!-- drawing-layout: width="280" -->

![沿途记录](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjAsInkiOjAsIndpZHRoIjoyMTAsImhlaWdodCI6NzIsInBvaW50cyI6W1swLDU3XSxbNTgsMjBdLFs3MSw2Nl0sWzExNCwxMF0sWzE3Niw0XV0sInN0cm9rZUNvbG9yIjoiI2FjMzkyMyIsInN0cm9rZVdpZHRoIjozLCJzZWVkIjozMiwiaWQiOiJpbnV5YXNoYS1wYXRoIn1dLCJhcHBTdGF0ZSI6eyJuYW1lIjoiaW51eWFzaGEiLCJ2aWV3QmFja2dyb3VuZENvbG9yIjoiI2ZmZmFmMSJ9fQ==)

1. 先标出起点。
2. 再补上最后一段路。

> [!CAUTION]
> 草图没有按比例绘制。

<!-- /fold -->

<u>终点在哪里？</u> <u data-blank="村口">＿＿＿＿</u>

```input
村口
```

> [!IMPORTANT]
> 记得在天黑前收好手记。

---

###### 一起回去

回村的路上，我走在前面，你提着书包跟在后面。那两个饭团早就凉了，你却吃得很香。

越过最后一道山坡的时候，家家户户的灯都亮了。

![又是一年枫红](./featured/inuyasha.svg "穿越时空的思念")

我把那片枫叶夹进日记里，给今天写下两个日期。

<details>
<summary>又是一年枫红</summary>
<p><ruby>穿越时空的思念<rt>Affections Touching Across Time</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[^inuyasha]: 更多排版示例见 https://commonmark.org/help/
