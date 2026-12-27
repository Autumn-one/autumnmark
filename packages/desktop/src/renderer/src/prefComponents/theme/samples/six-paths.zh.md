---
雨隐手记 / Rain journal: 06
---

# 佩恩六道

视野共享
----------------

雨从高塔的管道间落下。第一滴碰到屋檐时，整座村子的轮廓已经映在长门眼里。

> 六双眼睛，看见同一场雨。

### 黑棒与轮回眼

黑棒传递查克拉，**轮回眼**将六处视野连在一起。即使绕到身后，仍在另一道的视线里。

![雨隐村夜景](./featured/six-paths.svg "雨隐之夜")

- [x] 畜生道召来通灵兽
- [x] 修罗道展开机关臂
- [ ] 饿鬼道吸收查克拉

#### 天道的引力

>>>
黑核升空，第一块石头离开地面。接着是屋瓦、断墙，最后连山坡都朝天上坠去。
>>>

##### 雨幕之后

**观察记录：**人间道读取记忆，地狱道借阎王修复受损的佩恩。[^notes]

---

###### 雨停的那一刻

塔顶的水滴落入积水，六圈波纹逐渐重叠。

<!-- fold -->

**巡查路线**

    西桥 → 排水管 → 塔顶

~~分散~~ → ==会合==

<!-- /fold -->

- [引力与斥力](#force)
- [瞳纹草图][iris]

<a name="force"></a>

<!-- table-layout: col-widths="1:125" -->

| 术式 | 方向 | 手势 |
| :--- | :--- | ---: |
| 神罗天征 | 向外 | 左键 |
| 万象天引 | 向内 | 右键 |

> [!NOTE]
> 在空白处按住左键，松开后观察地爆天星。

记两次落雨的间隔为 `delay` $\Delta t$。

$$
\Delta t = t_2 - t_1
$$

```yaml title="Rain" {2-4} max-lines=4
village:
  name: Amegakure
  paths: 6
  weather: rain
  time: midnight
  watch: west
```

> [!WARNING]
> 有人越过了西桥。

<!-- tabs -->

### | 传递

```mermaid
flowchart LR
  A[长门] --> B[黑棒] --> C[六道]
```

### | 降雨

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      { "hour": "01", "mm": 2 },
      { "hour": "02", "mm": 6 },
      { "hour": "03", "mm": 8 },
      { "hour": "04", "mm": 3 }
    ]
  },
  "mark": { "type": "bar", "color": "#c297ef" },
  "encoding": {
    "x": { "field": "hour", "type": "ordinal", "title": null },
    "y": { "field": "mm", "type": "quantitative", "title": "mm" }
  }
}
```

### | 感知

```flowchart
st=>start: Rain
gate=>condition: Intruder?
yes=>operation: Alert
no=>operation: Watch
st->gate
gate(yes)->yes
gate(no)->no
```

### | 巡查

```sequence
Tower->Bridge: Report
Bridge-->Tower: All clear
```

````markdown title="PlantUML"
```plantuml
@startuml
Tower -> Bridge: Report
Bridge --> Tower: All clear
@enduml
```
````

<!-- /tabs -->

<a name="iris"></a>

<!-- fold open -->

**轮回眼的同心圆**

<!-- drawing-layout: width="220" -->

![轮回眼](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJyaW5nLTAiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjEyLCJ5IjoxMiwid2lkdGgiOjE5MiwiaGVpZ2h0IjoxOTIsInN0cm9rZUNvbG9yIjoiIzI2MTMyZSIsImJhY2tncm91bmRDb2xvciI6IiNjYmEwZjYiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjozLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsInNlZWQiOjQyLCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjM2NSwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6InJpbmctMSIsInR5cGUiOiJlbGxpcHNlIiwieCI6MzAsInkiOjMwLCJ3aWR0aCI6MTU2LCJoZWlnaHQiOjE1Niwic3Ryb2tlQ29sb3IiOiIjMjYxMzJlIiwiYmFja2dyb3VuZENvbG9yIjoiI2NiYTBmNiIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjMsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjAsIm9wYWNpdHkiOjEwMCwic2VlZCI6NDMsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6MzY2LCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoicmluZy0yIiwidHlwZSI6ImVsbGlwc2UiLCJ4Ijo0OCwieSI6NDgsIndpZHRoIjoxMjAsImhlaWdodCI6MTIwLCJzdHJva2VDb2xvciI6IiMyNjEzMmUiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjY2JhMGY2IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Mywic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MCwib3BhY2l0eSI6MTAwLCJzZWVkIjo0NCwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjozNjcsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJyaW5nLTMiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjY2LCJ5Ijo2Niwid2lkdGgiOjg0LCJoZWlnaHQiOjg0LCJzdHJva2VDb2xvciI6IiMyNjEzMmUiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjY2JhMGY2IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Mywic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MCwib3BhY2l0eSI6MTAwLCJzZWVkIjo0NSwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjozNjgsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJyaW5nLTQiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjg0LCJ5Ijo4NCwid2lkdGgiOjQ4LCJoZWlnaHQiOjQ4LCJzdHJva2VDb2xvciI6IiMyNjEzMmUiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjY2JhMGY2IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Mywic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MCwib3BhY2l0eSI6MTAwLCJzZWVkIjo0NiwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjozNjksImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJyaW5nLTUiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjEwMSwieSI6MTAxLCJ3aWR0aCI6MTQsImhlaWdodCI6MTQsInN0cm9rZUNvbG9yIjoiIzI2MTMyZSIsImJhY2tncm91bmRDb2xvciI6IiMxOTBjMjYiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjozLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsInNlZWQiOjQ3LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjM3MCwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX1dLCJhcHBTdGF0ZSI6eyJuYW1lIjoic2l4LXBhdGhzIiwidmlld0JhY2tncm91bmRDb2xvciI6IiMxMjBlMjQifSwiZmlsZXMiOnt9fQ==)

1. 画出瞳孔。
2. 保持圆心不动，逐圈向外扩展。

> [!TIP]
> 在正文空白处画圈，唤出通灵阵。

<!-- /fold -->

> [!CAUTION]
> 碎石正在升空。

[-引力-] {+斥力+}

<u>哪一道能吸收查克拉？</u> <u data-blank="饿鬼道">＿＿＿＿</u>

```input
饿鬼道
```

> [!IMPORTANT]
> 选中文字，观察记忆如何浮出纸面。

<details>
<summary>雨隐手记</summary>
<p><ruby>雨<rt>あめ</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[iris]: #iris

[^notes]: 排版参考 https://commonmark.org/help/
