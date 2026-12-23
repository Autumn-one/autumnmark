---
frame: "外旋臂 · 第十九年"
---

# 旋臂来信

给两百年后拆开这封信的人。

你会先看见一张**“坏照片”**。请答应我，看过最后一张，再回来翻它。

>>>
要是收到信时，我已经比照片上的父亲老了，请原谅。

我在最前面放了一张背影，免得你认错人。
>>>

离开灯塔
------------------

飞船转过最后一座信标，我才从后舷窗里看清我们的住处。那一串有名字的星星，远看只是旋臂边缘的一小撮白砂。

![螺旋星群和最远处一扇小窗](./featured/spiral-galaxy.svg "外旋臂 · 第十九年")

<ruby>霜<rt>shuāng</rt></ruby> · *外旋臂 · 第十九年* · `FRAME-19`[^galaxy]

:camera:　[底片](#spiral-galaxy)　·　[窗边相册][frame]

第一年离家时，我试过把手掌贴在玻璃上。到了第七年，==我终于长到了他的手那么大==。

> 怎么知道是同一扇窗？
>
> > 左下角有你磕出来的牙印。

### 照片编号

父亲每年都站在同一扇窗前拍照。我把相册接过来，第一张的背面写着 `A-001`，最后一张写着**轮到你了**。

他给每张照片都起了名字。第一张叫《搬家》，那年我们还没装好窗帘。后来有《你学会走路》《第一次下雪》，还有一张歪得厉害，叫《你抢走了相机》。

那张只拍到半个星系，另外半边是父亲的笑脸。

> [!NOTE]
> 一盒能放两百张。

<a name="spiral-galaxy"></a>

<!-- table-layout: col-widths="1:90" -->

| 片号 | 取景 | 背题 |
| :--- | :---: | ---: |
| 001 | 空窗 | 搬家 |
| 004 | 脚尖 | 学步 |
| 009 | 雪 | 入冬 |
| 012 | 半张脸 | 交班 |
| 019 | 指印 | 回家 |

<!-- fold open -->

**接手相机那天**

- [x] 编好前十二张
- [ ] 留一格给明年
  - [x] 在盒盖刻上年号

> [!TIP]
> 让那颗蓝星落在窗框交叉处。

<u>空白的第一帧想拍什么？</u> <u data-blank="窗边的人">＿＿＿＿</u>

```input
把镜头朝自己转过来一点。让我看看，两百年后的你是不是也眯着一只眼。
```

<!-- /fold -->

我把~~删去~~两个字也拍了下来。以后你会认得两种笔迹。

- 父亲写字总往上走。
- 我一写到家就会往下斜。

**寄往未来的底片清册**

```ts title="album.ts" {4-6,10} max-lines=7
const capacity = 200
const taken = 12 + 7

function left(years: number) {
  const free = capacity - taken
  return Math.max(0, free - years)
}

for (const y of [0, 100, 181]) {
  console.log(y, left(y))
}
```

<!-- fold -->

**底片袋的铅笔字**

    001—012    父亲
    013—019    我
    020—200    等待曝光

<!-- /fold -->

***留给你的位置***　相册共 $200$ 帧，父亲拍了 \(12\) 张，我拍了 \\(7\\) 张。每年一张，还有 $`181`$ 年可以慢慢想。

$$
N(t)=\begin{cases}
181-t&0\le t\le181\\
0&t>181
\end{cases}
$$

> [!WARNING]
> 舷窗起雾会把远星抹掉。

<!-- tabs -->

### | 年表

```mermaid
flowchart TD
  A[父亲拍照] --> B[孩子抢镜]
  B --> C[坏照片]
  C --> D[换手]
  D --> E[第十九张]
  E --> F[寄出]
  F -. 回信 .-> A
```

### | 余帧

```vega-lite
{
  "width": 200,
  "height": 112,
  "data": {
    "values": [
      {
        "x": "初",
        "y": 200
      },
      {
        "x": "交班",
        "y": 188
      },
      {
        "x": "现在",
        "y": 181
      },
      {
        "x": "百年",
        "y": 81
      },
      {
        "x": "抵达",
        "y": 0
      }
    ]
  },
  "mark": {
    "type": "line",
    "color": "#bcb1ed",
    "point": true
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
      "title": "余帧",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | 霜线

```flowchart
st=>start: 擦窗前
ok=>condition: 有冰线吗
a=>operation: 留一线
b=>operation: 呵气
st->ok
ok(yes)->a
ok(no)->b
```

### | 父亲

```sequence
父亲->孩子: 站稳了吗
孩子-->父亲: 好了
父亲->孩子: 镜头歪了
Note over 孩子: 倒计时
孩子-->父亲: 我看得见
父亲->孩子: 看见什么
孩子-->父亲: 你的脸
```

````markdown title="PlantUML"
```plantuml
@startuml
父亲 -> 孩子: 站稳了吗
孩子 --> 父亲: 好了
父亲 -> 孩子: 镜头歪了
note over 孩子: 倒计时
孩子 --> 父亲: 我看得见
父亲 -> 孩子: 看见什么
孩子 --> 父亲: 你的脸
@enduml
```
````

<!-- /tabs -->

> [!CAUTION]
> 别刮那层霜。父亲就靠它找准每年的位置。

1. 将两张照片对齐
   a. 先对窗沿
   b. 再找冰线
2. 把父亲的笑脸留在画外一半。

#### 星图上的空白

把底片按年份排开，星群之间出现了一条窄缝。那是每年冬天结在窗上的一线冰，父亲一直舍不得擦。

试着把左眼闭上，冰线移到了窗框的另一边。父亲每年都站在同一个地方，给我留了半个身位。

<!-- drawing-layout: width="280" -->

![底片](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoicmVjdGFuZ2xlIiwieCI6MCwieSI6NCwid2lkdGgiOjE1NiwiaGVpZ2h0Ijo4Niwic3Ryb2tlQ29sb3IiOiIjYmNiMWVkIiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjE5fSx7InR5cGUiOiJsaW5lIiwieCI6NzYsInkiOjMsIndpZHRoIjowLCJoZWlnaHQiOjg2LCJwb2ludHMiOltbMCwwXSxbMCw4Nl1dLCJzdHJva2VDb2xvciI6IiNiY2IxZWQiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjB9LHsidHlwZSI6ImxpbmUiLCJ4IjoxMCwieSI6NjIsIndpZHRoIjo5NiwiaGVpZ2h0IjozMCwicG9pbnRzIjpbWzAsMF0sWzI0LC0xN10sWzUxLC0zMF0sWzg3LC0yOF0sWzk2LC0xN10sWzc5LC00XSxbNTIsLTRdLFs0NCwtMTZdLFs1NiwtMjJdLFs3MCwtMjBdXSwic3Ryb2tlQ29sb3IiOiIjZmZjZDg3Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjIxfSx7InR5cGUiOiJsaW5lIiwieCI6MTAsInkiOjgwLCJ3aWR0aCI6MTQwLCJoZWlnaHQiOjE4LCJwb2ludHMiOltbMCwwXSxbNDcsLTE4XSxbOTMsLTJdLFsxMjAsLTE1XSxbMTQwLC01XV0sInN0cm9rZUNvbG9yIjoiI2JjYjFlZCIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyMn0seyJ0eXBlIjoiZWxsaXBzZSIsIngiOjQwLCJ5IjoyNywid2lkdGgiOjYsImhlaWdodCI6Niwic3Ryb2tlQ29sb3IiOiIjZmZjZDg3Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjIzfSx7InR5cGUiOiJlbGxpcHNlIiwieCI6MTI2LCJ5IjozNywid2lkdGgiOjcsImhlaWdodCI6Nywic3Ryb2tlQ29sb3IiOiIjZmZjZDg3Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjI0fSx7InR5cGUiOiJsaW5lIiwieCI6NzAsInkiOjYsIndpZHRoIjoxNCwiaGVpZ2h0Ijo4MywicG9pbnRzIjpbWzAsMF0sWzYsMTFdLFstMywyNV0sWzcsNTFdLFsyLDY4XSxbMTEsODNdXSwic3Ryb2tlQ29sb3IiOiIjYmNiMWVkIiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjI1fSx7InR5cGUiOiJyZWN0YW5nbGUiLCJ4IjoxNjgsInkiOjE4LCJ3aWR0aCI6NDQsImhlaWdodCI6NjEsInN0cm9rZUNvbG9yIjoiI2JjYjFlZCIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyNn0seyJ0eXBlIjoibGluZSIsIngiOjE2OSwieSI6MjAsIndpZHRoIjo0MiwiaGVpZ2h0IjoyOCwicG9pbnRzIjpbWzAsMF0sWzE3LDI4XSxbNDIsMV1dLCJzdHJva2VDb2xvciI6IiNmZmNkODciLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6Mjd9LHsidHlwZSI6InRleHQiLCJmb250RmFtaWx5IjoxLCJ0ZXh0IjoiQS0wMTkiLCJ4IjotNywieSI6LTQwLCJmb250U2l6ZSI6MTUsIndpZHRoIjo1MS43NDk5OTk5OTk5OTk5OSwiaGVpZ2h0IjoxOC43NSwic3Ryb2tlQ29sb3IiOiIjYmNiMWVkIiwic2VlZCI6NTYwfSx7InR5cGUiOiJ0ZXh0IiwiZm9udEZhbWlseSI6MSwidGV4dCI6ImZyb3N0IiwieCI6MTYzLCJ5IjotMjQsImZvbnRTaXplIjoxNiwid2lkdGgiOjU1LjE5OTk5OTk5OTk5OTk5NiwiaGVpZ2h0IjoyMCwic3Ryb2tlQ29sb3IiOiIjZmZjZDg3Iiwic2VlZCI6NTYwfSx7InR5cGUiOiJhcnJvdyIsIngiOjE1OCwieSI6LTE1LCJ3aWR0aCI6ODcsImhlaWdodCI6NDksInBvaW50cyI6W1swLDBdLFstNTYuNTUwMDAwMDAwMDAwMDA0LDRdLFstODcsNDldXSwic3Ryb2tlQ29sb3IiOiIjZmZjZDg3IiwiZW5kQXJyb3doZWFkIjoiYXJyb3ciLCJzdHJva2VXaWR0aCI6MSwic2VlZCI6NDN9XSwiYXBwU3RhdGUiOnsibmFtZSI6InNwaXJhbC1nYWxheHkiLCJ2aWV3QmFja2dyb3VuZENvbG9yIjoiIzIyMTkzNCJ9fQ==)

I.  左半边是家。
II. 右半边是远行。

[-曝光失败-] → {+父亲在笑+}

> [!IMPORTANT]
> 往后每张都请留一条窗边。

---

##### 今天的底片

我也在玻璃上呵了一口气。快门响起的一刻，雾气恰好漫过那条细小的缝。

###### 回信地址

> 沿最外侧那条蓝色旋臂，一直走到有灯的窗口。

<a name="spiral-galaxy-folio"></a>

<details>
<summary>窗边相册</summary>
<p><abbr title="螺旋星群和最远处一扇小窗">FRAME</abbr> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[frame]: #spiral-galaxy-folio "窗边相册"

[^galaxy]: 信封上画的箭头是父亲画的。他从来分不清星图的正反。\
    馆藏 FRAME~13~ · 第 13^页^ · \* 留

    **编目：**馆藏 https://example.org/spiral-galaxy · <https://example.org/> · frame@example.org
