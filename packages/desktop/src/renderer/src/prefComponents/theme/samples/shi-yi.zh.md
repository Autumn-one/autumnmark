---
篇章: 完美世界 · 虚神界
地点: 天空战场
---

# 重瞳开天

一眼洞穿虚妄
----------------

风停在石阶的第九级。石毅抬眼，漫天的碎石里，只有一粒尘埃还在往下落。

在他人眼里，那不过是一点灰。在他的**重瞳**里，灰烬拖着两道影子。一道随风没入云海，另一道逆着时光，落回尚未碎裂的战台。

> 若这一眼能望尽来路，我偏要看，那条未曾走过的路。

### 双瞳之间

云底响起第一声雷。青光向内收拢，金色的骨文逐枚浮起，在两枚瞳仁之间铺开一道细如发丝的天隙。

![重瞳与天门](./featured/shi-yi.svg "重瞳开天")

- [x] 描下铜环内侧的回纹
- [x] 标出九道落足的位置
- [ ] 找到第九级石阶上的裂痕

#### 上苍劫光

>>>
石毅没有动。先动的是整片天。苍穹裂开，一道白金色的光柱穿过雷云，在石阶尽头炸开。
>>>

##### 补天之术

**场边手记：**一线青芒追上坠落的残片，断柱升回原处，旗角重新舒展。只有石阶上的一道旧痕，始终未曾弥合。[^sky]

---

###### 第九级石阶

石毅低头看了许久，终于抬脚，跨过了它。

<!-- fold -->

**记下四次转折**

    凝视 → 聚光 → 开天 → 补天

~~凝视~~ → ==补天==

<!-- /fold -->

- [宝术手札](#arena)
- [重瞳示意][sky]

<a name="arena"></a>

<!-- table-layout: col-widths="1:125" -->

| 宝术 | 招式 | 次数 |
| :--- | :--- | ---: |
| 朱雀四击 | 击 | 4 |
| 麒麟九踏 | 踏 | 9 |

> [!NOTE]
> 麒麟步每落一次，战台就多一道裂纹。

合计　`moves`　$N$

$$
N = 4 + 9 = 13
$$

```yaml title="重瞳开天" {2-4} max-lines=4
arena:
  location: sky
  iris: jade
  pupils: 2
  strikes: 4
  steps: 9
```

> [!WARNING]
> 站远些，石台边缘已经裂开。

<!-- tabs -->

### | 凝视

```mermaid
flowchart LR
  A[凝视] --> B[聚光] --> C[开天] --> D[补天]
```

### | 光点

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      {
        "phase": "凝视",
        "count": 1
      },
      {
        "phase": "聚光",
        "count": 2
      },
      {
        "phase": "开天",
        "count": 4
      },
      {
        "phase": "补天",
        "count": 10
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#55caba"
  },
  "encoding": {
    "x": {
      "field": "phase",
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
      "title": "光点"
    }
  }
}
```

### | 开天

```flowchart
st=>start: 凝视
fork=>condition: 天门已开？
left=>operation: 归位
right=>operation: 聚力
st->fork
fork(yes)->left
fork(no)->right
```

### | 观痕

```sequence
石毅->战台: 重瞳
战台-->石毅: 裂痕显现
```

````markdown title="PlantUML"
```plantuml
@startuml
ShiYi -> Arena: 重瞳
Arena --> ShiYi: 裂痕显现
@enduml
```
````

<!-- /tabs -->

<a name="pupils"></a>

<!-- fold open -->

**手绘重瞳**

<!-- drawing-layout: width="280" -->

![重瞳](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJwdXBpbC0wIiwidHlwZSI6ImVsbGlwc2UiLCJ4IjowLCJ5IjowLCJ3aWR0aCI6MjY0LCJoZWlnaHQiOjEzNCwic3Ryb2tlQ29sb3IiOiIjZTliZTc4IiwiYmFja2dyb3VuZENvbG9yIjoidHJhbnNwYXJlbnQiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjExNywidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3NzMsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJwdXBpbC0xIiwidHlwZSI6ImVsbGlwc2UiLCJ4Ijo3MSwieSI6MjgsIndpZHRoIjo3OCwiaGVpZ2h0Ijo3OCwic3Ryb2tlQ29sb3IiOiIjNzVlNWNlIiwiYmFja2dyb3VuZENvbG9yIjoiIzBiMjYyYiIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MTE3LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjc3MywiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6InB1cGlsLTIiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjE1OSwieSI6NDgsIndpZHRoIjozOCwiaGVpZ2h0IjozOCwic3Ryb2tlQ29sb3IiOiIjNzVlNWNlIiwiYmFja2dyb3VuZENvbG9yIjoiIzBiMjYyYiIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MTE3LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjc3MywiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX1dLCJhcHBTdGF0ZSI6eyJuYW1lIjoic2hpLXlpIiwidmlld0JhY2tncm91bmRDb2xvciI6IiMxMTE4MjIifSwiZmlsZXMiOnt9fQ==)

1. 先画出环形轮廓。
2. 在环内画出一大一小两枚瞳仁。

> [!TIP]
> 在空白处移动鼠标画圈，开启重瞳阵。

<!-- /fold -->

> [!CAUTION]
> 碎石还在坠落。

[-余烬-] {+新生+}

<u>石毅天生的能力是什么？</u> <u data-blank="重瞳">＿＿＿＿</u>

```input
重瞳
```

> [!IMPORTANT]
> 别忘了第九级石阶。

<details>
<summary>场边手记</summary>
<p><ruby>瞳<rt>tóng</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[sky]: #pupils "手绘"

[^sky]: 排版参考 https://commonmark.org/help/
