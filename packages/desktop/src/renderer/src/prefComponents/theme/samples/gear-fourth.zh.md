---
篇章: 德雷斯罗萨
地点: 王之高地
---

# 四档

> 拳头缩进手臂的那一刻，整座城仿佛也跟着屏住了呼吸。

弹跳人
------

路飞咬住手臂，猛地吸了一口气。**武装色霸气**沿肩头爬上胸口，白色蒸汽绕过草帽，打了个卷。脚跟刚碰到石板，他就又弹了起来。

隔着半条街，他听见远处有人在喊自己的名字。鸟笼还在收紧。

### 猿王枪

拳头向后缩了一截，又一截。白色的气环还留在原地，拳头已经到了街的另一头。

#### 大蛇炮

第一拳擦过对手的肩膀，忽然拐了个直角。路飞的拳头还在追。

![折返的拳路](./featured/gear-fourth.svg "大蛇炮")

##### 大猿王枪

广场暗了下来。抬头看，==漆黑的巨拳== 正挡在太阳前面。

---

###### 石板落地以后

鸟笼消失了。街边第一扇窗子打开，接着是一整条街。[^gear]

**航海手记：**把这场战斗画成四格。

- 先留出蒸汽的白。
- 用朱红勾出拳峰。
- 最后一格只画碎石的影子。

<!-- table-layout: col-widths="1:120" -->

| 画面 | 格宽 |
| :--- | ---: |
| 蓄力 | 3 |
| 弹射 | 5 |
| 折返 | 2 |
| 落地 | 2 |

> [!NOTE]
> 把弹射那格画得最宽，给拳头留出距离。

>>>
钟声响了。

这一次，人们听清了每一下。
>>>

$$
3 + 5 + 2 + 2 = 12
$$

> [!TIP]
> 让第一道气环越过格线。

<!-- fold -->

**草稿**

    蓄力 → 弹射 → 折返 → 落地

<!-- /fold -->

```yaml title="分镜" {2-5} max-lines=5
scene: Dressrosa
widths:
  charge: 3
  launch: 5
  turn: 2
  land: 2
ink: vermilion
```

> [!WARNING]
> 速度线别压住手指。

<!-- tabs -->

### | 顺序

```mermaid
flowchart LR
  A[蓄力] --> B[弹射] --> C[折返] --> D[落地]
```

### | 格宽

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "panel": "蓄力",
        "units": 3
      },
      {
        "panel": "弹射",
        "units": 5
      },
      {
        "panel": "折返",
        "units": 2
      },
      {
        "panel": "落地",
        "units": 2
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#e74e35"
  },
  "encoding": {
    "x": {
      "field": "panel",
      "type": "ordinal",
      "sort": null,
      "title": null
    },
    "y": {
      "field": "units",
      "type": "quantitative",
      "title": null
    }
  }
}
```

### | 转向

```flowchart
st=>start: 弹射
hit=>condition: 命中
bend=>operation: 折返
end=>end: 落地
st->hit
hit(yes)->end
hit(no)->bend->hit
```

### | 回声

```sequence
拳头->街道: 砰！
街道-->拳头: 轰隆！
```

````markdown title="PlantUML"
```plantuml
@startuml
拳头 -> 街道: 砰！
@enduml
```
````

<!-- /tabs -->

- [x] 画出肩头的蒸汽
- [x] 加深指节的阴影
- [ ] 在街角补上一扇窗

~~直线~~　[-停下-] {+折返+}

<!-- fold open -->

**大蛇炮的轨迹**

<!-- drawing-layout: width="280" -->

![折线](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3sidHlwZSI6ImxpbmUiLCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjEzMDIsImlzRGVsZXRlZCI6ZmFsc2UsImlkIjoiYXJjIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6NCwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJhbmdsZSI6MCwieCI6NDAsInkiOjI4LCJzdHJva2VDb2xvciI6IiNkZjM4MjkiLCJiYWNrZ3JvdW5kQ29sb3IiOiJ0cmFuc3BhcmVudCIsIndpZHRoIjoyNjAsImhlaWdodCI6ODUsInNlZWQiOjYxMiwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJyb3VuZG5lc3MiOm51bGwsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2UsInBvaW50cyI6W1swLDg1XSxbNjUsMF0sWzEyNiw3MV0sWzE3OSwxNV0sWzIyNSw3MF0sWzI2MCwzNV1dLCJsYXN0Q29tbWl0dGVkUG9pbnQiOm51bGwsInN0YXJ0QmluZGluZyI6bnVsbCwiZW5kQmluZGluZyI6bnVsbCwic3RhcnRBcnJvd2hlYWQiOm51bGwsImVuZEFycm93aGVhZCI6bnVsbH1dLCJhcHBTdGF0ZSI6eyJuYW1lIjoiZ2Vhci1mb3VydGgiLCJ2aWV3QmFja2dyb3VuZENvbG9yIjoiIzE1MTIxNCJ9LCJmaWxlcyI6e319)

1. 在目标前方留出空隙。
2. 在最后一次转向后收笔。

> [!CAUTION]
> 画到第二个弯时，别让折线重合。

<!-- /fold -->

<u>哪一格最宽？</u> <u data-blank="弹射">＿＿＿＿</u>

```input
弹射
```

> [!IMPORTANT]
> 最后一格给天空留一点蓝。

<details>
<summary>题记</summary>
<p><ruby>四档<rt>ギアフォース</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[^gear]: 主题原创短篇，作品资料见 https://one-piece.com/
