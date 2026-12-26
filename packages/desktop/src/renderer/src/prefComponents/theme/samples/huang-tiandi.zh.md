---
篇章: 完美世界
地点: 界海
---

# 荒天帝

石村的灯火
----------------

界海的风停了。**石昊**把剑横在膝上，低头看见甲缝里卡着一粒细沙。他伸手去拂，眼前忽然亮起一盏油灯。灯下，老族长正拿着一根细针，替一个坐不住的孩子挑出掌心的木刺。

> 那时候，他以为世上最远的地方，就是柳树看不见的那一边。

### 鲲鹏入海

一尾大鲲从海底翻身，背上驮着半片星空。浪尖渐渐染成金色，化作鹏鸟的飞羽。有一片飘到他身前，他伸出手，让它轻轻落在掌心。

- [x] 补完北海一卷
- [ ] 画下这片金羽

#### 十洞天

![十洞天](./featured/huang-tiandi.svg "洞天合一")

>>>
每一轮洞天里都有一盏灯。凑近了看，灯下的人都在等他吃饭。
>>>

##### 海边手记

**第三夜：**剑尖落在潮线上，浪退了三尺。[^tide]

---

###### 归途

他把金羽夹在写着石村的那一页，合上书，朝灯火走去。

<!-- fold -->

北海航线

    石村 → 北海 → 界海 → 石村

~~远行~~ → ==归家==

<!-- /fold -->

