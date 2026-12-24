---
地点: 城门
物件: 铅笔
---

# 自由之翼

城门开启之前
----------------

天还没亮，马厩里已经挤满了人。新兵把地图摊在草料箱上，问我那片空白要走几天。

我把铅笔递给他。**墙外调查**的第一条规矩，是把亲眼见过的路画下来。

> 他想了想，在地图最远的地方，画了一条蓝色的线。

### 绿色信号弹

城门升到一半，晨光先钻了进来。马群踏过石板，前方的绿色烟迹向东倾斜。

我看见他一只手攥紧缰绳，另一只手隔着斗篷按住了胸前的地图。

==风从墙外吹来，带着青草被踩碎的气味。==

- 从马厩
- 经城门
- 到河岸[^attack-on-titan]

<!-- table-layout: col-widths="1:102" -->

| 路标 | 累计分钟 |
| :--- | ---: |
| 马厩 | 0 |
| 城门 | 12 |
| 林间 | 28 |
| 河岸 | 45 |

> [!NOTE]
> 这张表从出发时算起。

#### 林间的钢索

第一枚锚钩钉进树干的时候，我听到左侧也响了一声。两根钢索在林间交错，又立刻分开。

>>>
他比我先到了树冠。云在我们脚下散开，露出一条从未标记过的河。

那支铅笔就别在他耳后，短得只剩半截了。
>>>

**手记：**最后一段路走了十七分钟。

> [!TIP]
> 算一算从第三个路标到终点花了多久。

$$
45 - 28 = 17
$$

<!-- fold -->

**沿途记录**

    马厩 ── 城门 ── 林间 ── 河岸

<!-- /fold -->

```yaml title="沿途记录" {3-5} max-lines=5
unit: 分钟
from: 马厩
route:
  马厩: 0
  城门: 12
  林间: 28
  河岸: 45
```

> [!WARNING]
> 途中有一处岔路，别错过第二个路标。

<!-- tabs -->

### | 路线

```mermaid
flowchart LR
  A[马厩] --> B[城门] --> C[林间] --> D[河岸]
```

### | 分钟

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "place": "马厩",
        "minutes": 0
      },
      {
        "place": "城门",
        "minutes": 12
      },
      {
        "place": "林间",
        "minutes": 28
      },
      {
        "place": "河岸",
        "minutes": 45
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#28614e"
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
st=>start: 马厩
next=>condition: 城门?
pause=>operation: 林间
end=>end: 河岸
st->next
next(yes)->pause->end
next(no)->end
```

### | 问路

```sequence
A->B: 下一站？
B-->A: 林间
```

````markdown title="PlantUML"
```plantuml
@startuml
A->B: 下一站？
B-->A: 林间
@enduml
```
````

<!-- /tabs -->

##### 出发前检查

- [x] 复核气瓶压力与备用刀片
- [ ] 把河道抄入远征地图

行囊　~~马厩~~　[-城门-] {+铅笔+}

<!-- fold open -->

**路线草图**

<!-- drawing-layout: width="280" -->

![沿途记录](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjAsInkiOjAsIndpZHRoIjoyMTAsImhlaWdodCI6NzIsInBvaW50cyI6W1swLDU1XSxbNDQsNTVdLFs3MCwxNV0sWzEyOSw2NV0sWzIxMCw3XV0sInN0cm9rZUNvbG9yIjoiIzI4NjE0ZSIsInN0cm9rZVdpZHRoIjozLCJzZWVkIjozMiwiaWQiOiJhdHRhY2stb24tdGl0YW4tcGF0aCJ9XSwiYXBwU3RhdGUiOnsibmFtZSI6ImF0dGFjay1vbi10aXRhbiIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjZjhmNWU4In19)

1. 先标出起点。
2. 再补上最后一段路。

> [!CAUTION]
> 草图没有按比例绘制。

<!-- /fold -->

<u>终点在哪里？</u> <u data-blank="河岸">＿＿＿＿</u>

```input
河岸
```

> [!IMPORTANT]
> 记得在天黑前收好手记。

---

###### 地图的尽头

傍晚清点装备时，他把地图铺在两只膝盖上。新画的河道歪歪扭扭，一直延伸到纸边。

我问他要不要擦掉早上那条蓝线。他摇了摇头，从背包里翻出第二张纸。

![远征记录完毕](./featured/attack-on-titan.svg "自由之翼")

再给我一张吧。海应该还在更远的地方。

<details>
<summary>远征记录完毕</summary>
<p><ruby>自由之翼<rt>Wings of Freedom</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[^attack-on-titan]: 更多排版示例见 https://commonmark.org/help/
