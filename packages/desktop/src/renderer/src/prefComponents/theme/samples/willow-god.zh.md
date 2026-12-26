---
篇章: 完美世界 · 祖祭灵
地点: 石村
---

# 柳神

石村夜雨
----------------

那一夜，雷声沿着群山滚了很远。天亮的时候，石村的孩子们跑到村口，发现那截焦黑的树桩上，竟垂下来**一根新绿的柳枝**。枝头托着一滴雨，雨里倒映着整个村庄。

> 很多年后，他走过无数星河，依然记得那滴雨里，家家户户都亮着灯。

### 一叶三千界

小石昊把脸凑近了些。那片柳叶上，**金色的叶脉**蜿蜒成了河，河岸边的群山只有米粒大小。他屏住呼吸，等着一艘小船从叶尖驶过来。

![柳枝垂露](./featured/willow-god.svg "石村清晨")

- [x] 记下柳枝上的第一滴雨
- [ ] 画一张石村的旧地图

#### 故人归处

>>>
老族长把木凳搬到了树下。一张给自己，另一张空着。风穿过柳梢的时候，凳子上多了几片嫩叶。
>>>

##### 大荒纪事

**村口手记：**第一年只有一根枝条。到了第三年，孩子们已经能躲在树荫下乘凉。[^rain]

---

###### 卷末拾遗

他翻开那张旧地图，叶尖的小船恰好靠了岸。

<!-- fold -->

枝上岁月

    春雨 → 新芽 → 抽枝 → 成荫

~~春雨~~ → ==成荫==

<!-- /fold -->

