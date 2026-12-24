---
地点: 波之国
天气: 雾，转雪
---

# 雾中初雪

> 雪落在面具上，白伸出手，接住了第二片。

林间相逢
----------------

鸣人醒来时，鼻尖上方悬着一朵小白花。提着竹篮的少年正俯身看他，见他睁眼，便笑着把花别回了篮沿。

那天早晨，**白**没有戴面具。他把药草拢进篮子，问鸣人：“你也有==想要保护的人==吗？”

### 竹篮里的春天

一阵风吹来，花瓣落进鸣人的头发里。他伸手去拂，想起了伊鲁卡老师。等他抬起头，少年已经走远了，林间还留着一点草叶揉碎后的清香。

- 篮底的药草要带回去，敷在再不斩先生的伤口上。
- 篮沿那朵小白花，还没出树林，就被风送回了草丛。

---

#### 魔镜冰晶

桥面上的水珠一颗颗升起来，在半空结成了冰。鸣人抬头，四面八方的镜子里，都站着那个戴面具的人。

**桥边手记：**雾气每退开一点，桥上的孩子就把看见的东西记下一样。[^bridge]

- [x] 远处的桥墩
- [x] 由水结成的镜子
- [ ] 面具下的脸

##### 千本破空

银光贴着耳边飞过。佐助看清其中一根千本的去向时，身体已经先一步挡在了鸣人面前。

裂纹从面具边缘爬到眼角。白瓷落地的那一刻，鸣人认出了*林间采药的少年*。

###### 桥上同行

再不斩请卡卡西把他放在白的身旁。隔着那么长的一座桥，他终于能伸出手，碰一碰白的脸颊。

![波之国的暮雪与面具](./featured/haku.svg "初雪落在桥上")

多年以后，桥头的孩子讲起那个冬天，总说自己看见过两行并肩的脚印。一本旧画册里还夹着他当年数过的灯。

<!-- table-layout: col-widths="1:120" -->

| 地点 | 灯数 | 颜色 |
| :--- | ---: | :--- |
| 林间 | 2 | 淡黄 |
| 渡口 | 4 | 琥珀 |
| 桥心 | 3 | 雪白 |
| 彼岸 | 1 | 橘红 |

> [!NOTE]
> 那天雾很大，最后一盏灯只亮了一瞬。

>>>
你怎么知道那是灯？

雾散的时候，水面上还有它的影子。
>>>

$$
2 + 4 + 3 + 1 = 10
$$

> [!TIP]
> 顺着桥上的灯，一直数到对岸。

<!-- fold -->

**画册背面**

    林间 ── 渡口 ── 桥心 ── 彼岸

<!-- /fold -->

```yaml title="桥灯手记" {3-6} max-lines=5
时辰: 日暮
灯数:
  林间: 2
  渡口: 4
  桥心: 3
  彼岸: 1
天气: 初雪
```

> [!WARNING]
> 水面上的倒影会随潮汐变长，别把它们也数进去。

<!-- tabs -->

### | 归途

```mermaid
flowchart LR
  A[林间] --> B[渡口] --> C[桥心] --> D[彼岸]
```

