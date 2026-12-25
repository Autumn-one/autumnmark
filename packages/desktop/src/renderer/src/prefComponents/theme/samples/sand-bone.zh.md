---
人物: 我爱罗、君麻吕
地点: 草原
---

# 砂海骨林

砂瀑大葬
----------------

我爱罗俯下身，把双掌按进砂里。最先陷下去的是一小圈地面。紧接着，整片草原往下一沉，远处的树梢也跟着矮了一截。

砂浪一重压过一重，直到君麻吕的白发消失在浪尖。**砂瀑大葬**落下，连风声也断了。

> 砂面上，忽然多了一点白。<br>那一点白在长高。

---

## 守鹤之盾

君麻吕甩出脊骨，长鞭缠住了我爱罗。另一只手臂上，骨片一层咬住一层，绞成一柄螺旋长矛。**铁线花之舞·花**，只取一点。

两人之间升起一尊圆腹砂像。骨矛抵住==守鹤之盾==，砂壳上裂开几道细纹。下一瞬，飞出去的碎片却是白的。

---

## 早蕨之舞

地底传来一声脆响。第一根骨刺从脚边钻出，第二根、第三根紧随其后。我爱罗踏砂升空，脚下已是一片苍白的森林。

这就是辉夜一族的血继限界——**尸骨脉**。在早蕨之舞的骨林里，每一根骨刺，都可能成为君麻吕下一次现身的地方。

---

> 风又吹过来了。砂粒擦过骨尖，细细地响。

### 分镜手记

**镜头：**先看砂面，再把视线抬到地平线。[^timing]

- 砂浪压低树梢。
- 骨矛撞上砂盾。
- 骨林穿透砂海。

<!-- table-layout: col-widths="1:122" -->

| 镜头 | 起始帧 |
| :--- | ---: |
| 砂浪 | 0 |
| 砂盾 | 24 |
| 骨矛 | 36 |
| 骨林 | 72 |

> [!NOTE]
> 以下帧数只用于这份分镜练习。

#### 骨矛触盾

>>>
最先裂开的是哪一边？

把画面停在白色碎片飞起的瞬间。
>>>

> [!TIP]
> 每秒二十四帧，砂盾出现半秒后，骨矛抵达。

$$
(36 - 24) / 24 = 0.5
$$

<!-- fold -->

**镜头顺序**

    砂浪 → 砂盾 → 骨矛 → 骨林

<!-- /fold -->

```yaml title="动作表" {3-5} max-lines=5
fps: 24
shots:
  wave: 0
  shield: 24
  lance: 36
  forest: 72
  sunset: 96
```

> [!WARNING]
> 让碎片错开视线，别遮住眼睛。

<!-- tabs -->

### | 交锋

```mermaid
flowchart LR
  A[砂浪] --> B[砂盾] --> C[骨矛] --> D[骨林]
```

### | 节奏

```vega-lite
{
  "width": 245,
  "height": 140,
  "data": {
    "values": [
      {
        "shot": "砂浪",
        "frame": 0
      },
      {
        "shot": "砂盾",
        "frame": 24
      },
      {
        "shot": "骨矛",
        "frame": 36
      },
      {
        "shot": "骨林",
        "frame": 72
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#b44523"
  },
  "encoding": {
    "x": {
      "field": "shot",
      "type": "ordinal",
      "sort": null,
      "title": null
    },
    "y": {
      "field": "frame",
      "type": "quantitative",
      "title": "帧"
    }
  }
}
```

### | 防御

```flowchart
st=>start: 砂浪
defense=>operation: 砂盾
strike=>operation: 骨矛
forest=>end: 骨林
st->defense->strike->forest
```

### | 回声

```sequence
Gaara->Sand: 升起砂盾
Bone->Sand: 刺向盾心
Sand-->Gaara: 盾面开裂
```

````markdown title="PlantUML"
```plantuml
@startuml
Gaara->Sand: 升起砂盾
Bone->Sand: 刺向盾心
Sand-->Gaara: 盾面开裂
@enduml
```
````

<!-- /tabs -->

##### 砂海速写

- [x] 定下地平线
- [x] 画出砂丘的弧线
- [ ] 给骨刺补上背光的阴影

批注　~~纯白~~　[-灰色-] {+象牙白+}

<!-- fold open -->

**草图**

<!-- drawing-layout: width="280" -->

