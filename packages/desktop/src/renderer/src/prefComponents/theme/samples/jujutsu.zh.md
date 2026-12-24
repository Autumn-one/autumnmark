---
地点: 涩谷站
天气: 雨
---

# 无量空处

无下限术式
------------

一滴雨悬在五条悟的眼前。隔着那点微不足道的距离，它还要走过**无穷多个一半**。

术式顺转**「苍」**将万物拉近，反转*「赫」*将一切弹开。当两股力量重叠，虚式***「茈」***便贯穿雨幕。

> 雨还在下。只是这一滴，永远落不到他身上。

### 任务记录

- [x] 在车站外围降下「帐」
- [ ] 记录咒力残秽的位置
- [ ] 确认末班车上的乘客已全部撤离

---

#### 术式档案

<!-- table-layout: col-widths="1:118" -->

| 术式 | 作用 | 现场痕迹 |
| :--- | :--- | :--- |
| 「苍」 | 向一点收束 | 站牌朝同一处弯折 |
| 「赫」 | 从中心排斥 | 积水向四周翻起 |
| 「茈」 | 两种术式相撞 | 雨幕中央留下一道空白 |

##### 现场手记

我在站台边伸出手。雨水穿过指缝的瞬间，我才发觉自己一直在屏住呼吸。

###### 末班车之后

虎杖把伞搁在长椅上，蹲下来系鞋带。站台尽头忽然亮了一瞬，像有人用==「黑闪」==在夜色里划了道口子。

![雨夜的涩谷路口](./featured/jujutsu.svg "空无一人的路口")

**分镜手记：**画下离开车站时看到的四个场景。[^rain]

- 站台边留一把伞。
- 红灯映在路面的积水里。
- 出口处的雨渐渐变细。

> [!NOTE]
> 四个镜头一共十秒。把最长的四秒留给街口。

>>>
雨滴离眼睛还有多远？

如果每次只走完剩下的一半，走四次后，还剩最初距离的十六分之一。
>>>

$$
d_4 = d_0 \left(\frac{1}{2}\right)^4 = \frac{d_0}{16}
$$

> [!TIP]
> 先画地平线，再用两条斜线勾出站台边缘。

<!-- fold -->

**铅笔草图**

    站台 ── 街口 ── 隧道 ── 出口

<!-- /fold -->

```yaml title="镜头时长" {3-6} max-lines=5
unit: seconds
shots:
  站台: 2
  街口: 4
  隧道: 3
  出口: 1
total: 10
```

> [!WARNING]
> 街口的红灯只露出一点，别让伞沿遮住它。

<!-- tabs -->

### | 顺序

```mermaid
flowchart LR
  A[站台] --> B[街口] --> C[隧道] --> D[出口]
```

### | 时长

```vega-lite
{
  "width": 256,
  "height": 132,
  "data": {
    "values": [
      {
        "shot": "站台",
        "seconds": 2
      },
      {
        "shot": "街口",
        "seconds": 4
      },
      {
        "shot": "隧道",
        "seconds": 3
      },
      {
        "shot": "出口",
        "seconds": 1
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#5397ea"
  },
  "encoding": {
    "x": {
      "field": "shot",
      "type": "ordinal",
      "title": null,
      "sort": null,
      "axis": {
        "labelAngle": 0
      }
    },
    "y": {
      "field": "seconds",
      "type": "quantitative",
      "title": "秒"
    }
  }
}
```

### | 构图

```flowchart
st=>start: 草图
clear=>condition: 看得见站台吗
move=>operation: 移开雨伞
end=>end: 上色
st->clear
clear(yes)->end
clear(no)->move->clear
```

### | 对白

```sequence
虎杖->五条: 雨停了吗
五条-->虎杖: 伸手试试
```

````markdown title="PlantUML"
```plantuml
@startuml
虎杖->五条: 雨停了吗
五条-->虎杖: 伸手试试
@enduml
```
````

<!-- /tabs -->

改稿　~~雷鸣~~　[-大雨-] {+细雨+}

<!-- fold open -->

**三种咒力轨迹**

<!-- drawing-layout: width="460" -->

![苍、赫、茈](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoiZWxsaXBzZSIsIngiOjAsInkiOjAsIndpZHRoIjo4MiwiaGVpZ2h0Ijo4Miwic3Ryb2tlQ29sb3IiOiIjMzg5NmZmIiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjEsImlkIjoib3JiMDAifSx7InR5cGUiOiJlbGxpcHNlIiwieCI6MTUsInkiOjE1LCJ3aWR0aCI6NTIsImhlaWdodCI6NTIsInN0cm9rZUNvbG9yIjoiIzM4OTZmZiIsInN0cm9rZVdpZHRoIjo1LCJzZWVkIjoyLCJpZCI6Im9yYjAxIn0seyJ0eXBlIjoiZWxsaXBzZSIsIngiOjEyNSwieSI6MCwid2lkdGgiOjgyLCJoZWlnaHQiOjgyLCJzdHJva2VDb2xvciI6IiNmZjNiNTEiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MywiaWQiOiJvcmIxMCJ9LHsidHlwZSI6ImVsbGlwc2UiLCJ4IjoxNDAsInkiOjE1LCJ3aWR0aCI6NTIsImhlaWdodCI6NTIsInN0cm9rZUNvbG9yIjoiI2ZmM2I1MSIsInN0cm9rZVdpZHRoIjo1LCJzZWVkIjo0LCJpZCI6Im9yYjExIn0seyJ0eXBlIjoiZWxsaXBzZSIsIngiOjI1MCwieSI6MCwid2lkdGgiOjgyLCJoZWlnaHQiOjgyLCJzdHJva2VDb2xvciI6IiNhYzYyZmYiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6NSwiaWQiOiJvcmIyMCJ9LHsidHlwZSI6ImVsbGlwc2UiLCJ4IjoyNjUsInkiOjE1LCJ3aWR0aCI6NTIsImhlaWdodCI6NTIsInN0cm9rZUNvbG9yIjoiI2FjNjJmZiIsInN0cm9rZVdpZHRoIjo1LCJzZWVkIjo2LCJpZCI6Im9yYjIxIn1dLCJhcHBTdGF0ZSI6eyJuYW1lIjoianVqdXRzdSJ9LCJmaWxlcyI6e319)

1. 用蓝色画出向内汇聚的轨迹。
2. 红色向外扩散，紫色留在相交处。

> [!CAUTION]
> 光晕画得太亮会盖住中心的线条。

<!-- /fold -->

<u>哪个镜头最长？</u> <u data-blank="街口">＿＿＿＿</u>

```input
街口
```

> [!IMPORTANT]
> 最后一格里，长椅上还留着那把伞。

<details>
<summary>题记</summary>
<p><ruby>五条悟<rt>ごじょう さとる</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[^rain]: 以《咒术回战》为灵感写成的虚构手记。作品官网 https://jujutsukaisen.jp/
