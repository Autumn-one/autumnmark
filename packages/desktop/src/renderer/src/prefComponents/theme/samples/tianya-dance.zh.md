---
篇章: 天水寨篇 · 成年陆雪琪
手记: 天水寨月夜
---

# 一舞惊鸿

> 这条街若再长些就好了。走到尽头，她又得叫他一声鬼厉。

十年重逢
------------------

天水寨的灯一盏盏灭了。陆雪琪放慢脚步，身旁的人也跟着慢下来。她想起小竹峰上那些练剑的夜晚。隔了十年，曾在心里唤过无数次的名字，**今夜终于可以说给他听。**

### 月下小记

- [x] 沿河走到最后一盏灯下
- [x] 把十年里没说出口的话说完
- [ ] 收剑以后，不再回头

![石桥、天琊与一轮月](./featured/tianya-dance.svg "天水寨月夜")

*长街灯影*　桥头的灯笼被风吹得轻轻一晃。陆雪琪隔着人群望过去，认出了那双眼睛。她曾想过许多次重逢时的第一句话，到了这时，却只向旁边让出半步。[^lanterns]

#### 月下相认

他们并肩走过一扇又一扇木窗。长街尽头是水，水上铺开一轮月亮。她停下脚步，终于叫出了那个十年里藏在心底的名字。

**天琊留痕**

>>>
天琊的剑尖轻轻一斜，在两人之间留下了一道深痕。她立在这一边，隔着不过一步的距离，望着他迟疑的脚尖。
>>>

##### 一舞惊鸿

那一夜，她收起了平日对敌的剑势。蓝光在月下划出极长的弧，袖间卷起的花瓣落得很慢，仿佛这一式还可以再走十年。

---

###### 曲终人远

风把最后一片花瓣送过了剑痕。陆雪琪闭了闭眼，记住身后那个人的脚步声。等到天边泛白，河岸边只剩下一道浅浅的水光。

<!-- fold -->

**夹在末页的纸条**

    寨口  →  长街  →  桥头  →  河岸

~~鬼厉~~ → ==张小凡==

<!-- /fold -->

**手记：**最末那盏灯在河对岸。

- [未熄的灯](#tianya-dance)
- [手绘][Tianshui]

<a name="tianya-dance"></a>

<!-- table-layout: col-widths="1:104" -->

| 地点 | 未熄的灯 | 次序 |
| :--- | ---: | :---: |
| 寨口 | 8 | 1 |
| 长街 | 5 | 2 |
| 桥头 | 2 | 3 |
| 河岸 | 1 | 4 |

> [!NOTE]
> 站到桥中央，才看得见水里的月亮。

合计　`lanterns`　$N$

$$
N = 8 + 5 + 2 + 1 = 16
$$

```yaml title="天水寨月夜" {3-5} max-lines=5
log: Tianshui
lanterns:
  寨口: 8
  长街: 5
  桥头: 2
  河岸: 1
total: 16
```

> [!WARNING]
> 夜露太重，石阶有些滑。

<!-- tabs -->

### | 行迹

```mermaid
flowchart LR
  A[寨口] --> B[长街] --> C[桥头] --> D[河岸]
```

### | 未熄的灯

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      { "x": "寨口", "y": 8 },
      { "x": "长街", "y": 5 },
      { "x": "桥头", "y": 2 },
      { "x": "河岸", "y": 1 }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#18558f",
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
      "title": "未熄的灯",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | 岔路

```flowchart
st=>start: 寨口
fork=>condition: 灯还亮着吗?
left=>operation: 再走一段
right=>operation: 在桥边停下
st->fork
fork(yes)->left
fork(no)->right
```

### | 对话

```sequence
陆雪琪->鬼厉: 还记得小竹峰吗?
鬼厉-->陆雪琪: 记得
```

````markdown title="PlantUML"
```plantuml
@startuml
陆雪琪 -> 鬼厉: 还记得小竹峰吗?
鬼厉 --> 陆雪琪: 记得
@enduml
```
````

<!-- /tabs -->

<a name="tianya-dance-sketch"></a>

<!-- fold open -->

**手绘 · 一线剑痕**

<!-- drawing-layout: width="280" -->

![一线剑痕](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjExLCJ5Ijo4NCwid2lkdGgiOjIxMiwiaGVpZ2h0Ijo2OCwicG9pbnRzIjpbWzAsMF0sWzg0LC0yN10sWzE1OSwtNTVdLFsyMTIsLTY4XSxbMTgxLC01Nl0sWzgyLC0yMF0sWzAsMF1dLCJzdHJva2VDb2xvciI6IiMxODU1OGYiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MTd9LHsidHlwZSI6ImxpbmUiLCJ4Ijo1MSwieSI6MjMsIndpZHRoIjozOCwiaGVpZ2h0Ijo2NCwicG9pbnRzIjpbWzAsMF0sWzE0LDMxXSxbOSw1MF0sWzM4LDY0XSxbMjIsMzNdLFsyNSw4XSxbMCwwXV0sInN0cm9rZUNvbG9yIjoiIzE0NmQ3OCIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoxOH0seyJ0eXBlIjoibGluZSIsIngiOjUxLCJ5Ijo3Miwid2lkdGgiOjQyLCJoZWlnaHQiOjI1LCJwb2ludHMiOltbMCwwXSxbLTYsLTExXSxbLTQyLDBdLFstMzgsMTRdLFswLDBdXSwic3Ryb2tlQ29sb3IiOiIjMTQ2ZDc4Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjE5fV0sImFwcFN0YXRlIjp7Im5hbWUiOiJ0aWFueWEtZGFuY2UiLCJ2aWV3QmFja2dyb3VuZENvbG9yIjoiI2U1ZjFmYiJ9fQ==)

1. 先用铅笔勾出轮廓。
2. 再用彩笔标出一线剑痕。

> [!TIP]
> 沿着第一笔画，最后再补上细节。

<!-- /fold -->

> [!CAUTION]
> 天琊归鞘，别夹住那条蓝穗。

[-鬼厉-] {+张小凡+}

<u>她叫出了哪个名字？</u> <u data-blank="张小凡">＿＿＿＿</u>

```input
张小凡
```

> [!IMPORTANT]
> 有些名字，只能叫给一个人听。

<details>
<summary>天水寨月夜</summary>
<p><ruby>天琊<rt>tiān yá</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[Tianshui]: #tianya-dance-sketch "手绘"

[^lanterns]: 排版参考 https://commonmark.org/help/