- [潮汐表](#tides)
- [洞天图][gates]

<a name="tides"></a>

<!-- table-layout: col-widths="1:125" -->

| 时辰 | 潮高 |
| :--- | ---: |
| 黄昏 | 4 |
| 夜半 | 9 |

> [!NOTE]
> 潮高以尺计。

$$
\Delta h = 9 - 4 = 5
$$

```yaml title="tides.yml" {2-4} max-lines=4
crossing:
  dusk: 4
  midnight: 9
  dawn: 6
  noon: 2
  wind: west
```

> [!WARNING]
> 涨潮时收起渡口的绳索。

<!-- tabs -->

### | 行程

```mermaid
flowchart LR
  A[石村] --> B[北海] --> C[界海]
```

### | 潮高

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": { "values": [
    { "hour": "18", "h": 4 },
    { "hour": "00", "h": 9 },
    { "hour": "06", "h": 6 },
    { "hour": "12", "h": 2 }
  ] },
  "mark": { "type": "bar", "color": "#efc781" },
  "encoding": {
    "x": { "field": "hour", "type": "ordinal", "sort": null },
    "y": { "field": "h", "type": "quantitative" }
  }
}
```

### | 渡口

```flowchart
st=>start: 海岸
end=>end: 石村
st->end
```

### | 夜话

```sequence
Shi Hao->Chief: 灯还亮着吗？
Chief-->Shi Hao: 等你回来。
```

````markdown title="PlantUML"
```plantuml
@startuml
ShiHao -> Chief: Home
Chief --> ShiHao: Welcome
@enduml
```
````

<!-- /tabs -->

<a name="gates"></a>

<!-- fold open -->

**十洞天手稿**

<!-- drawing-layout: width="280" -->

![十洞天手稿](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJnYXRlLTAiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjIwMiwieSI6NjYsIndpZHRoIjoyMCwiaGVpZ2h0IjoyMCwic3Ryb2tlQ29sb3IiOiIjZWZjNzgxIiwiYmFja2dyb3VuZENvbG9yIjoiIzQzNGY3NSIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MjM1LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjM5MSwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiZnJhbWVJZCI6bnVsbCwiYm91bmRFbGVtZW50cyI6bnVsbCwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6ImdhdGUtMSIsInR5cGUiOiJlbGxpcHNlIiwieCI6MTg0LCJ5Ijo5OCwid2lkdGgiOjIwLCJoZWlnaHQiOjIwLCJzdHJva2VDb2xvciI6IiNlZmM3ODEiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjNzRjY2ZmIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoyMzYsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6MzkyLCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiZ2F0ZS0yIiwidHlwZSI6ImVsbGlwc2UiLCJ4IjoxMzcsInkiOjExNywid2lkdGgiOjIwLCJoZWlnaHQiOjIwLCJzdHJva2VDb2xvciI6IiNlZmM3ODEiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjNDM0Zjc1IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoyMzcsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6MzkzLCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiZ2F0ZS0zIiwidHlwZSI6ImVsbGlwc2UiLCJ4Ijo3OSwieSI6MTE3LCJ3aWR0aCI6MjAsImhlaWdodCI6MjAsInN0cm9rZUNvbG9yIjoiI2VmYzc4MSIsImJhY2tncm91bmRDb2xvciI6IiM3NGNjZmYiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjIzOCwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjozOTQsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImZyYW1lSWQiOm51bGwsImJvdW5kRWxlbWVudHMiOm51bGwsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJnYXRlLTQiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjMyLCJ5Ijo5OCwid2lkdGgiOjIwLCJoZWlnaHQiOjIwLCJzdHJva2VDb2xvciI6IiNlZmM3ODEiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjNDM0Zjc1IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoyMzksInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6Mzk1LCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiZ2F0ZS01IiwidHlwZSI6ImVsbGlwc2UiLCJ4IjoxNCwieSI6NjYsIndpZHRoIjoyMCwiaGVpZ2h0IjoyMCwic3Ryb2tlQ29sb3IiOiIjZWZjNzgxIiwiYmFja2dyb3VuZENvbG9yIjoiIzc0Y2NmZiIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MjQwLCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjM5NiwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiZnJhbWVJZCI6bnVsbCwiYm91bmRFbGVtZW50cyI6bnVsbCwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6ImdhdGUtNiIsInR5cGUiOiJlbGxpcHNlIiwieCI6MzIsInkiOjM0LCJ3aWR0aCI6MjAsImhlaWdodCI6MjAsInN0cm9rZUNvbG9yIjoiI2VmYzc4MSIsImJhY2tncm91bmRDb2xvciI6IiM0MzRmNzUiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjI0MSwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjozOTcsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImZyYW1lSWQiOm51bGwsImJvdW5kRWxlbWVudHMiOm51bGwsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJnYXRlLTciLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjc5LCJ5IjoxNSwid2lkdGgiOjIwLCJoZWlnaHQiOjIwLCJzdHJva2VDb2xvciI6IiNlZmM3ODEiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjNzRjY2ZmIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoyNDIsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6Mzk4LCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiZ2F0ZS04IiwidHlwZSI6ImVsbGlwc2UiLCJ4IjoxMzcsInkiOjE1LCJ3aWR0aCI6MjAsImhlaWdodCI6MjAsInN0cm9rZUNvbG9yIjoiI2VmYzc4MSIsImJhY2tncm91bmRDb2xvciI6IiM0MzRmNzUiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjI0MywidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjozOTksImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImZyYW1lSWQiOm51bGwsImJvdW5kRWxlbWVudHMiOm51bGwsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJnYXRlLTkiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjE4NCwieSI6MzQsIndpZHRoIjoyMCwiaGVpZ2h0IjoyMCwic3Ryb2tlQ29sb3IiOiIjZWZjNzgxIiwiYmFja2dyb3VuZENvbG9yIjoiIzc0Y2NmZiIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MjQ0LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjQwMCwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiZnJhbWVJZCI6bnVsbCwiYm91bmRFbGVtZW50cyI6bnVsbCwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZX1dLCJhcHBTdGF0ZSI6eyJuYW1lIjoiaHVhbmctdGlhbmRpIiwidmlld0JhY2tncm91bmRDb2xvciI6IiMwZDE1MWYifSwiZmlsZXMiOnt9fQ==)

1. 沿椭圆标出十个位置。
2. 从最上方开始逐一描金。

> [!TIP]
> 在正文上画圈，唤出鲲鹏。

<!-- /fold -->

> [!CAUTION]
> 风暴将至，勿再出海。

[-孤舟-] {+归帆+}

<u>灯火来自哪里？</u> <u data-blank="石村">＿＿＿＿</u>

```input
石村
```

> [!IMPORTANT]
> 给晚归的人留一盏灯。

<details>
<summary>手记</summary>
<p><ruby>荒<rt>huāng</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[gates]: #gates

[^tide]: 排版参考 https://commonmark.org/help/
