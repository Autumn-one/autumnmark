---
地点: 空座町
物件: 黑蝶
---

# 月牙天冲

雨停之前
----------------

空座町的雨下到第三夜。巡到河堤时，我才发现，桥下多了一盏灯。

灯下站着个背书包的小孩，鞋带松了，手里紧紧攥着一枚**代行证**。

> 他说，等雨停了，哥哥就会沿着这条路来接他。

### 刀的名字

我蹲下来给他系鞋带。桥面上响起一串很重的脚步声，紧接着，整条街的灯一盏盏灭了。

背后的白布忽然绷紧。雨声里，有人叫我拔刀。

==斩月。那两个字落下时，水面上多了一轮月亮。==

- 从河堤
- 经桥下
- 到对岸[^bleach]

<!-- table-layout: col-widths="1:102" -->

| 路标 | 累计分钟 |
| :--- | ---: |
| 河堤 | 0 |
| 桥下 | 12 |
| 路灯 | 28 |
| 对岸 | 45 |

> [!NOTE]
> 这张表从出发时算起。

#### 黑月越过河堤

那道黑影从桥上扑下来的时候，我往前跨了一步。红光贴着水面掠过去，把整条河分成了两半。

>>>
我回头看他。小孩把两只手捂在眼睛上，指缝却张得很大。

他问我，天上那个月亮，明天还会长回来吗？
>>>

**手记：**最后一段路走了十七分钟。

> [!TIP]
> 算一算从第三个路标到终点花了多久。

$$
45 - 28 = 17
$$

<!-- fold -->

**沿途记录**

    河堤 ── 桥下 ── 路灯 ── 对岸

<!-- /fold -->

```yaml title="沿途记录" {3-5} max-lines=5
unit: 分钟
from: 河堤
route:
  河堤: 0
  桥下: 12
  路灯: 28
  对岸: 45
```

> [!WARNING]
> 途中有一处岔路，别错过第二个路标。

<!-- tabs -->

### | 路线

```mermaid
flowchart LR
  A[河堤] --> B[桥下] --> C[路灯] --> D[对岸]
```

### | 分钟

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "place": "河堤",
        "minutes": 0
      },
      {
        "place": "桥下",
        "minutes": 12
      },
      {
        "place": "路灯",
        "minutes": 28
      },
      {
        "place": "对岸",
        "minutes": 45
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#dd584b"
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
st=>start: 河堤
next=>condition: 桥下?
pause=>operation: 路灯
end=>end: 对岸
st->next
next(yes)->pause->end
next(no)->end
```

### | 问路

```sequence
A->B: 下一站？
B-->A: 路灯
```

````markdown title="PlantUML"
```plantuml
@startuml
A->B: 下一站？
B-->A: 路灯
@enduml
```
````

<!-- /tabs -->

##### 天亮以前

- [x] 归还代行证
- [ ] 把伞送回商店

行囊　~~河堤~~　[-桥下-] {+黑蝶+}

<!-- fold open -->

**路线草图**

<!-- drawing-layout: width="280" -->

![沿途记录](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjAsInkiOjAsIndpZHRoIjoyMTAsImhlaWdodCI6NzIsInBvaW50cyI6W1swLDcyXSxbNTIsMjRdLFs5MiwzN10sWzE0MCw0XSxbMjAwLDI0XV0sInN0cm9rZUNvbG9yIjoiI2RkNTg0YiIsInN0cm9rZVdpZHRoIjozLCJzZWVkIjozMiwiaWQiOiJibGVhY2gtcGF0aCJ9XSwiYXBwU3RhdGUiOnsibmFtZSI6ImJsZWFjaCIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjMTcxODFiIn19)

1. 先标出起点。
2. 再补上最后一段路。

> [!CAUTION]
> 草图没有按比例绘制。

<!-- /fold -->

<u>终点在哪里？</u> <u data-blank="对岸">＿＿＿＿</u>

```input
对岸
```

> [!IMPORTANT]
> 记得在天黑前收好手记。

---

###### 归途的蝶

天快亮的时候，一只黑蝶落在了桥头。小孩把代行证塞回我手里，忽然向我身后跑去。

对岸有人撑着伞，弯下腰，仔仔细细替他又系了一遍鞋带。

![夜巡终了](./featured/bleach.svg "月牙天冲")

我把刀收起来。那一天，空座町的雨终于停了。

<details>
<summary>夜巡终了</summary>
<p><ruby>月牙天冲<rt>Getsuga Tensho</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[^bleach]: 更多排版示例见 https://commonmark.org/help/
