---
系列: 仙逆
卷次: 2
---

# 一战天道

> 王林把婉儿抱得更紧了些。那只手，已经越过了山巅。

天道之手
----------------

云海忽然静了。**李慕婉**闭着眼睛靠在王林怀里，一绺长发从他臂弯垂下。他正要替她拢好，头顶的云层一寸寸裂开，一只布满金纹的巨手探了下来。

它落得很慢，仿佛笃定世上无人敢拦。

### 本尊归来

本尊与分身合一，赤发如火，金轮在身后张开。王林把婉儿往怀里又拢了拢，抬眼望向那只遮天蔽日的手。

她的袖口还挂在他的护腕上。==他没有松手。==

![听雷记](./featured/xianni-heaven.svg "听雷记")

- 一绺乌发缠在护腕上。
- 一片衣袖遮住了金光。
- 一粒雨珠，悬在她的睫毛上。[^xianni-heaven]

<!-- table-layout: col-widths="1:96" -->

| 地点 | 雷声延迟 | 手记 |
| :--- | ---: | :--- |
| 峰顶 | 1 | 金轮初现 |
| 云海 | 3 | 雷声渐近 |
| 山腰 | 5 | 雨线倾斜 |
| 屋檐 | 8 | 一声啼哭 |

> [!NOTE]
> 从看见闪电到听见雷声，数一数心跳。

#### 轮回之外

掌风穿过群山，卷起漫天飞石。王林把婉儿的元婴护在怀里，低头同她说了几句话。雷声太大，连他自己也听不见。

>>>
听得见我吗

风停的时候听得见
>>>

**手记：**听雷记 · ~~雷声~~ → 啼哭

> [!TIP]
> 越往山下走，雷声来得越迟。

云海里，电光和雷声相隔三秒。按声速每秒约三百四十米估算，雷声来自多远的地方？

$$
d = vt = 340 \times 3 = 1020\,\mathrm{m}
$$

<!-- fold -->

**听雷记**

    峰顶 ── 云海 ── 山腰 ── 屋檐

<!-- /fold -->

```yaml title="听雷记" {3-5} max-lines=5
volume: 2
unit: 秒
observations:
  峰顶: 1
  云海: 3
  山腰: 5
  屋檐: 8
```

> [!WARNING]
> 金光穿过云层，很快就会看不清。

<!-- tabs -->

### | 行迹

```mermaid
flowchart LR
  A[峰顶] --> B[云海] --> C[山腰] --> D[屋檐]
```

### | 雷声延迟

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "x": "峰顶",
        "y": 1
      },
      {
        "x": "云海",
        "y": 3
      },
      {
        "x": "山腰",
        "y": 5
      },
      {
        "x": "屋檐",
        "y": 8
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#986418",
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
      "title": "雷声延迟",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | 岔路

```flowchart
st=>start: 峰顶
ready=>condition: 云海?
a=>operation: 山腰
b=>end: 屋檐
st->ready
ready(yes)->a->b
ready(no)->b
```

### | 回声

```sequence
A->B: 听得见我吗
B-->A: 风停的时候听得见
```

````markdown title="PlantUML"
```plantuml
@startuml
A->B: 听得见我吗
B-->A: 风停的时候听得见
@enduml
```
````

<!-- /tabs -->

##### 一线生机

金光落向人间时，遥远的屋檐下，传来一声啼哭。

她从前说过，小时候怕雷，便把手指塞进耳朵里，揪着娘的衣袖睡。

- [x] 画下峰顶的景色
- [x] 对照旧日手记
- [ ] 重访最后一站

页边批注　[-雷声-] {+啼哭+}

<!-- fold open -->

**金轮 · 云海**

<!-- drawing-layout: width="280" -->

![金轮](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjEwLCJ5Ijo5MSwid2lkdGgiOjIxMSwiaGVpZ2h0IjoxNSwicG9pbnRzIjpbWzAsMF0sWzQ2LDBdLFs4NywtMTVdLFsxMzMsMF0sWzIxMSwwXV0sInN0cm9rZUNvbG9yIjoiIzI2NDk2NyIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyNH0seyJ0eXBlIjoibGluZSIsIngiOjg1LCJ5Ijo0Miwid2lkdGgiOjYyLCJoZWlnaHQiOjcyLCJwb2ludHMiOltbMCwwXSxbMzAsLTM3XSxbNjIsMF0sWzMwLDM1XSxbMCwwXV0sInN0cm9rZUNvbG9yIjoiIzk4NjQxOCIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyNX0seyJ0eXBlIjoibGluZSIsIngiOjExNCwieSI6MjIsIndpZHRoIjowLCJoZWlnaHQiOjQwLCJwb2ludHMiOltbMCwwXSxbMCw0MF1dLCJzdHJva2VDb2xvciI6IiMyNjQ5NjciLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjZ9LHsidHlwZSI6ImxpbmUiLCJ4Ijo5NCwieSI6NDIsIndpZHRoIjo0MywiaGVpZ2h0IjowLCJwb2ludHMiOltbMCwwXSxbNDMsMF1dLCJzdHJva2VDb2xvciI6IiM5ODY0MTgiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6Mjd9XSwiYXBwU3RhdGUiOnsibmFtZSI6InhpYW5uaS1oZWF2ZW4iLCJ2aWV3QmFja2dyb3VuZENvbG9yIjoiI2ZmZjRkOSJ9fQ==)

1. 用笔尖在纸上点出金轮的中心。
2. 从中心向外画两道圆，最外一圈留一个缺口。

> [!CAUTION]
> 避开被雷击裂的山石。

<!-- /fold -->

<u>他还有多少年？</u> <u data-blank="十八年">＿＿＿＿</u>

```input
十八年
```

> [!IMPORTANT]
> 先护住元婴。

---

###### 十八年之约

王林记住了这一天。他还有十八年，去想下一次该怎样拦住那只手。

<details>
<summary>听雷记</summary>
<p><ruby>仙逆<rt>Xiān Nì</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[^xianni-heaven]: 更多排版示例见 https://commonmark.org/help/
