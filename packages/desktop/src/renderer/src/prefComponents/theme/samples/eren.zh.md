---
地点: 帕拉迪岛
物件: 黄铜钥匙
---

# 向前

地下室的钥匙
----------------

父亲留下的那把**钥匙**，我一直挂在胸口。小时候跑得太快，它就会隔着衬衣敲我的肋骨。那时我以为，等我长大了，能推开那扇门了，就会知道墙外有什么。

> 我走了这么远，才发现自己还站在那扇门前。

### 墙外的世界

阿尔敏的书里画着一片[没有尽头的海](#山丘上的树)。我把纸页摊在桌上，沿着书脊，把没走完的路接着画下去。

==海水涌上来，凉得让人想往后退一步。==

- 带上旧地图
- 沿河出城
- 在山顶看海[^eren]

<!-- table-layout: col-widths="1:102" -->

| 路标 | 分钟 |
| :--- | ---: |
| 家门 | 0 |
| 城门 | 12 |
| 山丘 | 28 |
| 海岸 | 45 |

> [!NOTE]
> 表上记的是从家门出发后的累计时间。

#### 海的那一边

>>>
阿尔敏捡到了一枚白色贝壳。

他让我听，我只听到了自己的呼吸。
>>>

**手记：**从山丘走到海边，一共用了十七分钟。

> [!TIP]
> 用最后两个时间相减，就能算出下山花了多久。

$$
45 - 28 = 17
$$

<!-- fold -->

**海岸手记**

    家门 ── 城门 ── 山丘 ── 海岸

<!-- /fold -->

```yaml title="海岸手记" {3-5} max-lines=5
unit: 分钟
from: 家门
route:
  家门: 0
  城门: 12
  山丘: 28
  海岸: 45
```

> [!WARNING]
> 潮水涨起来以前，要把地图收好。

<!-- tabs -->

### | 路线

```mermaid
flowchart LR
  A[家门] --> B[城门] --> C[山丘] --> D[海岸]
```

### | 分钟

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "place": "家门",
        "minutes": 0
      },
      {
        "place": "城门",
        "minutes": 12
      },
      {
        "place": "山丘",
        "minutes": 28
      },
      {
        "place": "海岸",
        "minutes": 45
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#dca775"
  },
  "encoding": {
    "x": {
      "field": "place",
      "type": "ordinal",
      "sort": null,
      "title": null
    },
    "y": {
      "field": "minutes",
      "type": "quantitative",
      "title": "分钟"
    }
  }
}
```

### | 归路

```flowchart
st=>start: 海岸
next=>condition: 涨潮？
pause=>operation: 山丘
end=>end: 家门
st->next
next(yes)->pause->end
next(no)->end
```

### | 约定

```sequence
A->B: 在哪里等？
B-->A: 山丘
```

````markdown title="PlantUML"
```plantuml
@startuml
A->B: 在哪里等？
B-->A: 山丘
@enduml
```
````

<!-- /tabs -->

##### 归程前

- [x] 把地下室带回来的三本书收好
- [ ] 在地图上标出通往海岸的方向

口袋里　~~沙子~~　[-石头-] {+贝壳+}

<!-- fold open -->

**城墙速写**

<!-- drawing-layout: width="280" -->

![海岸手记](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJhcHBTdGF0ZSI6eyJuYW1lIjoiZXJlbiIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjMTExOTFjIn0sImZpbGVzIjp7fSwiZWxlbWVudHMiOlt7InR5cGUiOiJlbGxpcHNlIiwieCI6MTk4LCJ5IjoxNiwid2lkdGgiOjU4LCJoZWlnaHQiOjU4LCJzdHJva2VDb2xvciI6IiNmZmNhNzEiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjZmZjYTcxIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJhbmdsZSI6MCwiaWQiOiJlcmVuLTAiLCJzZWVkIjozMywidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjoyMjQsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6W10sImlzRGVsZXRlZCI6ZmFsc2UsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2UsInVwZGF0ZWQiOjF9LHsidHlwZSI6InJlY3RhbmdsZSIsIngiOjMwLCJ5Ijo1OSwid2lkdGgiOjI0MiwiaGVpZ2h0IjoyOSwic3Ryb2tlQ29sb3IiOiIjNjQ3ZjgwIiwiYmFja2dyb3VuZENvbG9yIjoidHJhbnNwYXJlbnQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsImZpbGxTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsImFuZ2xlIjowLCJpZCI6ImVyZW4tMSIsInNlZWQiOjM0LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjIyNSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpbXSwiaXNEZWxldGVkIjpmYWxzZSwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZSwidXBkYXRlZCI6MX0seyJ0eXBlIjoicmVjdGFuZ2xlIiwieCI6MTQwLCJ5Ijo1Miwid2lkdGgiOjI0LCJoZWlnaHQiOjM2LCJzdHJva2VDb2xvciI6IiM5MWFkYjAiLCJiYWNrZ3JvdW5kQ29sb3IiOiJ0cmFuc3BhcmVudCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwiZmlsbFN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwiYW5nbGUiOjAsImlkIjoiZXJlbi0yIiwic2VlZCI6MzUsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6MjI2LCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOltdLCJpc0RlbGV0ZWQiOmZhbHNlLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlLCJ1cGRhdGVkIjoxfSx7InR5cGUiOiJlbGxpcHNlIiwieCI6NDUsInkiOjEwMSwid2lkdGgiOjE2LCJoZWlnaHQiOjE2LCJzdHJva2VDb2xvciI6IiNlOWJjODQiLCJiYWNrZ3JvdW5kQ29sb3IiOiJ0cmFuc3BhcmVudCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwiZmlsbFN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwiYW5nbGUiOjAsImlkIjoiZXJlbi0zIiwic2VlZCI6MzYsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6MjI3LCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOltdLCJpc0RlbGV0ZWQiOmZhbHNlLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlLCJ1cGRhdGVkIjoxfSx7InR5cGUiOiJyZWN0YW5nbGUiLCJ4Ijo2MCwieSI6MTA4LCJ3aWR0aCI6NTMsImhlaWdodCI6Mywic3Ryb2tlQ29sb3IiOiIjZTliYzg0IiwiYmFja2dyb3VuZENvbG9yIjoidHJhbnNwYXJlbnQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsImZpbGxTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsImFuZ2xlIjowLCJpZCI6ImVyZW4tNCIsInNlZWQiOjM3LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjIyOCwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpbXSwiaXNEZWxldGVkIjpmYWxzZSwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZSwidXBkYXRlZCI6MX0seyJ0eXBlIjoicmVjdGFuZ2xlIiwieCI6MTAzLCJ5IjoxMTAsIndpZHRoIjo2LCJoZWlnaHQiOjgsInN0cm9rZUNvbG9yIjoiI2U5YmM4NCIsImJhY2tncm91bmRDb2xvciI6InRyYW5zcGFyZW50Iiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJhbmdsZSI6MCwiaWQiOiJlcmVuLTUiLCJzZWVkIjozOCwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjoyMjksImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6W10sImlzRGVsZXRlZCI6ZmFsc2UsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2UsInVwZGF0ZWQiOjF9XX0=)

1. 先画出城门。
2. 在右边补上落日。

> [!CAUTION]
> 别让海水打湿纸页。

<!-- /fold -->

<u>在哪里等？</u> <u data-blank="山丘">＿＿＿＿</u>

```input
山丘
```

> [!IMPORTANT]
> 天黑前回到约好的地方。

---

###### 山丘上的树

草叶扫过脸颊。闭着眼，我就能分辨风的方向。

![飞过城墙的鸟](./featured/eren.svg "向前")

一只鸟飞得很低，影子从我的手背上掠过去。

<details>
<summary>海岸手记</summary>
<p><ruby>向前<rt>Forward</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[^eren]: 更多排版示例见 https://commonmark.org/help/
