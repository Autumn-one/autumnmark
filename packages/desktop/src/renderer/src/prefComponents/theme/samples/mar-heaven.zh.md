---
地点: 魔兵天界
记录人: 虎水银太
---

# 魔兵传奇

通往童话世界的门
----------------

又一次从梦里醒来时，银太已经记得城堡的每一扇窗。可这天早上，讲台前真的出现了一扇门。粉笔灰在阳光下打了个旋。他闻到了青草的气味，还听见远处隐约的钟声。

> 铃声还没响，银太就跨了过去。那边的风，比梦里还要大。

### 口袋里的东西

- [x] 一支削短的铅笔
- [ ] 一张还没画完的地图

## 会说话的魔兵

山洞里传来一声咳嗽。石台上，一颗长着八字胡的银球瞪着他。银太伸手提起那条锁链，**百宝**立刻抗议起来，说应该对一位绅士客气些。银太愣了半晌，低头跟那颗球道了歉。

把魔石嵌进剑球，想象便有了形状。第一颗魔石化作铁锤与短剑，第二颗却变出了一串==粉红色的泡泡==。

<!-- table-layout: col-widths="1:110" -->

| 魔石 | 百宝的形态 | 作战笔记 |
| :--- | :--- | :--- |
| 第一颗 | 铁锤与短剑 | 贴近对手再迎击 |
| 第二颗 | 泡泡发射器 | 绕开盾牌 |
| 第三颗 | 石翼魔 | 召唤时请伙伴掩护 |

## 棋盘上的对手

对面的黑骑士向前迈了一步。银太蹲下来，在沙地上画出一张棋盘，用捡来的石子标出队友的位置。百宝嫌自己那颗太小，又往前滚了两格。

#### 泡泡的落点

- 第一串撞上了盾牌。
- 第二串绕到了背后。[^map]

>>>
第三串呢？百宝往天上一指，银太的帽子正挂在树梢上。
>>>

**手记：**四轮练习一共发射了这么多颗泡泡。

> [!NOTE]
> 同时破掉的两个也要分开算。

$$
2 + 3 + 5 + 7 = 17
$$

> [!TIP]
> 顺着风，泡泡能转弯。

<!-- fold -->

**练习路线**

    营地 ── 森林 ── 石桥 ── 棋盘

<!-- /fold -->

```yaml title="练习笔记" {3-4} max-lines=5
unit: bubbles
rounds:
  - 2
  - 3
  - 5
  - 7
```

> [!WARNING]
> 试射前把帽子收好。

<!-- tabs -->

### | 路线

```mermaid
flowchart LR
  A[营地] --> B[石桥] --> C[棋盘]
```

### | 数量

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "round": 1,
        "bubbles": 2
      },
      {
        "round": 2,
        "bubbles": 3
      },
      {
        "round": 3,
        "bubbles": 5
      },
      {
        "round": 4,
        "bubbles": 7
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#28508a"
  },
  "encoding": {
    "x": {
      "field": "round",
      "type": "ordinal"
    },
    "y": {
      "field": "bubbles",
      "type": "quantitative"
    }
  }
}
```

### | 选招

```flowchart
st=>start: 百宝
cond=>condition: 有盾牌吗
open=>operation: 放出泡泡
done=>end: 突破
st->cond
cond(yes)->open->done
cond(no)->done
```

### | 对话

```sequence
银太->百宝: 帽子呢？
百宝->银太: 抬头看。
```

````markdown title="PlantUML"
```plantuml
@startuml
Ginta -> Babbo: Ready?
Babbo -> Ginta: Always!
@enduml
```
````

<!-- /tabs -->

##### 整理行囊

1. 取回帽子。
2. 把魔石收进皮袋。

~~独行~~　[-一个人-] {+一起走+}

<!-- fold open -->

**三颗魔石**

<!-- drawing-layout: width="280" -->

![魔石草图](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJzdG9uZS0wIiwidHlwZSI6ImRpYW1vbmQiLCJ4IjowLCJ5IjoxNSwid2lkdGgiOjUwLCJoZWlnaHQiOjY4LCJhbmdsZSI6MCwic3Ryb2tlQ29sb3IiOiIjMTczOTZiIiwiYmFja2dyb3VuZENvbG9yIjoiI2UyNGIzNSIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjAsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJyb3VuZG5lc3MiOm51bGwsInNlZWQiOjIxLCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjQzLCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoic3RvbmUtMSIsInR5cGUiOiJkaWFtb25kIiwieCI6NjQsInkiOjAsIndpZHRoIjo1MCwiaGVpZ2h0Ijo2OCwiYW5nbGUiOjAsInN0cm9rZUNvbG9yIjoiIzE3Mzk2YiIsImJhY2tncm91bmRDb2xvciI6IiNmZmMyNGEiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsImdyb3VwSWRzIjpbXSwicm91bmRuZXNzIjpudWxsLCJzZWVkIjoyMiwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo0NCwiaXNEZWxldGVkIjpmYWxzZSwiYm91bmRFbGVtZW50cyI6bnVsbCwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6InN0b25lLTIiLCJ0eXBlIjoiZGlhbW9uZCIsIngiOjEyOCwieSI6MTUsIndpZHRoIjo1MCwiaGVpZ2h0Ijo2OCwiYW5nbGUiOjAsInN0cm9rZUNvbG9yIjoiIzE3Mzk2YiIsImJhY2tncm91bmRDb2xvciI6IiMxODhhZGUiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsImdyb3VwSWRzIjpbXSwicm91bmRuZXNzIjpudWxsLCJzZWVkIjoyMywidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo0NSwiaXNEZWxldGVkIjpmYWxzZSwiYm91bmRFbGVtZW50cyI6bnVsbCwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZX1dLCJhcHBTdGF0ZSI6eyJuYW1lIjoibWFyLWhlYXZlbiIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjZmZmY2YzIn0sImZpbGVzIjp7fX0=)

> [!CAUTION]
> 最小的那颗会从袋口滚出去。

<!-- /fold -->

<u>一共发射了多少颗泡泡？</u> <u data-blank="17">＿＿</u>

```input
17
```

> [!IMPORTANT]
> 明天出发前，记得向伙伴们道谢。

---

## 雪落在王冠上

天亮时，火堆旁多了几朵冰花。银太把它们画在手记的末页，留出空白，等伙伴们来签名。

![飞翼徽记](./featured/mar-heaven.svg "MÄR Heaven")

###### 留给明天的一页

百宝在纸上滚了一圈。银太拿起铅笔，在那个圆下面补了一撇八字胡。

<details>
<summary>书签</summary>
<p><ruby>銀太<rt>ギンタ</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[^map]: 本篇为主题预览创作的冒险手记。Markdown 语法参考 https://commonmark.org/help/