- [村口](#gate)
- [柳叶图][tree]

<a name="gate"></a>

<!-- table-layout: col-widths="1:125" -->

| 地点 | 露珠 |
| :--- | ---: |
| 树梢 | 4 |
| 枝头 | 8 |

> [!NOTE]
> 日出前数一遍露珠。

$$
N = 4 + 8 = 12
$$

```yaml title="willow.yml" {2-4} max-lines=4
willow:
  place: gate
  season: spring
  drops: 12
  shoots: 8
  weather: rain
```

> [!WARNING]
> 雷雨未停，先别出村。

<!-- tabs -->

### | 四时

```mermaid
flowchart LR
  A[春雨] --> B[新芽] --> C[抽枝] --> D[成荫]
```

### | 生长

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      {
        "phase": "春雨",
        "count": 1
      },
      {
        "phase": "新芽",
        "count": 2
      },
      {
        "phase": "抽枝",
        "count": 4
      },
      {
        "phase": "成荫",
        "count": 8
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#90dfbe"
  },
  "encoding": {
    "x": {
      "field": "phase",
      "type": "ordinal",
      "sort": null,
      "title": null
    },
    "y": {
      "field": "count",
      "type": "quantitative",
      "title": "柳枝"
    }
  }
}
```

### | 归途

```flowchart
st=>start: 渡口
end=>end: 石村
st->end
```

### | 问答

```sequence
Shi Hao->Willow: 我回来了。
Willow-->Shi Hao: 风吹柳叶
```

````markdown title="PlantUML"
```plantuml
@startuml
ShiHao -> Willow: Home
Willow --> ShiHao: Welcome
@enduml
```
````

<!-- /tabs -->

<a name="dewdrops"></a>

<!-- fold open -->

**手绘露珠**

<!-- drawing-layout: width="280" -->

![十二颗露珠](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJkZXctMCIsInR5cGUiOiJlbGxpcHNlIiwieCI6MTgxLCJ5IjoxMDAsIndpZHRoIjoyMCwiaGVpZ2h0IjoyMCwic3Ryb2tlQ29sb3IiOiIjZTZjNzgyIiwiYmFja2dyb3VuZENvbG9yIjoiIzhlZDRhMCIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MTE3LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjc3MywiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6ImRldy0xIiwidHlwZSI6ImVsbGlwc2UiLCJ4IjoxNzAuMTQ4MDU3NzA2NTM5NTMsInkiOjE0MC41LCJ3aWR0aCI6MjAsImhlaWdodCI6MjAsInN0cm9rZUNvbG9yIjoiI2U2Yzc4MiIsImJhY2tncm91bmRDb2xvciI6IiMzNTdlNjgiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjExOCwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3NzQsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJkZXctMiIsInR5cGUiOiJlbGxpcHNlIiwieCI6MTQwLjUsInkiOjE3MC4xNDgwNTc3MDY1Mzk1Mywid2lkdGgiOjIwLCJoZWlnaHQiOjIwLCJzdHJva2VDb2xvciI6IiNlNmM3ODIiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjMzU3ZTY4IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMTksInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6Nzc1LCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiZGV3LTMiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjEwMCwieSI6MTgxLCJ3aWR0aCI6MjAsImhlaWdodCI6MjAsInN0cm9rZUNvbG9yIjoiI2U2Yzc4MiIsImJhY2tncm91bmRDb2xvciI6IiM4ZWQ0YTAiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjEyMCwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3NzYsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJkZXctNCIsInR5cGUiOiJlbGxpcHNlIiwieCI6NTkuNTAwMDAwMDAwMDAwMDIsInkiOjE3MC4xNDgwNTc3MDY1Mzk1Mywid2lkdGgiOjIwLCJoZWlnaHQiOjIwLCJzdHJva2VDb2xvciI6IiNlNmM3ODIiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjMzU3ZTY4IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMjEsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6Nzc3LCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiZGV3LTUiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjI5Ljg1MTk0MjI5MzQ2MDQ2OCwieSI6MTQwLjUsIndpZHRoIjoyMCwiaGVpZ2h0IjoyMCwic3Ryb2tlQ29sb3IiOiIjZTZjNzgyIiwiYmFja2dyb3VuZENvbG9yIjoiIzM1N2U2OCIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MTIyLCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjc3OCwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6ImRldy02IiwidHlwZSI6ImVsbGlwc2UiLCJ4IjoxOSwieSI6MTAwLjAwMDAwMDAwMDAwMDAxLCJ3aWR0aCI6MjAsImhlaWdodCI6MjAsInN0cm9rZUNvbG9yIjoiI2U2Yzc4MiIsImJhY2tncm91bmRDb2xvciI6IiM4ZWQ0YTAiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjEyMywidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3NzksImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJkZXctNyIsInR5cGUiOiJlbGxpcHNlIiwieCI6MjkuODUxOTQyMjkzNDYwNDUzLCJ5Ijo1OS41MDAwMDAwMDAwMDAwMiwid2lkdGgiOjIwLCJoZWlnaHQiOjIwLCJzdHJva2VDb2xvciI6IiNlNmM3ODIiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjMzU3ZTY4IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMjQsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NzgwLCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiZGV3LTgiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjU5LjQ5OTk5OTk5OTk5OTk2NCwieSI6MjkuODUxOTQyMjkzNDYwNDgyLCJ3aWR0aCI6MjAsImhlaWdodCI6MjAsInN0cm9rZUNvbG9yIjoiI2U2Yzc4MiIsImJhY2tncm91bmRDb2xvciI6IiMzNTdlNjgiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjEyNSwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3ODEsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJkZXctOSIsInR5cGUiOiJlbGxpcHNlIiwieCI6OTkuOTk5OTk5OTk5OTk5OTksInkiOjE5LCJ3aWR0aCI6MjAsImhlaWdodCI6MjAsInN0cm9rZUNvbG9yIjoiI2U2Yzc4MiIsImJhY2tncm91bmRDb2xvciI6IiM4ZWQ0YTAiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjEyNiwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3ODIsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJkZXctMTAiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjE0MC41LCJ5IjoyOS44NTE5NDIyOTM0NjA0NjgsIndpZHRoIjoyMCwiaGVpZ2h0IjoyMCwic3Ryb2tlQ29sb3IiOiIjZTZjNzgyIiwiYmFja2dyb3VuZENvbG9yIjoiIzM1N2U2OCIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MTI3LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjc4MywiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6ImRldy0xMSIsInR5cGUiOiJlbGxpcHNlIiwieCI6MTcwLjE0ODA1NzcwNjUzOTUsInkiOjU5LjQ5OTk5OTk5OTk5OTk2NCwid2lkdGgiOjIwLCJoZWlnaHQiOjIwLCJzdHJva2VDb2xvciI6IiNlNmM3ODIiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjMzU3ZTY4IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMjgsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6Nzg0LCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoibGVhZi0tMSIsInR5cGUiOiJlbGxpcHNlIiwieCI6ODgsInkiOjU1LCJ3aWR0aCI6MjQsImhlaWdodCI6MTEwLCJzdHJva2VDb2xvciI6IiNlNWMzN2UiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjNDg4ZDY5IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMTcsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NzczLCJhbmdsZSI6LTAuMzcsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6ImxlYWYtMSIsInR5cGUiOiJlbGxpcHNlIiwieCI6MTA4LCJ5Ijo1NSwid2lkdGgiOjI0LCJoZWlnaHQiOjExMCwic3Ryb2tlQ29sb3IiOiIjZTVjMzdlIiwiYmFja2dyb3VuZENvbG9yIjoiIzQ4OGQ2OSIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MTE3LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjc3MywiYW5nbGUiOjAuMzcsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX1dLCJhcHBTdGF0ZSI6eyJuYW1lIjoid2lsbG93LWdvZCIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjMGMxZTFiIn0sImZpbGVzIjp7fX0=)

1. 画两片柳叶。
2. 沿圆周点出十二滴露。

> [!TIP]
> 移动鼠标画圈，唤出神柳。

<!-- /fold -->

> [!CAUTION]
> 渡口的木板还很湿。

[-枯枝-] {+新芽+}

<u>谁守护着石村？</u> <u data-blank="柳神">＿＿＿＿</u>

```input
柳神
```

> [!IMPORTANT]
> 给归来的人留一盏灯。

<details>
<summary>手记</summary>
<p><ruby>柳<rt>liǔ</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[tree]: #dewdrops

[^rain]: 排版参考 https://commonmark.org/help/