### | 灯火

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "place": "林间",
        "lamps": 2
      },
      {
        "place": "渡口",
        "lamps": 4
      },
      {
        "place": "桥心",
        "lamps": 3
      },
      {
        "place": "彼岸",
        "lamps": 1
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#387e93",
    "cornerRadiusTopLeft": 3,
    "cornerRadiusTopRight": 3
  },
  "encoding": {
    "x": {
      "field": "place",
      "type": "ordinal",
      "title": null,
      "sort": null,
      "axis": {
        "labelAngle": 0
      }
    },
    "y": {
      "field": "lamps",
      "type": "quantitative",
      "title": "灯数"
    }
  }
}
```

### | 雾中

```flowchart
st=>start: 走到渡口
clear=>condition: 看得见桥灯吗？
wait=>operation: 等雾散开
end=>end: 过桥
st->clear
clear(yes)->end
clear(no)->wait->clear
```

### | 回声

```sequence
孩子->船夫: 桥有多长？
船夫-->孩子: 从第一盏灯走到最后一盏灯。
```

````markdown title="PlantUML"
```plantuml
@startuml
孩子->船夫: 桥有多长？
船夫-->孩子: 从第一盏灯走到最后一盏灯。
@enduml
```
````

<!-- /tabs -->

页边的改字　~~下雨~~　[-雨停了-] {+下雪了+}

<!-- fold open -->

**用铅笔画一座桥**

<!-- drawing-layout: width="280" -->

![桥墩和水波](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJhcHBTdGF0ZSI6eyJuYW1lIjoiaGFrdSIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjZjVmYmZmIn0sImZpbGVzIjp7fSwiZWxlbWVudHMiOlt7InR5cGUiOiJsaW5lIiwieCI6MCwieSI6MzksIndpZHRoIjoyODIsImhlaWdodCI6NiwicG9pbnRzIjpbWzAsMF0sWzEzOCwtNl0sWzI4MiwwXV0sInN0cm9rZUNvbG9yIjoiIzMxNTY2YSIsInN0cm9rZVdpZHRoIjozLCJzZWVkIjo4NiwiaWQiOiJicmlkZ2UwIn0seyJ0eXBlIjoibGluZSIsIngiOjAsInkiOjQ3LCJ3aWR0aCI6MjgyLCJoZWlnaHQiOjUsInBvaW50cyI6W1swLDBdLFsxMzgsLTVdLFsyODIsMF1dLCJzdHJva2VDb2xvciI6IiMzMTU2NmEiLCJzdHJva2VXaWR0aCI6Mywic2VlZCI6ODcsImlkIjoiYnJpZGdlMSJ9LHsidHlwZSI6ImxpbmUiLCJ4Ijo0MCwieSI6NDYsIndpZHRoIjowLCJoZWlnaHQiOjQzLCJwb2ludHMiOltbMCwwXSxbMCw0M11dLCJzdHJva2VDb2xvciI6IiMzMTU2NmEiLCJzdHJva2VXaWR0aCI6Mywic2VlZCI6ODgsImlkIjoiYnJpZGdlMiJ9LHsidHlwZSI6ImxpbmUiLCJ4Ijo4MCwieSI6NDQsIndpZHRoIjowLCJoZWlnaHQiOjQ1LCJwb2ludHMiOltbMCwwXSxbMCw0NV1dLCJzdHJva2VDb2xvciI6IiMzMTU2NmEiLCJzdHJva2VXaWR0aCI6Mywic2VlZCI6ODksImlkIjoiYnJpZGdlMyJ9LHsidHlwZSI6ImxpbmUiLCJ4IjoxMjAsInkiOjQzLCJ3aWR0aCI6MCwiaGVpZ2h0Ijo0NiwicG9pbnRzIjpbWzAsMF0sWzAsNDZdXSwic3Ryb2tlQ29sb3IiOiIjMzE1NjZhIiwic3Ryb2tlV2lkdGgiOjMsInNlZWQiOjkwLCJpZCI6ImJyaWRnZTQifSx7InR5cGUiOiJsaW5lIiwieCI6MTYwLCJ5Ijo0Mywid2lkdGgiOjAsImhlaWdodCI6NDYsInBvaW50cyI6W1swLDBdLFswLDQ2XV0sInN0cm9rZUNvbG9yIjoiIzMxNTY2YSIsInN0cm9rZVdpZHRoIjozLCJzZWVkIjo5MSwiaWQiOiJicmlkZ2U1In0seyJ0eXBlIjoibGluZSIsIngiOjIwMCwieSI6NDQsIndpZHRoIjowLCJoZWlnaHQiOjQ1LCJwb2ludHMiOltbMCwwXSxbMCw0NV1dLCJzdHJva2VDb2xvciI6IiMzMTU2NmEiLCJzdHJva2VXaWR0aCI6Mywic2VlZCI6OTIsImlkIjoiYnJpZGdlNiJ9LHsidHlwZSI6ImxpbmUiLCJ4IjoyNDAsInkiOjQ2LCJ3aWR0aCI6MCwiaGVpZ2h0Ijo0MywicG9pbnRzIjpbWzAsMF0sWzAsNDNdXSwic3Ryb2tlQ29sb3IiOiIjMzE1NjZhIiwic3Ryb2tlV2lkdGgiOjMsInNlZWQiOjkzLCJpZCI6ImJyaWRnZTcifSx7InR5cGUiOiJsaW5lIiwieCI6MCwieSI6ODksIndpZHRoIjo2MCwiaGVpZ2h0Ijo0LCJwb2ludHMiOltbMCwwXSxbMTgsLTNdLFszNCwxXSxbNjAsLTFdXSwic3Ryb2tlQ29sb3IiOiIjNjk5YWFmIiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjk0LCJpZCI6ImJyaWRnZTgifSx7InR5cGUiOiJsaW5lIiwieCI6NzMsInkiOjg5LCJ3aWR0aCI6NjAsImhlaWdodCI6NCwicG9pbnRzIjpbWzAsMF0sWzE4LC0zXSxbMzQsMV0sWzYwLC0xXV0sInN0cm9rZUNvbG9yIjoiIzY5OWFhZiIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjo5NSwiaWQiOiJicmlkZ2U5In0seyJ0eXBlIjoibGluZSIsIngiOjE1NCwieSI6ODksIndpZHRoIjo2MCwiaGVpZ2h0Ijo0LCJwb2ludHMiOltbMCwwXSxbMTgsLTNdLFszNCwxXSxbNjAsLTFdXSwic3Ryb2tlQ29sb3IiOiIjNjk5YWFmIiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjk2LCJpZCI6ImJyaWRnZTEwIn0seyJ0eXBlIjoibGluZSIsIngiOjIxNSwieSI6ODksIndpZHRoIjo2MCwiaGVpZ2h0Ijo0LCJwb2ludHMiOltbMCwwXSxbMTgsLTNdLFszNCwxXSxbNjAsLTFdXSwic3Ryb2tlQ29sb3IiOiIjNjk5YWFmIiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjk3LCJpZCI6ImJyaWRnZTExIn0seyJ0eXBlIjoibGluZSIsIngiOjEyOCwieSI6MjQsIndpZHRoIjoyOSwiaGVpZ2h0Ijo5LCJwb2ludHMiOltbMCwwXSxbOSwtN10sWzE5LC0yXSxbMjksLTldXSwic3Ryb2tlQ29sb3IiOiIjYWI0NjM3Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjk4LCJpZCI6ImJyaWRnZTEyIn1dfQ==)

1. 先画微微拱起的桥面，再添上六座桥墩。
2. 在桥下画几道短短的波纹，桥上添一只飞鸟。

> [!CAUTION]
> 潮水会淹没桥墩下的石阶。

<!-- /fold -->

<u>哪里的灯最多？</u> <u data-blank="渡口">＿＿＿＿</u>

```input
渡口
```

> [!IMPORTANT]
> 画册的最后一页留给了雪。孩子一笔也没画。

<details>
<summary>题记</summary>
<p><ruby>白<rt>はく</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[^bridge]: 这本画册是为主题写的故事。Markdown 语法可查阅 https://commonmark.org/help/
