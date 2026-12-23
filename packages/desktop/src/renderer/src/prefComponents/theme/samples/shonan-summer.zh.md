;;;
{"赛季": "湘南 · 暑期自主训练", "球衣": 10}
;;;

# 湘南夏日

> 后来我们谁也没打进职业联赛。可一听见球鞋擦过木地板的声音，我还是会回头。

两万次投篮
----------

暑假的第一天，体育馆里只有我们两个。他在篮下捡球，我站在罚球线上。每投一百次，就在墙上贴一颗星。等到投满 **20,000** 次，我们就有了一整片银河。

他叫阿诚。第一天贴歪的那颗星，到现在还挂在记分牌的零上面。[^star]

### 放学后的加练

- [x] 擦干篮板下的水渍，把球车推到左侧底线
- [x] 从四个位置各投 `50` 球，记下命中数
- [ ] 赶在末班电车前，去海边买两支冰棍

我在校队穿 *十号*。阿诚没有号码。他的名字在教练那张~~候补名单~~的背面，旁边画着一只很小的左手。

:basketball:　[最后一次合练](#shonan-summer)　·　[钥匙牌背面][key]

![钥匙牌、篮筐与一记擦板球](./featured/shonan-summer.svg "旧球馆 · 西门")

<a name="shonan-summer"></a>

<!-- table-layout: col-widths="1:110" -->

| 位置 | 出手 | 命中 | 篮板落点 |
| :--- | ---: | ---: | :---: |
| 左底角 | 50 | 28 | 右侧 |
| 罚球线 | 50 | 36 | 篮下 |
| 右底角 | 50 | 31 | 左侧 |
| 篮下 | 50 | 44 | 脚边 |

> [!NOTE]
> 最后一组换了人。看字迹就知道，那一栏是我记的。

#### 左手的秘密

第九十九轮，阿诚把练习簿递给我，说手腕疼，今天换我捡球。他用左手投进了头八个。第九个弹了出来，我伸手去接，球却从两腿之间滚到了看台底下。

>>>
“捡球也得练？”

“你以为我每天站这儿，在看海啊？”
>>>

我趴下去摸球，摸出一串旧钥匙。木牌背面刻着两行字，第一行是 **最后一个走的人**，第二行让汗磨平了。

> [!TIP]
> 看球离手时的旋转。左手投出去的球，碰板以后会往另一边跑。

***阿诚的算法***　投失也算一次。每一组 $n=50$，每轮四组共 \(200\) 次。打完这轮，墙上还差 \\(2\\) 颗星，正好够明天一人贴 $`1`$ 颗。

$$
\frac{20000-99\times 200}{100}=2
$$

<!-- fold -->

**记分牌背面的粉笔印**

    左  ○○○○○○○○×  第九个落在看台下
    右  └───────→   钥匙就在这里

<!-- /fold -->

```javascript title="第九十九轮记分簿" {2-4,8} max-lines=6
const shots = [
  { spot: 'left', hits: 28 },
  { spot: 'line', hits: 36 },
  { spot: 'right', hits: 31 },
  { spot: 'inside', hits: 44 }
]
const hits = shots.reduce((n, shot) => n + shot.hits, 0)
const attempts = shots.length * 50
console.log(hits, attempts - hits)
```

> [!WARNING]
> 西门一关上就会反锁。钥匙还在馆里，千万别松手。

<!-- tabs -->

### | 回家路线

```mermaid
flowchart TD
  A[体育馆] --> B[下坡路]
  B --> C[电车道口]
  C --> D[车站]
  C --> E[冰棍摊]
```

### | 四组投篮

```vega-lite
{
  "width": 248,
  "height": 148,
  "data": {
    "values": [
      { "x": "左底角", "y": 28 },
      { "x": "罚球线", "y": 36 },
      { "x": "右底角", "y": 31 },
      { "x": "篮下", "y": 44 }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#bc382f",
    "cornerRadiusTopLeft": 3,
    "cornerRadiusTopRight": 3
  },
  "encoding": {
    "x": {
      "field": "x",
      "type": "ordinal",
      "title": null,
      "sort": null,
      "axis": {
        "labelAngle": 0
      }
    },
    "y": {
      "field": "y",
      "type": "quantitative",
      "title": "命中数",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | 值日

```flowchart
st=>start: 收球
ready=>condition: 还有人吗
a=>operation: 留下钥匙
b=>operation: 锁好门
st->ready
ready(yes)->a
ready(no)->b
```

### | 门外的对话

```sequence
学弟->我: 你明天来吗
我-->学弟: 六点见
学弟->我: 早上吗
我-->学弟: 趁太阳还没出来
```

````markdown title="PlantUML"
```plantuml
@startuml
学弟 -> 我: 你明天来吗
我 --> 学弟: 六点见
学弟 -> 我: 早上吗
我 --> 学弟: 趁太阳还没出来
@enduml
```
````

<!-- /tabs -->

##### 最后一个走的人

学弟来借球时，我们正要走。他背着一个比肩膀还宽的红书包，鞋带散了，眼睛直往球车里瞟。

- 球车里还剩一只球。
- 我们还有两张车票。
  - 一张是阿诚的，一张是我的。末班车刚从窗外开过去。

我把值日表上的 [-锁门-] 改成了 {+留灯+}。

<!-- fold open -->

**木牌上的铅笔拓片**

<!-- drawing-layout: width="280" -->

![木牌背面的球场](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjksInkiOjcsIndpZHRoIjoyMjIsImhlaWdodCI6MTEwLCJwb2ludHMiOltbMCwwXSxbMjIyLDBdLFsyMjIsMTEwXSxbMCwxMTBdLFswLDBdXSwic3Ryb2tlQ29sb3IiOiIjMjYzOTUwIiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjIxfSx7InR5cGUiOiJsaW5lIiwieCI6MTIwLCJ5Ijo3LCJ3aWR0aCI6MCwiaGVpZ2h0IjoxMTAsInBvaW50cyI6W1swLDBdLFswLDExMF1dLCJzdHJva2VDb2xvciI6IiMyNjM5NTAiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjJ9LHsidHlwZSI6ImxpbmUiLCJ4Ijo5LCJ5Ijo0MSwid2lkdGgiOjM5LCJoZWlnaHQiOjQyLCJwb2ludHMiOltbMCwwXSxbMzksMF0sWzM5LDQyXSxbMCw0Ml1dLCJzdHJva2VDb2xvciI6IiMyNjM5NTAiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjN9LHsidHlwZSI6ImxpbmUiLCJ4IjoyMzEsInkiOjQxLCJ3aWR0aCI6MzksImhlaWdodCI6NDIsInBvaW50cyI6W1swLDBdLFstMzksMF0sWy0zOSw0Ml0sWzAsNDJdXSwic3Ryb2tlQ29sb3IiOiIjMjYzOTUwIiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjI0fSx7InR5cGUiOiJsaW5lIiwieCI6OTMsInkiOjYyLCJ3aWR0aCI6NTQsImhlaWdodCI6NDgsInBvaW50cyI6W1swLDBdLFs3LC0xN10sWzI3LC0yNF0sWzQ3LC0xN10sWzU0LDBdLFs0NywxN10sWzI3LDI0XSxbNywxN10sWzAsMF1dLCJzdHJva2VDb2xvciI6IiMyNjM5NTAiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjV9LHsidHlwZSI6ImxpbmUiLCJ4IjoyNiwieSI6NjAsIndpZHRoIjo5NCwiaGVpZ2h0IjozNSwicG9pbnRzIjpbWzAsMF0sWzMyLC0zM10sWzYzLC0xMl0sWzk0LDJdXSwic3Ryb2tlQ29sb3IiOiIjYzAzNTJjIiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjI2fV0sImFwcFN0YXRlIjp7Im5hbWUiOiJzaG9uYW4tc3VtbWVyIiwidmlld0JhY2tncm91bmRDb2xvciI6IiNmOWVkZGQifX0=)

1. 把薄纸蒙在木牌上。
   a. 用铅笔侧面轻轻蹭。
   b. 靠近穿绳的孔时，换个方向。
2. 把看见的字念出来。

> [!CAUTION]
> 木牌边缘起了刺。别用手指去试。

<!-- /fold -->

<u>第二行刻的是什么？</u> <u data-blank="替明天第一个来的人开门">＿＿＿＿</u>

```input
替明天第一个来的人开门。
```

> [!IMPORTANT]
> ==明早六点，西门见。== 带上球。钥匙在我这里。

---

###### 第二百颗星

第二天我们一人投了一百次。学弟站在底线，第一次就接住了那个从左边弹出去的球。阿诚把最后一颗星递给他，又指了指记分牌上的零。

他踮起脚，把两颗星贴在了一起。

> “球你带着吧。明天，我还在老地方等你。”

那天学弟跑去买了三支冰棍，第三支是橘子味的。很多年后，我回到<ruby>湘南<rt>しょうなん</rt></ruby>，西门换了新锁。卖冰棍的阿姨还认得我，拉开冰柜，问我今天的第三支还要不要橘子味。

<a name="shonan-summer-folio"></a>

<details>
<summary>钥匙牌背面</summary>
<p>校刊重印时保留了铅笔拓片。按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[key]: #shonan-summer-folio "钥匙牌背面"

[^star]: 我们用旧车票剪星星，票上的日期都在背面。\
    <abbr title="湘南篮球社">SBC</abbr>~10~ · 第 99^轮^ · \* 西门

    **编目：**球馆 https://example.org/shonan-summer · <https://example.org/> · gym@example.org
