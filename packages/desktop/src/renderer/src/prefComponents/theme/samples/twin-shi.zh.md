---
篇章: 完美世界 · 虚神界
地点: 天空战场
---

# 双石大战

天空战场
----------------

石昊踩上最后一级石阶时，脚下的云海忽然静了。对岸，石毅睁开一双**重瞳**。风里有一粒碎石，正沿着来路退回裂缝。

> 这一战，他要亲手给年少时的自己一个交代。

战戟压下，石昊横过断剑。两柄兵器相抵的刹那，崩落的石屑才重新坠向虚神界的深处。

### 鹏翼破钟

钟壁在四面合拢。石昊把**鲲鹏宝术**收在方寸之间，金羽一展，细密的裂纹转眼爬到了穹顶。

![鲲鹏与重瞳](./featured/twin-shi.svg "双石大战")

- [x] 辨出重瞳的虚影
- [x] 循着钟声找到薄处
- [ ] 在钟声消散前冲出去

#### 一骨再生

>>>
石毅胸前亮起熟悉的符文。那道上苍劫光曾属于石昊，此刻却朝他落下。石昊垂下眼，看见胸口有一点新光。
>>>

##### 十洞天

**场边手记：**数到第十处，眼前的金光已连成一圈。[^sky]

---

###### 云海无声

尘埃落尽，石昊听见一粒碎石滚过脚边。

<!-- fold -->

**记下四次转折**

    试探 → 交锋 → 破钟 → 重生

~~试探~~ → ==重生==

<!-- /fold -->

