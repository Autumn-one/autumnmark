---
人物: 君麻吕
血继限界: 尸骨脉
---

# 骨上生花

> 柳枝碰了一下水面。等第二圈涟漪散开，他已经到了岸上。

柳之舞
----------------

雨从午后下到黄昏。君麻吕站在柳树下，听见身后的脚步声。他没有回头，只把手腕往里收了半寸。**一枚柳叶**贴着骨刃滑下来，在他指尖打了个转。

小时候，他也这样等过一片叶子。铁窗离地太高，他看不见树。每逢起风，窗格里就有一道细细的绿影，==在石墙上来回写着同一个字==。

### 椿之舞

山茶开在转弯处。他跑得很快，骨刀向前一送，枝叶从刃的两旁分开。花还好好地留在枝上。他走出很远，才发觉白袖上多了一粒花粉。

- 浅滩的水刚好没过脚背。
- 山口的石碑上有人刻过一个箭头。
- 松林尽头，可以望见整座山谷。[^kimimaro]

<!-- table-layout: col-widths="1:102" -->

| 地点 | 累计步数 | 路标 |
| :--- | ---: | :--- |
| 浅滩 | 0 | 柳树 |
| 山口 | 24 | 山茶 |
| 松林 | 65 | 老松 |
| 谷底 | 100 | 蕨草 |

> [!NOTE]
> 从柳树开始数，石碑恰好在第二十四步。

#### 唐松之舞

起先是左肩。接着，右肩、手肘、肋下，雪白的骨刺一根根张开。隔着这座小小的白树林，君麻吕望见远处一棵唐松。

>>>
风从哪一边来？

听骨刺之间的哨音。
>>>

**手记：**松树一年添一圈年轮。他低头看了看自己，这一圈只用了眨眼的工夫。

> [!TIP]
> 要算出穿过松林的步数，先减掉走到林边的那段路。

$$
100 - 65 = 35
$$

<!-- fold -->

**雨中小径**

    浅滩 ── 山口 ── 松林 ── 谷底

<!-- /fold -->

```yaml title="山行手记" {3-5} max-lines=5
unit: 步
weather: 小雨
route:
  浅滩: 0
  山口: 24
  松林: 65
  谷底: 100
```

> [!WARNING]
> 雨水漫过石碑，原来的箭头已经看不清了。

<!-- tabs -->

### | 行迹

```mermaid
flowchart LR
  A[浅滩] --> B[山口] --> C[松林] --> D[谷底]
```

