---
篇章: 完美世界 · 火灵儿
地点: 火桑林
---

# 火桑花开

火桑林的春天
----------------

第一朵花开的时候，火灵儿正在树下晒被子。她踮着脚，把绳子往高处挪了挪，一片花瓣就落进了领口。

她缩了缩脖子，伸手去够，忽然想起从前也有个人，喜欢把**火桑花**偷偷插进她的发间。

> 要是他今天回来，正好能赶上这一树花。

### 给石昊的信

你走时栽下的那棵小树，今年比屋檐还高了。我把秋千系在最粗的那根枝上，坐上去一荡，就能看见山口。

![火桑枝](./featured/huo-linger.svg "火桑花开")

- [x] 换掉磨毛的秋千绳
- [x] 拾起树下的第一朵花
- [ ] 把信交给他

#### 信纸的折痕

>>>
火灵儿把纸折好，又拆了。信末的空白处，还能再写上一行字。
>>>

##### 花笺

**补记：**等你回来，我们换一根长些的绳子吧。[^spring]

---

###### 山口的灯

天色暗了。她把灯挂在窗外，远远看去，像枝头又多了一朵花。

<!-- fold -->

**窗前手记**

    清晨 → 晌午 → 黄昏 → 入夜

~~清晨~~ → ==入夜==

<!-- /fold -->

- 窗前的花记在第一栏。
- 秋千旁的花留到明天再数。

<!-- table-layout: col-widths="1:125" -->

| 时辰 | 盛开的花 |
| :--- | ---: |
| 清晨 | 1 |
| 晌午 | 3 |
| 黄昏 | 5 |
| 入夜 | 8 |

> [!NOTE]
> 只数窗前的这一枝。

$$
1 + 2 + 2 + 3 = 8
$$

```yaml title="花期" {2-4} max-lines=4
branch:
  dawn: 1
  noon: 3
  dusk: 5
  night: 8
```

> [!WARNING]
> 夜里风大，记得关好窗。

<!-- tabs -->

### | 时辰

```mermaid
flowchart LR
  A[清晨] --> B[晌午] --> C[黄昏] --> D[入夜]
```

