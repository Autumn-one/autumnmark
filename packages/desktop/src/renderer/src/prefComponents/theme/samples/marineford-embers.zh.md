---
篇章: 顶上战争篇
手记: 马林梵多的半张纸
---

# 顶上余烬

> 有一会儿，兄弟俩把后背交给了彼此。那是这场战争里，我唯一想按下暂停的地方。

火拳与草帽
------------------

冰面上的脚印挤作一团。路飞松开断裂的锁链，忽然发现自己又跑到了哥哥前面。身后传来一声笑，接着是熟悉的热浪。**这一次，他追上了艾斯。**

### 海风吹过的地方

- [x] 把红色的珠子从冰缝里一颗颗捡起来
- [x] 留出一只手，接住那顶草帽
- [ ] 在下次出航的日子，补全这张航海图

![草帽与珠串](./featured/marineford-embers.svg "马林梵多的半张纸")

*高台之上*　海雾爬上处刑台，艾斯能分辨出铁链的每一次轻响。他一直低着头，怕自己从港口那些小得像针尖的桅杆里，认出那一艘船。[^beads]

#### 白鲸破浪

先浮上来的是一截白色的船头。海面向两边退开，老人把长刀顿在甲板上，隔着一整座港湾来接他的儿子。

**兄弟并肩**

>>>
锁链落地。从前在山里，两兄弟每次闯了祸，也是这样背靠着背。路飞不用回头，就知道左边那条路会有火焰替他打开。
>>>

##### 生命纸尽

把战争画在纸上的人，会用箭头标出哪支舰队从哪里来。我只在空白处画了一顶橙色的帽子，旁边留了一小片纸的位置。

---

###### 红发止战

有人弯下腰，拾起一顶沾了灰的草帽。那个把帽子托付给孩子的男人没有走过去。他知道，有些重逢应该再等一等。

<!-- fold -->

**夹在末页的纸条**

    高台  →  冰湾  →  广场  →  岸边

~~战报~~ → ==海图==

<!-- /fold -->

**手记：**海图上那一小块空白，正好放得下一张生命纸。

- [红珠落点](#marineford-embers)
- [手绘][beach]

<a name="marineford-embers"></a>

<!-- table-layout: col-widths="1:104" -->

| 地点 | 红珠落点 | 次序 |
| :--- | ---: | :---: |
| 高台 | 1 | 1 |
| 冰湾 | 2 | 2 |
| 广场 | 4 | 3 |
| 岸边 | 3 | 4 |

> [!NOTE]
> 把纸举到光下，还能看见烧焦的边。

合计　`beads`　$N$

$$
N = 1 + 2 + 4 + 3 = 10
$$

```yaml title="马林梵多的半张纸" {3-5} max-lines=5
log: beach
beads:
  高台: 1
  冰湾: 2
  广场: 4
  岸边: 3
total: 10
```

> [!WARNING]
> 冰面已经裂开，别再往回走。

<!-- tabs -->

### | 行迹

```mermaid
flowchart LR
  A[高台] --> B[冰湾] --> C[广场] --> D[岸边]
```

### | 红珠落点

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      { "x": "高台", "y": 1 },
      { "x": "冰湾", "y": 2 },
      { "x": "广场", "y": 4 },
      { "x": "岸边", "y": 3 }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#b8371e",
    "cornerRadiusTopLeft": 3,
    "cornerRadiusTopRight": 3
  },
  "encoding": {
    "x": {
      "field": "x",
      "type": "ordinal",
      "sort": null,
      "title": null,
      "axis": {
        "labelAngle": 0
      }
    },
    "y": {
      "field": "y",
      "type": "quantitative",
      "title": "红珠落点",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | 岔路

```flowchart
st=>start: 高台
fork=>condition: 有风吗?
left=>operation: 压住纸角
right=>operation: 铺开海图
st->fork
fork(yes)->left
fork(no)->right
```

### | 对话

```sequence
我->水手: 还差几颗?
水手-->我: 三颗在岸边
```

````markdown title="PlantUML"
```plantuml
@startuml
我 -> 水手: 还差几颗?
水手 --> 我: 三颗在岸边
@enduml
```
````

<!-- /tabs -->

<a name="marineford-embers-sketch"></a>

<!-- fold open -->

**手绘 · 草帽**

<!-- drawing-layout: width="280" -->

![草帽](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjE0LCJ5Ijo2Niwid2lkdGgiOjIxNSwiaGVpZ2h0Ijo3MSwicG9pbnRzIjpbWzAsMF0sWzIyLC03XSxbNDQsLTE0XSxbNTIsLTM0XSxbNzMsLTQ5XSxbMTE2LC01Ml0sWzEzOSwtNDFdLFsxNTcsLTEzXSxbMTk3LC02XSxbMjE1LDVdLFsxODQsMTRdLFsxMTYsMTldLFsyOCwxMl0sWzAsMF1dLCJzdHJva2VDb2xvciI6IiNiODM3MWUiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MTd9LHsidHlwZSI6ImxpbmUiLCJ4Ijo1OCwieSI6NTIsIndpZHRoIjoxMTMsImhlaWdodCI6OCwicG9pbnRzIjpbWzAsMF0sWzQyLDhdLFs5Niw2XSxbMTEzLDFdXSwic3Ryb2tlQ29sb3IiOiIjMTc2ODg2Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjE4fSx7InR5cGUiOiJsaW5lIiwieCI6NjMsInkiOjQxLCJ3aWR0aCI6MTAzLCJoZWlnaHQiOjcsInBvaW50cyI6W1swLDBdLFs0Nyw3XSxbMTAzLDJdXSwic3Ryb2tlQ29sb3IiOiIjMTc2ODg2Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjE5fV0sImFwcFN0YXRlIjp7Im5hbWUiOiJtYXJpbmVmb3JkLWVtYmVycyIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjZmNmMGRmIn19)

1. 先用铅笔勾出轮廓。
2. 再用彩笔标出草帽。

> [!TIP]
> 沿着第一笔画，最后再补上细节。

<!-- /fold -->

> [!CAUTION]
> 别把捡到的珠子串得太紧。

[-战报-] {+海图+}

<u>向左看，是哪一种颜色？</u> <u data-blank="火焰的橙色">＿＿＿＿</u>

```input
火焰的橙色
```

> [!IMPORTANT]
> 草帽要还到主人手上。

<details>
<summary>马林梵多的半张纸</summary>
<p><ruby>焰<rt>yàn</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[beach]: #marineford-embers-sketch "手绘"

[^beads]: 排版参考 https://commonmark.org/help/