### | 步数

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "place": "浅滩",
        "steps": 0
      },
      {
        "place": "山口",
        "steps": 24
      },
      {
        "place": "松林",
        "steps": 65
      },
      {
        "place": "谷底",
        "steps": 100
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#256758",
    "cornerRadiusTopLeft": 3,
    "cornerRadiusTopRight": 3
  },
  "encoding": {
    "x": {
      "field": "place",
      "type": "ordinal",
      "title": null,
      "sort": null,
      "axis": {
        "labelAngle": 0
      }
    },
    "y": {
      "field": "steps",
      "type": "quantitative",
      "title": "步数"
    }
  }
}
```

### | 岔路

```flowchart
st=>start: 浅滩
ready=>condition: 山口?
tree=>operation: 松林
valley=>end: 谷底
st->ready
ready(yes)->tree->valley
ready(no)->valley
```

### | 回声

```sequence
A->B: 起风了吗
B-->A: 听林梢
```

````markdown title="PlantUML"
```plantuml
@startuml
A->B: 起风了吗
B-->A: 听林梢
@enduml
```
````

<!-- /tabs -->

##### 铁线花之舞

骨鞭绕过青石，带回半截花藤。一朵紫花挂在最后一节上，还在微微发颤。

- [x] 松开掌心
- [x] 把绕错的一圈慢慢退回去
- [ ] 等花重新抬起头

页边批注　~~折下~~　[-解开-] {+放回原处+}

<!-- fold open -->

**骨林速写**

<!-- drawing-layout: width="280" -->

![骨林与飞鸟](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjAsInkiOjEwNywid2lkdGgiOjIzOSwiaGVpZ2h0IjoxMiwicG9pbnRzIjpbWzAsMF0sWzQyLC0xMF0sWzkwLC00XSxbMTM1LC0xMV0sWzE4MCwtNl0sWzIzOSwtMTJdXSwic3Ryb2tlQ29sb3IiOiIjMjY1NzQ5Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjkwLCJpZCI6ImZlcm4wIn0seyJ0eXBlIjoibGluZSIsIngiOjIxLCJ5IjoxMDAsIndpZHRoIjoyMCwiaGVpZ2h0Ijo3MiwicG9pbnRzIjpbWzAsMF0sWzYsLTM2XSxbLTEsLTcyXSxbMTYsLTQzXSxbMTksLTJdXSwic3Ryb2tlQ29sb3IiOiIjMjY1NzQ5Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjkxLCJpZCI6ImZlcm4xIn0seyJ0eXBlIjoibGluZSIsIngiOjU4LCJ5Ijo5OCwid2lkdGgiOjM2LCJoZWlnaHQiOjUyLCJwb2ludHMiOltbMCwwXSxbMTMsLTMzXSxbMzYsLTUxXSxbMjEsLTE4XSxbMTgsMV1dLCJzdHJva2VDb2xvciI6IiMyNjU3NDkiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6OTIsImlkIjoiZmVybjIifSx7InR5cGUiOiJsaW5lIiwieCI6OTgsInkiOjk5LCJ3aWR0aCI6MjQsImhlaWdodCI6OTksInBvaW50cyI6W1swLDBdLFs5LC00OV0sWzIsLTk5XSxbMjQsLTU4XSxbMTksLTJdXSwic3Ryb2tlQ29sb3IiOiIjMjY1NzQ5Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjkzLCJpZCI6ImZlcm4zIn0seyJ0eXBlIjoibGluZSIsIngiOjE0MSwieSI6OTgsIndpZHRoIjo0MiwiaGVpZ2h0Ijo3MiwicG9pbnRzIjpbWzAsMF0sWzE1LC00MV0sWzQyLC03Ml0sWzI3LC0zMF0sWzIwLDBdXSwic3Ryb2tlQ29sb3IiOiIjMjY1NzQ5Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjk0LCJpZCI6ImZlcm40In0seyJ0eXBlIjoibGluZSIsIngiOjE4NywieSI6OTksIndpZHRoIjozNCwiaGVpZ2h0Ijo0NiwicG9pbnRzIjpbWzAsMF0sWzE0LC0zMV0sWzM0LC00Nl0sWzIyLC0xN10sWzE1LC0yXV0sInN0cm9rZUNvbG9yIjoiIzI2NTc0OSIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjo5NSwiaWQiOiJmZXJuNSJ9LHsidHlwZSI6ImxpbmUiLCJ4IjoxNTEsInkiOjE1LCJ3aWR0aCI6MjEsImhlaWdodCI6OSwicG9pbnRzIjpbWzAsMF0sWzEwLDZdLFsyMSwtM11dLCJzdHJva2VDb2xvciI6IiNhZDM4MmUiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6OTYsImlkIjoiZmVybjYifSx7InR5cGUiOiJsaW5lIiwieCI6MTg4LCJ5IjozMCwid2lkdGgiOjIxLCJoZWlnaHQiOjksInBvaW50cyI6W1swLDBdLFs5LDddLFsyMSwtMl1dLCJzdHJva2VDb2xvciI6IiNhZDM4MmUiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6OTcsImlkIjoiZmVybjcifV0sImFwcFN0YXRlIjp7Im5hbWUiOiJraW1pbWFybyIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjZmNmYWY0In19)

1. 沿着山脊勾出一排弧线。
2. 在最高的骨刺旁添两只飞鸟。

> [!CAUTION]
> 留出纸上的白，别把晨雾涂满。

<!-- /fold -->

<u>鞭梢带回了什么？</u> <u data-blank="半截花藤">＿＿＿＿</u>

```input
半截花藤
```

> [!IMPORTANT]
> 花藤比头发还细。松手的时候要慢。

---

###### 早蕨之舞

一夜之间，骨刺越过树梢，刺穿了雾气。君麻吕的影子落在一块空地上。那里，一株真正的蕨草正慢慢舒展，叶尖还卷着，像一只没有握紧的手。

![日出时的白色森林](./featured/kimimaro.svg "早蕨")

一只鸟拣了根最稳当的白枝，收起翅膀。过了一会儿，林子里响起了第一声鸟鸣。

<details>
<summary>卷末手记</summary>
<p><ruby>君麻吕<rt>Kimimaro</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[^kimimaro]: 更多排版示例见 https://commonmark.org/help/