### | 花期

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      {
        "hour": "清晨",
        "count": 1
      },
      {
        "hour": "晌午",
        "count": 3
      },
      {
        "hour": "黄昏",
        "count": 5
      },
      {
        "hour": "入夜",
        "count": 8
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#ff9365"
  },
  "encoding": {
    "x": {
      "field": "hour",
      "type": "ordinal",
      "sort": null,
      "title": null,
      "axis": {
        "labelAngle": 0
      }
    },
    "y": {
      "field": "count",
      "type": "quantitative",
      "title": "花朵"
    }
  }
}
```

### | 花笺

```flowchart
st=>start: 拾花
dry=>operation: 压花
end=>end: 封笺
st->dry->end
```

### | 回信

```sequence
Ling->Hao: 花开了
Hao-->Ling: 等我
```

````markdown title="PlantUML"
```plantuml
@startuml
Ling -> Hao: Blossom
Hao --> Ling: Reply
@enduml
```
````

<!-- /tabs -->

<!-- fold open -->

**五瓣火桑**

<!-- drawing-layout: width="280" -->

![火桑花](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJhcHBTdGF0ZSI6eyJuYW1lIjoiaHVvLWxpbmdlciIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjMjExNjFmIn0sImZpbGVzIjp7fSwiZWxlbWVudHMiOlt7ImlkIjoibXVsYmVycnktMCIsInR5cGUiOiJlbGxpcHNlIiwieCI6NjEsInkiOjE2LCJ3aWR0aCI6MzgsImhlaWdodCI6NTgsImFuZ2xlIjowLCJzdHJva2VDb2xvciI6IiNmZmI0NjciLCJiYWNrZ3JvdW5kQ29sb3IiOiIjYjUyMDIzIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJncm91cElkcyI6W10sImZyYW1lSWQiOm51bGwsInJvdW5kbmVzcyI6bnVsbCwic2VlZCI6MTg1LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjMsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJtdWxiZXJyeS0xIiwidHlwZSI6ImVsbGlwc2UiLCJ4Ijo5NC4yODY5NzgwNzAzMzAzOCwieSI6NDAuMTg0NDA1MTk2ODc2ODQsIndpZHRoIjozOCwiaGVpZ2h0Ijo1OCwiYW5nbGUiOjEuMjU2NjM3MDYxNDM1OTE3Miwic3Ryb2tlQ29sb3IiOiIjZmZiNDY3IiwiYmFja2dyb3VuZENvbG9yIjoiI2I1MjAyMyIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJyb3VuZG5lc3MiOm51bGwsInNlZWQiOjE4NiwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo0LCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJ1cGRhdGVkIjoxLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoibXVsYmVycnktMiIsInR5cGUiOiJlbGxpcHNlIiwieCI6ODEuNTcyNDgzODMwMjM2NTYsInkiOjc5LjMxNTU5NDgwMzEyMzE2LCJ3aWR0aCI6MzgsImhlaWdodCI6NTgsImFuZ2xlIjoyLjUxMzI3NDEyMjg3MTgzNDUsInN0cm9rZUNvbG9yIjoiI2ZmYjQ2NyIsImJhY2tncm91bmRDb2xvciI6IiNiNTIwMjMiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsImdyb3VwSWRzIjpbXSwiZnJhbWVJZCI6bnVsbCwicm91bmRuZXNzIjpudWxsLCJzZWVkIjoxODcsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NSwiaXNEZWxldGVkIjpmYWxzZSwiYm91bmRFbGVtZW50cyI6bnVsbCwidXBkYXRlZCI6MSwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6Im11bGJlcnJ5LTMiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjQwLjQyNzUxNjE2OTc2MzQ0LCJ5Ijo3OS4zMTU1OTQ4MDMxMjMxNiwid2lkdGgiOjM4LCJoZWlnaHQiOjU4LCJhbmdsZSI6My43Njk5MTExODQzMDc3NTE3LCJzdHJva2VDb2xvciI6IiNmZmI0NjciLCJiYWNrZ3JvdW5kQ29sb3IiOiIjYjUyMDIzIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJncm91cElkcyI6W10sImZyYW1lSWQiOm51bGwsInJvdW5kbmVzcyI6bnVsbCwic2VlZCI6MTg4LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjYsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJtdWxiZXJyeS00IiwidHlwZSI6ImVsbGlwc2UiLCJ4IjoyNy43MTMwMjE5Mjk2Njk2MjMsInkiOjQwLjE4NDQwNTE5Njg3Njg1LCJ3aWR0aCI6MzgsImhlaWdodCI6NTgsImFuZ2xlIjo1LjAyNjU0ODI0NTc0MzY2OSwic3Ryb2tlQ29sb3IiOiIjZmZiNDY3IiwiYmFja2dyb3VuZENvbG9yIjoiI2I1MjAyMyIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJyb3VuZG5lc3MiOm51bGwsInNlZWQiOjE4OSwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3LCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJ1cGRhdGVkIjoxLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoibXVsYmVycnktNSIsInR5cGUiOiJlbGxpcHNlIiwieCI6NzEsInkiOjcxLCJ3aWR0aCI6MTgsImhlaWdodCI6MTgsImFuZ2xlIjo2LjI4MzE4NTMwNzE3OTU4Niwic3Ryb2tlQ29sb3IiOiIjZmZiNDY3IiwiYmFja2dyb3VuZENvbG9yIjoiI2ZmY2U3MyIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJyb3VuZG5lc3MiOm51bGwsInNlZWQiOjE5MCwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo4LCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJ1cGRhdGVkIjoxLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfV19)

1. 画出花心。
2. 添上五片花瓣。

> [!TIP]
> 在空白处移动鼠标画圈，召唤朱雀。

<!-- /fold -->

> [!CAUTION]
> 压花时，别压坏了花蕊。

[-花苞-] {+盛放+}

<u>信要寄给谁？</u> <u data-blank="石昊">＿＿＿＿</u>

```input
石昊
```

> [!IMPORTANT]
> 把最早开的那朵花夹进信里。

<details>
<summary>字音</summary>
<p><ruby>桑<rt>sāng</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[^spring]: 排版参考 https://commonmark.org/help/
