---
篇章: 忍界档案
地点: 南贺川
---

# 宇智波斑

终结之谷
----------------

少年时，斑和柱间常在南贺川边打水漂。多年后，他们在**终结之谷**再次相对。须佐能乎的刀锋掠过山顶，九尾的咆哮震动了整片森林。

> 他们曾把梦想刻在石头上。后来，人们把他们刻在了石头上。

### 月之眼计划

斑从南贺神社的石碑上读到一种可能。让所有人都在同一轮月亮下，走进各自的梦境。

![血月下的山谷](./featured/madara.svg "宇智波斑")

- [x] 读懂石碑
- [x] 唤醒轮回眼
- [ ] 在月面映出瞳纹

#### 双星坠地

>>>
第一颗陨石停在联军头顶。人们刚刚松了一口气，第二道阴影便从云间落下。
>>>

##### 轮墓边狱

**战场手记：**四道影子从看不见的世界包围了战场。[^shadow]

---

###### 南贺川的约定

水面安静下来。一块小石头落在对岸。

<!-- fold -->

**两人留下的暗号**

    沿河向上 → 绕过树林 → 回家

~~赴约~~ → ==快逃==

<!-- /fold -->

- [瞳术](#eyes)
- [瞳纹示意][iris]

<a name="eyes"></a>

<!-- table-layout: col-widths="1:125" -->

| 招式 | 形态 | 数量 |
| :--- | :--- | ---: |
| 天碍震星 | 陨石 | 2 |
| 轮墓 | 影子 | 4 |

> [!NOTE]
> 两颗陨石先后落下。

两道冲击之间的时间记作 `delay` $\Delta t$

$$
\Delta t = t_2 - t_1
$$

```yaml title="宇智波斑" {2-4} max-lines=4
battle:
  location: valley
  moon: red
  shadows: 4
  meteors: 2
  sky: clear
```

> [!WARNING]
> 不要直视月亮。

<!-- tabs -->

### | 足迹

```mermaid
flowchart LR
  A[南贺川] --> B[木叶村] --> C[终结之谷]
```

### | 瞳纹

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      { "eye": "I", "count": 1 },
      { "eye": "II", "count": 2 },
      { "eye": "III", "count": 3 },
      { "eye": "IV", "count": 9 }
    ]
  },
  "mark": { "type": "bar", "color": "#ee5445" },
  "encoding": {
    "x": { "field": "eye", "type": "ordinal", "title": null },
    "y": { "field": "count", "type": "quantitative", "title": "勾玉" }
  }
}
```

### | 月光

```flowchart
st=>start: 月升
gate=>condition: 躲过月光？
yes=>operation: 清醒
no=>operation: 入梦
st->gate
gate(yes)->yes
gate(no)->no
```

### | 交手

```sequence
Madara->Hashirama: 火遁
Hashirama-->Madara: 木遁
```

````markdown title="PlantUML"
```plantuml
@startuml
Madara -> Hashirama: Fire
Hashirama --> Madara: Wood
@enduml
```
````

<!-- /tabs -->

<a name="iris"></a>

<!-- fold open -->

**三勾玉的位置**

<!-- drawing-layout: width="220" -->

![写轮眼](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJpcmlzLTAiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjEwLCJ5IjoxMCwid2lkdGgiOjE5NiwiaGVpZ2h0IjoxOTYsInN0cm9rZUNvbG9yIjoiIzE5MDkxMCIsImJhY2tncm91bmRDb2xvciI6IiNlYjI5MWEiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjozLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsInNlZWQiOjQyLCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjM2NSwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6ImlyaXMtMSIsInR5cGUiOiJlbGxpcHNlIiwieCI6NDgsInkiOjQ4LCJ3aWR0aCI6MTIwLCJoZWlnaHQiOjEyMCwic3Ryb2tlQ29sb3IiOiIjMTkwOTEwIiwiYmFja2dyb3VuZENvbG9yIjoidHJhbnNwYXJlbnQiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjozLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsInNlZWQiOjQzLCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjM2NiwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6ImlyaXMtMiIsInR5cGUiOiJlbGxpcHNlIiwieCI6OTIsInkiOjkyLCJ3aWR0aCI6MzIsImhlaWdodCI6MzIsInN0cm9rZUNvbG9yIjoiIzE5MDkxMCIsImJhY2tncm91bmRDb2xvciI6IiMxOTA5MTAiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjozLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsInNlZWQiOjQ0LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjM2NywiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6ImlyaXMtMyIsInR5cGUiOiJlbGxpcHNlIiwieCI6OTgsInkiOjM4LCJ3aWR0aCI6MjAsImhlaWdodCI6MjAsInN0cm9rZUNvbG9yIjoiIzE5MDkxMCIsImJhY2tncm91bmRDb2xvciI6IiMxOTA5MTAiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjozLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsInNlZWQiOjQ1LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjM2OCwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6ImlyaXMtNCIsInR5cGUiOiJlbGxpcHNlIiwieCI6MTUwLCJ5IjoxMjgsIndpZHRoIjoyMCwiaGVpZ2h0IjoyMCwic3Ryb2tlQ29sb3IiOiIjMTkwOTEwIiwiYmFja2dyb3VuZENvbG9yIjoiIzE5MDkxMCIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjMsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjAsIm9wYWNpdHkiOjEwMCwic2VlZCI6NDYsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6MzY5LCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiaXJpcy01IiwidHlwZSI6ImVsbGlwc2UiLCJ4Ijo0NiwieSI6MTI4LCJ3aWR0aCI6MjAsImhlaWdodCI6MjAsInN0cm9rZUNvbG9yIjoiIzE5MDkxMCIsImJhY2tncm91bmRDb2xvciI6IiMxOTA5MTAiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjozLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsInNlZWQiOjQ3LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjM3MCwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX1dLCJhcHBTdGF0ZSI6eyJuYW1lIjoibWFkYXJhIiwidmlld0JhY2tncm91bmRDb2xvciI6IiMyNjFiMWUifSwiZmlsZXMiOnt9fQ==)

1. 以瞳孔为圆心画一个圆。
2. 沿圆周每隔 120 度点一个勾玉。

> [!TIP]
> 在正文空白处移动鼠标画圈，唤出无限月读。

<!-- /fold -->

> [!CAUTION]
> 脚下的岩石正在崩裂。

[-现实-] {+梦境+}

<u>斑的家族纹章是什么？</u> <u data-blank="团扇">＿＿＿＿</u>

```input
团扇
```

> [!IMPORTANT]
> 记住石头背面的警告。

<details>
<summary>手记</summary>
<p><ruby>斑<rt>Madara</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[iris]: #iris

[^shadow]: 排版参考 https://commonmark.org/help/
