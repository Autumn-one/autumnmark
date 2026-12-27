---
手记: 朱雀圣使
地点: 狐岐山
---

# 狐岐夜话

月光照进石室的时候，幽姬正俯身替碧瑶掖好被角。廊外忽然传来一声脆响，像有人用指节叩了叩灯罩。她抬起眼，隔着一层黑纱，望见门缝里探进来一缕黑气。

> 她没有回头，只把那盏快熄的灯，往碧瑶身边推了推。

朱雀印
----------------

幽姬双手一翻，一掌向天，一掌覆地。两掌之间，**一点银光**骤然放大。那缕黑气碰到光，便从中间裂开，散作一地灰烬。门上的铜环还在轻轻晃动。

### 掌心银光

踩过石阶时，她听见身后有衣袖拂过灯台的声音。

![朱雀展翎](./featured/youji.svg "狐岐山夜色")

- [x] 剪去焦黑的灯芯
- [x] 掩好石室的门
- [ ] 再去桥上看一眼

#### 黑纱之下

>>>
黑纱被风掀起一角。她接住那根从半空飘落的赤羽，把它压进书页里。
>>>

##### 蛮荒旧事

**页边小记：**那一页没有字，只有一道斜斜的剑痕。[^note]

---

###### 灯火未熄

她回到石室时，灯还亮着。

<!-- fold -->

**夜巡路线**

    石室 → 长廊 → 木桥

~~熄灯~~ → ==添油==

<!-- /fold -->

- [指尖结印](#seal)
- [印纹草图][sketch]

<a name="seal"></a>

<!-- table-layout: col-widths="1:125" -->

| 手势 | 印法 | 光色 |
| :--- | :--- | ---: |
| 左键 | 落印 | 朱红 |
| 右键 | 玄羽护印 | 紫银 |
| 中键 | 朱雀凌空 | 银白 |

> [!NOTE]
> 在空白处按住左键起印，蓄力后松手破咒。

从按下到满印的时间记作 `T`。

$$
T = 0.42 + 1.10 = 1.52\,\mathrm{s}
$$

```yaml title="Seal" {2-4} max-lines=4
seal:
  name: Vermilion Bird
  delay: 420
  charge: 1100
  release: 1400
  unit: ms
```

> [!WARNING]
> 长廊里的灯又灭了一盏。

<!-- tabs -->

### | 结印

```mermaid
flowchart LR
  A[起印] --> B[聚光] --> C[破咒]
```

### | 持续时间

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      {
        "effect": "Tap",
        "ms": 520
      },
      {
        "effect": "Guard",
        "ms": 900
      },
      {
        "effect": "Beam",
        "ms": 1400
      },
      {
        "effect": "Bird",
        "ms": 2350
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#e67b87"
  },
  "encoding": {
    "x": {
      "field": "effect",
      "type": "nominal",
      "title": null
    },
    "y": {
      "field": "ms",
      "type": "quantitative",
      "title": "ms"
    }
  }
}
```

### | 巡夜

```flowchart
st=>start: Watch
gate=>condition: Smoke?
yes=>operation: Cast seal
no=>operation: Wait
st->gate
gate(yes)->yes
gate(no)->no
```

### | 回音

```sequence
Bell->Gate: Ring
Gate-->Bell: Echo
```

````markdown title="PlantUML"
```plantuml
@startuml
Bell -> Gate: Ring
Gate --> Bell: Echo
@enduml
```
````

<!-- /tabs -->

<a name="sketch"></a>

<!-- fold open -->

**银芒印纹**

<!-- drawing-layout: width="220" -->

![朱雀印](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJzZWFsLTAiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjUsInkiOjUsIndpZHRoIjoxOTAsImhlaWdodCI6MTkwLCJzdHJva2VDb2xvciI6IiNkNjg3OTUiLCJiYWNrZ3JvdW5kQ29sb3IiOiJ0cmFuc3BhcmVudCIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjAsIm9wYWNpdHkiOjEwMCwic2VlZCI6NzIwLCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjU0MSwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbH0seyJpZCI6InNlYWwtMSIsInR5cGUiOiJlbGxpcHNlIiwieCI6MTYsInkiOjE2LCJ3aWR0aCI6MTY4LCJoZWlnaHQiOjE2OCwic3Ryb2tlQ29sb3IiOiIjZGZjZGVjIiwiYmFja2dyb3VuZENvbG9yIjoidHJhbnNwYXJlbnQiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsInNlZWQiOjcyMSwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo1NDIsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGx9LHsiaWQiOiJzZWFsLTIiLCJ0eXBlIjoiZGlhbW9uZCIsIngiOjg0LCJ5IjoyNiwid2lkdGgiOjMyLCJoZWlnaHQiOjE0OCwic3Ryb2tlQ29sb3IiOiIjZmY3NTY4IiwiYmFja2dyb3VuZENvbG9yIjoidHJhbnNwYXJlbnQiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsInNlZWQiOjcyMiwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo1NDMsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGx9LHsiaWQiOiJzZWFsLTMiLCJ0eXBlIjoiZGlhbW9uZCIsIngiOjI2LCJ5Ijo4NCwid2lkdGgiOjE0OCwiaGVpZ2h0IjozMiwic3Ryb2tlQ29sb3IiOiIjZmZmMGRmIiwiYmFja2dyb3VuZENvbG9yIjoidHJhbnNwYXJlbnQiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsInNlZWQiOjcyMywidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo1NDQsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGx9LHsiaWQiOiJzZWFsLTQiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjkzLCJ5Ijo5Mywid2lkdGgiOjE0LCJoZWlnaHQiOjE0LCJzdHJva2VDb2xvciI6IiNmZmY2ZGMiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjZmY5YTg2IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MCwib3BhY2l0eSI6MTAwLCJzZWVkIjo3MjQsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NTQ1LCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsfV0sImFwcFN0YXRlIjp7Im5hbWUiOiJ5b3VqaSIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjMTcxMDIyIn0sImZpbGVzIjp7fX0=)

1. 勾出内外两道印环。
2. 在圆心点出一颗银星。

> [!TIP]
> 顺时针或逆时针画圈，让朱雀印随手势旋转。

<!-- /fold -->

> [!CAUTION]
> 莫惊醒石室里的人。

[-灯灭-] {+灯明+}

<u>幽姬是哪一位圣使？</u> <u data-blank="朱雀">＿＿＿＿</u>

```input
朱雀
```

> [!IMPORTANT]
> 选中一行文字，看朱羽怎样勾勒选区。

<details>
<summary>夜巡手记</summary>
<p><ruby>翎<rt>líng</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[sketch]: #sketch

[^note]: 排版参考 https://commonmark.org/help/