![砂丘与骨刺](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJhcHBTdGF0ZSI6eyJuYW1lIjoic2FuZC1ib25lIiwidmlld0JhY2tncm91bmRDb2xvciI6IiNmYmY4ZWYifSwiZmlsZXMiOnt9LCJlbGVtZW50cyI6W3siaWQiOiJkdW5lMCIsInR5cGUiOiJsaW5lIiwieCI6NiwieSI6MjIsIndpZHRoIjoyNjYsImhlaWdodCI6ODYsImFuZ2xlIjowLCJwb2ludHMiOltbMCw4OF0sWzYwLDU2XSxbMTMyLDg0XSxbMjIzLDYxXSxbMjY2LDg2XV0sInN0cm9rZUNvbG9yIjoiI2I5NWIyMCIsImJhY2tncm91bmRDb2xvciI6InRyYW5zcGFyZW50IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Mywic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJncm91cElkcyI6W10sImZyYW1lSWQiOm51bGwsInJvdW5kbmVzcyI6bnVsbCwic2VlZCI6NDIsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NDMsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2UsInN0YXJ0QmluZGluZyI6bnVsbCwiZW5kQmluZGluZyI6bnVsbCwic3RhcnRBcnJvd2hlYWQiOm51bGwsImVuZEFycm93aGVhZCI6bnVsbCwibGFzdENvbW1pdHRlZFBvaW50IjpudWxsfSx7ImlkIjoiZHVuZTEiLCJ0eXBlIjoibGluZSIsIngiOjc2LCJ5IjoxOCwid2lkdGgiOjE3LCJoZWlnaHQiOjg2LCJhbmdsZSI6MCwicG9pbnRzIjpbWzAsNzVdLFs5LDVdLFsxNyw3MV1dLCJzdHJva2VDb2xvciI6IiMyNTYyNWIiLCJiYWNrZ3JvdW5kQ29sb3IiOiJ0cmFuc3BhcmVudCIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjMsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJyb3VuZG5lc3MiOm51bGwsInNlZWQiOjQzLCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjQ0LCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJ1cGRhdGVkIjoxLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlLCJzdGFydEJpbmRpbmciOm51bGwsImVuZEJpbmRpbmciOm51bGwsInN0YXJ0QXJyb3doZWFkIjpudWxsLCJlbmRBcnJvd2hlYWQiOm51bGwsImxhc3RDb21taXR0ZWRQb2ludCI6bnVsbH0seyJpZCI6ImR1bmUyIiwidHlwZSI6ImxpbmUiLCJ4IjoxMzAsInkiOjE4LCJ3aWR0aCI6MjIsImhlaWdodCI6ODYsImFuZ2xlIjowLCJwb2ludHMiOltbMCw4N10sWzIyLDFdLFsyMSw3NV1dLCJzdHJva2VDb2xvciI6IiMyNTYyNWIiLCJiYWNrZ3JvdW5kQ29sb3IiOiJ0cmFuc3BhcmVudCIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjMsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJyb3VuZG5lc3MiOm51bGwsInNlZWQiOjQ0LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjQ1LCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJ1cGRhdGVkIjoxLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlLCJzdGFydEJpbmRpbmciOm51bGwsImVuZEJpbmRpbmciOm51bGwsInN0YXJ0QXJyb3doZWFkIjpudWxsLCJlbmRBcnJvd2hlYWQiOm51bGwsImxhc3RDb21taXR0ZWRQb2ludCI6bnVsbH0seyJpZCI6ImR1bmUzIiwidHlwZSI6ImxpbmUiLCJ4IjoxOTIsInkiOjE4LCJ3aWR0aCI6MTgsImhlaWdodCI6ODYsImFuZ2xlIjowLCJwb2ludHMiOltbMCw2Nl0sWzEzLDEwXSxbMTgsNjNdXSwic3Ryb2tlQ29sb3IiOiIjMjU2MjViIiwiYmFja2dyb3VuZENvbG9yIjoidHJhbnNwYXJlbnQiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjozLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsImdyb3VwSWRzIjpbXSwiZnJhbWVJZCI6bnVsbCwicm91bmRuZXNzIjpudWxsLCJzZWVkIjo0NSwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo0NiwiaXNEZWxldGVkIjpmYWxzZSwiYm91bmRFbGVtZW50cyI6bnVsbCwidXBkYXRlZCI6MSwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZSwic3RhcnRCaW5kaW5nIjpudWxsLCJlbmRCaW5kaW5nIjpudWxsLCJzdGFydEFycm93aGVhZCI6bnVsbCwiZW5kQXJyb3doZWFkIjpudWxsLCJsYXN0Q29tbWl0dGVkUG9pbnQiOm51bGx9XX0=)

1. 从近处开始画。
2. 让远处的骨刺逐渐变细。

> [!CAUTION]
> 留出一段空白，让光透过来。

<!-- /fold -->

<u>飞出去的碎片是什么颜色？</u> <u data-blank="白色">＿＿＿＿</u>

```input
白色
```

> [!IMPORTANT]
> 保留守鹤之盾上细小的裂痕。

###### 落日砂海

![落日下的骨林](./featured/sand-bone.svg "余晖")

<details>
<summary>卷末</summary>
<p><ruby>我爱罗<rt>Gaara</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[^timing]: 排版参考 https://commonmark.org/help/