- [交手记录](#arena)
- [洞天示意][sky]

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

```yaml title="双石大战" {2-4} max-lines=4
arena:
  location: sky
  sword: broken
  halberd: intact
  strikes: 4
  steps: 9
```

> [!WARNING]
> 站远些，石台边缘已经裂开。

<!-- tabs -->

### | 交手

```mermaid
flowchart LR
  A[试探] --> B[交锋] --> C[破钟] --> D[重生]
```

### | 光点

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      {
        "phase": "试探",
        "count": 1
      },
      {
        "phase": "交锋",
        "count": 2
      },
      {
        "phase": "破钟",
        "count": 4
      },
      {
        "phase": "重生",
        "count": 10
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#efad63"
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

### | 脱困

```flowchart
st=>start: 试探
fork=>condition: 道钟已破？
left=>operation: 展翼
right=>operation: 聚力
st->fork
fork(yes)->left
fork(no)->right
```

### | 应战

```sequence
Shi Yi->Shi Hao: 重瞳
Shi Hao-->Shi Yi: 鲲鹏
```

````markdown title="PlantUML"
```plantuml
@startuml
ShiYi -> ShiHao: 重瞳
ShiHao --> ShiYi: 鲲鹏
@enduml
```
````

<!-- /tabs -->

<a name="grottoes"></a>

<!-- fold open -->

**手绘十洞天**

<!-- drawing-layout: width="280" -->

![十洞天](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJncm90dG8tMCIsInR5cGUiOiJlbGxpcHNlIiwieCI6MTkyLCJ5Ijo5MCwid2lkdGgiOjI0LCJoZWlnaHQiOjI0LCJzdHJva2VDb2xvciI6IiNkYTkzMjkiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjMTg1MjY5IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMTcsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NzczLCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiZ3JvdHRvLTEiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjE3NS4wMDI1MTI0OTkzNzAzLCJ5IjoxMjguMjA2MDQxMzk5MDEwNzYsIndpZHRoIjoyNCwiaGVpZ2h0IjoyNCwic3Ryb2tlQ29sb3IiOiIjZGE5MzI5IiwiYmFja2dyb3VuZENvbG9yIjoiIzE4NTI2OSIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MTE4LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjc3NCwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6Imdyb3R0by0yIiwidHlwZSI6ImVsbGlwc2UiLCJ4IjoxMzAuNTAyNTEyNDk5MzcwMywieSI6MTUxLjgxODY3MzU1OTE4NSwid2lkdGgiOjI0LCJoZWlnaHQiOjI0LCJzdHJva2VDb2xvciI6IiNkYTkzMjkiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjMTg1MjY5IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMTksInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6Nzc1LCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiZ3JvdHRvLTMiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjc1LjQ5NzQ4NzUwMDYyOTY5LCJ5IjoxNTEuODE4NjczNTU5MTg1LCJ3aWR0aCI6MjQsImhlaWdodCI6MjQsInN0cm9rZUNvbG9yIjoiI2RhOTMyOSIsImJhY2tncm91bmRDb2xvciI6IiMxODUyNjkiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjEyMCwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3NzYsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJncm90dG8tNCIsInR5cGUiOiJlbGxpcHNlIiwieCI6MzAuOTk3NDg3NTAwNjI5NjksInkiOjEyOC4yMDYwNDEzOTkwMTA3Niwid2lkdGgiOjI0LCJoZWlnaHQiOjI0LCJzdHJva2VDb2xvciI6IiNkYTkzMjkiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjMTg1MjY5IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMjEsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6Nzc3LCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiZ3JvdHRvLTUiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjE0LCJ5Ijo5MC4wMDAwMDAwMDAwMDAwMSwid2lkdGgiOjI0LCJoZWlnaHQiOjI0LCJzdHJva2VDb2xvciI6IiNkYTkzMjkiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjMTg1MjY5IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMjIsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6Nzc4LCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiZ3JvdHRvLTYiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjMwLjk5NzQ4NzUwMDYyOTY3NCwieSI6NTEuNzkzOTU4NjAwOTg5MjYsIndpZHRoIjoyNCwiaGVpZ2h0IjoyNCwic3Ryb2tlQ29sb3IiOiIjZGE5MzI5IiwiYmFja2dyb3VuZENvbG9yIjoiIzE4NTI2OSIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MTIzLCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjc3OSwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6Imdyb3R0by03IiwidHlwZSI6ImVsbGlwc2UiLCJ4Ijo3NS40OTc0ODc1MDA2Mjk2NiwieSI6MjguMTgxMzI2NDQwODE1MDIsIndpZHRoIjoyNCwiaGVpZ2h0IjoyNCwic3Ryb2tlQ29sb3IiOiIjZGE5MzI5IiwiYmFja2dyb3VuZENvbG9yIjoiIzE4NTI2OSIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MTI0LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjc4MCwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6Imdyb3R0by04IiwidHlwZSI6ImVsbGlwc2UiLCJ4IjoxMzAuNTAyNTEyNDk5MzcwMywieSI6MjguMTgxMzI2NDQwODE1MDEzLCJ3aWR0aCI6MjQsImhlaWdodCI6MjQsInN0cm9rZUNvbG9yIjoiI2RhOTMyOSIsImJhY2tncm91bmRDb2xvciI6IiMxODUyNjkiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjEyNSwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3ODEsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJncm90dG8tOSIsInR5cGUiOiJlbGxpcHNlIiwieCI6MTc1LjAwMjUxMjQ5OTM3MDMsInkiOjUxLjc5Mzk1ODYwMDk4OTIzLCJ3aWR0aCI6MjQsImhlaWdodCI6MjQsInN0cm9rZUNvbG9yIjoiI2RhOTMyOSIsImJhY2tncm91bmRDb2xvciI6IiMxODUyNjkiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjEyNiwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3ODIsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9XSwiYXBwU3RhdGUiOnsibmFtZSI6InR3aW4tc2hpIiwidmlld0JhY2tncm91bmRDb2xvciI6IiMxMTE4MjIifSwiZmlsZXMiOnt9fQ==)

1. 先画出环形轮廓。
2. 沿环点出十处洞天。

> [!TIP]
> 在空白处移动鼠标画圈，可以唤出十洞天。

<!-- /fold -->

> [!CAUTION]
> 碎石还在坠落。

[-余烬-] {+新生+}

<u>石毅天生的能力是什么？</u> <u data-blank="重瞳">＿＿＿＿</u>

```input
重瞳
```

> [!IMPORTANT]
> 把断剑带回去。

<details>
<summary>场边手记</summary>
<p><ruby>瞳<rt>tóng</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[sky]: #grottoes "手绘"

[^sky]: 排版参考 https://commonmark.org/help/
