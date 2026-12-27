---
人物: 宇智波止水
地点: 南贺川
---

# 瞬身止水

南贺川的风
----------

我把一片叶子放进水里，和鼬约好，**在它漂过第三块石头之前**，谁都不许动。

水面才晃了一下，他的苦无已经抵住了我的后背。

> “比上次快了半步。”我在对岸朝他招手。

### 河畔修行

- [x] 在水面留下三道残影
- [ ] 赶在落叶之前抵达对岸

#### 第一块石头

鼬收起苦无，蹲在岸边。他说，昨夜的雨把石头往下游推了半尺。

##### 第二块石头

我悄悄把石头往回挪了挪。==他笑了。==

###### 第三块石头

我们沿着河岸找了很久。天黑时，他从忍具袋里掏出一块湿漉漉的石头。

![叶落南贺川](./featured/shisui.svg "水纹")

---

**修行笔记：**先看倒影，再听水声。[^river]

- 叶片顺着水流向下。
- 刀锋迎着风向上。

<!-- table-layout: col-widths="1:148" -->

| 路标 | 距离 |
| :--- | ---: |
| 岸边 | 0 |
| 第一块 | 2 |
| 第二块 | 5 |
| 第三块 | 9 |

> [!NOTE]
> 从第一块石头起算，到第三块只有七步。

>>>
“明天还在这儿见？”

“这次换你来藏。”
>>>

$$
d = 9 - 2 = 7
$$

> [!TIP]
> 盯着叶子的影子，能看见水下的石头。

<!-- fold -->

**路线草稿**

    河岸 ── 青石 ─── 水湾 ──── 对岸

<!-- /fold -->

```yaml title="步数" {2-5} max-lines=4
南贺川:
  河岸: 0
  青石: 2
  水湾: 5
  对岸: 9
```

> [!WARNING]
> 下过雨之后，旧路标未必还在原处。

<!-- tabs -->

### | 路线

```mermaid
flowchart LR
  A[河岸] --> B[青石] --> C[水湾] --> D[对岸]
```

### | 步数

```vega-lite
{
  "width": 235,
  "height": 120,
  "data": { "values": [
    { "place": "河岸", "steps": 0 },
    { "place": "青石", "steps": 2 },
    { "place": "水湾", "steps": 5 },
    { "place": "对岸", "steps": 9 }
  ] },
  "mark": { "type": "bar", "color": "#71cdb0" },
  "encoding": {
    "x": { "field": "place", "type": "ordinal", "sort": null, "title": null },
    "y": { "field": "steps", "type": "quantitative", "title": null }
  }
}
```

### | 起步

```flowchart
st=>start: 等待
still=>condition: 水面平静吗
step=>operation: 抬脚
end=>end: 过河
st->still
still(yes)->step->end
still(no)->st
```

### | 对话

```sequence
鼬->止水: 第三块呢
止水-->鼬: 看看你的口袋
```

````markdown title="PlantUML"
```plantuml
@startuml
鼬->止水: 第三块呢
止水-->鼬: 看看你的口袋
@enduml
```
````

<!-- /tabs -->

修订　~~冲刺~~　[-追赶-] {+等候+}

<!-- fold open -->

**水纹**

<!-- drawing-layout: width="280" -->

![三圈涟漪](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJ3YXZlLTEiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjEwMSwieSI6MzMsIndpZHRoIjo4NiwiaGVpZ2h0IjoyNiwiYW5nbGUiOjAsInN0cm9rZUNvbG9yIjoiIzhiZTJjNiIsImJhY2tncm91bmRDb2xvciI6InRyYW5zcGFyZW50IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJncm91cElkcyI6W10sImZyYW1lSWQiOm51bGwsInJvdW5kbmVzcyI6bnVsbCwic2VlZCI6MTAyMCwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjoyMjEsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJ3YXZlLTIiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjU4LCJ5IjoyMCwid2lkdGgiOjE3MiwiaGVpZ2h0Ijo1MiwiYW5nbGUiOjAsInN0cm9rZUNvbG9yIjoiIzU0OWY5MSIsImJhY2tncm91bmRDb2xvciI6InRyYW5zcGFyZW50IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJncm91cElkcyI6W10sImZyYW1lSWQiOm51bGwsInJvdW5kbmVzcyI6bnVsbCwic2VlZCI6MTAyMSwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjoyMjIsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJ3YXZlLTMiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjE1LCJ5Ijo3LCJ3aWR0aCI6MjU4LCJoZWlnaHQiOjc4LCJhbmdsZSI6MCwic3Ryb2tlQ29sb3IiOiIjNDI4MTdlIiwiYmFja2dyb3VuZENvbG9yIjoidHJhbnNwYXJlbnQiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsImdyb3VwSWRzIjpbXSwiZnJhbWVJZCI6bnVsbCwicm91bmRuZXNzIjpudWxsLCJzZWVkIjoxMDIyLCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjIyMywiaXNEZWxldGVkIjpmYWxzZSwiYm91bmRFbGVtZW50cyI6bnVsbCwidXBkYXRlZCI6MSwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZX1dLCJhcHBTdGF0ZSI6eyJuYW1lIjoic2hpc3VpIiwidmlld0JhY2tncm91bmRDb2xvciI6IiMwNzE0MTcifSwiZmlsZXMiOnt9fQ==)

1. 从脚尖落下的位置起笔。
2. 最远的一道水纹画得淡一些。

> [!CAUTION]
> 留出两道水纹之间的空白。

<!-- /fold -->

<u>谁藏起了石头？</u> <u data-blank="鼬">＿＿＿</u>

```input
鼬
```

> [!IMPORTANT]
> 明天要记得多带一份饭团。

<details>
<summary>题记</summary>
<p><ruby>宇智波止水<rt>うちはシスイ</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[^river]: 本页为主题原创短篇。作品资料见 https://naruto-official.com/
