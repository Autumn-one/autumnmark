---
篇章: 完美世界 · 石毅
地点: 虚神界
---

# 重瞳者

虚神界上，重瞳初开
----------------

石阶的尽头悬着一道门。门后没有路，只有云海翻涌，托着几座断去半截的古殿。

石毅停在最后一级。风将额前的碎发吹开，他抬眼，**一眸双瞳**，云中便多出一条旁人看不见的路。

> 众人只见云开，他却看见风从何处起。

### 瞳中天地

一片铜叶从殿角落下。左瞳映出它此刻的模样，右瞳里，它已穿过云层，轻轻碰在一块青石上。

他向前迈了一步。脚下空无一物，远处却传来一声清响。

铜叶落在了他看见的地方。

![重瞳与八印](./featured/double-pupils.svg "天生重瞳")

- [x] 登上石阶
- [ ] 找出云里的路
- [ ] 记下铜叶落地的声音

#### 麒麟踏天

>>>
第一声雷响在脚下。石毅踏过的地方，一圈细小的石屑离地而起，停在半空。
>>>

##### 上苍劫光

**场边手记：**他胸前亮起一枚古老的骨文。那一瞬，万山的影子都倒向天边。[^sky]

---

###### 一眼万年

他循着金色长河望去。旧日战台早已坍入云海，只有那一级石阶还在。

<!-- fold -->

**四幕手记**

    开瞳 → 踏天 → 劫光 → 补天

~~开瞳~~ → ==补天==

<!-- /fold -->

- [战台记录](#arena)
- [重瞳示意][sky]

<a name="arena"></a>

<!-- table-layout: col-widths="1:125" -->

| 宝术 | 形迹 | 数量 |
| :--- | :--- | ---: |
| 重瞳开天 | 瞳印 | 8 |
| 麒麟九踏 | 震波 | 9 |

> [!NOTE]
> 每一步都在石面留下一道金纹。

合计　`marks`　$N$

$$
N = 8 + 9 = 17
$$

```yaml title="Shi Yi" {2-4} max-lines=4
arena:
  gate: open
  leaf: copper
  pupils: 2
  seals: 8
  steps: 9
```

> [!WARNING]
> 退到金线以外，石台边缘已经裂开。

<!-- tabs -->

### | 四幕

```mermaid
flowchart LR
  A[开瞳] --> B[踏天] --> C[劫光] --> D[补天]
```

### | 光点

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      {
        "phase": "开瞳",
        "count": 2
      },
      {
        "phase": "踏天",
        "count": 9
      },
      {
        "phase": "劫光",
        "count": 1
      },
      {
        "phase": "补天",
        "count": 5
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#48c3bf"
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
      "title": null
    }
  }
}
```

### | 补天

```flowchart
st=>start: 开瞳
fork=>condition: 天穹有裂隙？
left=>operation: 补天
right=>operation: 踏天
st->fork
fork(yes)->left
fork(no)->right
```

### | 回音

```sequence
Shi Yi->Gate: 开瞳
Gate-->Shi Yi: 回响
```

````markdown title="PlantUML"
```plantuml
@startuml
ShiYi -> Gate: 开瞳
Gate --> ShiYi: 回响
@enduml
```
````

<!-- /tabs -->

<a name="pupils"></a>

<!-- fold open -->

**手绘双瞳**

<!-- drawing-layout: width="280" -->

![重瞳](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJwdXBpbDAiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjAsInkiOjAsIndpZHRoIjoyMjQsImhlaWdodCI6MTU0LCJzdHJva2VDb2xvciI6IiNlMGFlNjAiLCJiYWNrZ3JvdW5kQ29sb3IiOiJ0cmFuc3BhcmVudCIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MTIzNCwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3NzMsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJwdXBpbDEiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjQ5LCJ5IjoxNCwid2lkdGgiOjEyNiwiaGVpZ2h0IjoxMjYsInN0cm9rZUNvbG9yIjoiIzdjZTNkZiIsImJhY2tncm91bmRDb2xvciI6IiMxMTQ3NTYiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjEyMzUsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NzczLCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoicHVwaWwyIiwidHlwZSI6ImVsbGlwc2UiLCJ4Ijo2OSwieSI6NTcsIndpZHRoIjo0MCwiaGVpZ2h0Ijo0MCwic3Ryb2tlQ29sb3IiOiIjZWRjNDczIiwiYmFja2dyb3VuZENvbG9yIjoiIzA0MTYyMCIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MTIzNiwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3NzMsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJwdXBpbDMiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjExNSwieSI6NTcsIndpZHRoIjo0MCwiaGVpZ2h0Ijo0MCwic3Ryb2tlQ29sb3IiOiIjZWRjNDczIiwiYmFja2dyb3VuZENvbG9yIjoiIzA0MTYyMCIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MTIzNywidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3NzMsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9XSwiYXBwU3RhdGUiOnsibmFtZSI6ImRvdWJsZS1wdXBpbHMiLCJ2aWV3QmFja2dyb3VuZENvbG9yIjoiIzExMTgyMiJ9LCJmaWxlcyI6e319)

1. 先画出环形轮廓。
2. 在虹膜内并排点出双瞳。

> [!TIP]
> 在空白处移动鼠标画圈，唤出八枚瞳印。

<!-- /fold -->

> [!CAUTION]
> 碎石还在坠落。

[-破碎-] {+复原+}

<u>石毅天生的能力是什么？</u> <u data-blank="重瞳">＿＿＿＿</u>

```input
重瞳
```

> [!IMPORTANT]
> 拾起铜叶，带它回家。

<details>
<summary>场边手记</summary>
<p><ruby>瞳<rt>tóng</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[sky]: #pupils

[^sky]: 排版参考 https://commonmark.org/help/
