---
地点: 魔兵天界
记录人: 桃乐丝
---

# 西风魔女

风从指间来
----------------------

钟声敲到第七下，桃乐丝才从塔尖起身。她把**西风魔帚**往脚下一送，整条长街的灯火就落到了身后。

一枚陌生的 `ÄRM` 正在云层里发光。她压低帽尖，朝那道光追了过去。

> 风向变了。正好，今晚我也想绕个远。

### 出门之前

- [x] 系紧魔帚上的蓝绳
- [ ] 找到发光的戒指

## 雨里的脚印

第一滴雨落在帽尖上，第二滴却停在了半空。桃乐丝伸出手指，顺着雨珠画了一个圈。

==一双金色的眼睛==在圆环深处睁开。雨犬托托抖了抖长毛，替她嗅出了藏在雾里的那条路。

<!-- table-layout: col-widths="1:110" -->

| 地点 | 线索 | 去向 |
| :--- | :--- | :--- |
| 钟楼 | 蓝绳 | 西边 |
| 石桥 | 水印 | 桥下 |
| 城门 | 金光 | 夹缝 |

## 藏在夜色里的门

托托把鼻子贴到城墙上。桃乐丝摸到一颗冰凉的蓝珠，轻轻一拉，石头里竟然露出一条星河。

#### 散落的戒指

- 托托用尾巴挡住了两枚。
- 其余的落在魔帚的草束里。[^map]

>>>
最后一枚在谁手里？桃乐丝低头一看，它已经戴在了她的小指上。
>>>

**手记：**四次搜寻共找回这些戒指。

> [!NOTE]
> 同一枚戒指只记一次。

$$
2 + 3 + 5 + 7 = 17
$$

> [!TIP]
> 迎着月光看戒指内侧的刻字。

<!-- fold -->

**追踪路线**

    钟楼 ── 石桥 ── 城门

<!-- /fold -->

```yaml title="收集手记" {3-4} max-lines=5
unit: rings
trips:
  - 2
  - 3
  - 5
  - 7
```

> [!WARNING]
> 合上拉链前，先把手指收回来。

<!-- tabs -->

### | 路线

```mermaid
flowchart LR
  A[钟楼] --> B[石桥] --> C[城门]
```

### | 数量

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": { "values": [{ "trip": 1, "rings": 2 }, { "trip": 2, "rings": 3 }, { "trip": 3, "rings": 5 }, { "trip": 4, "rings": 7 }] },
  "mark": { "type": "bar", "color": "#ea8db8" },
  "encoding": {
    "x": { "field": "trip", "type": "ordinal" },
    "y": { "field": "rings", "type": "quantitative" }
  }
}
```

### | 搜寻

```flowchart
st=>start: 托托
cond=>condition: 有气味吗
open=>operation: 继续追踪
done=>end: 回家
st->cond
cond(yes)->open->done
cond(no)->done
```

### | 对话

```sequence
桃乐丝->托托: 找到了吗？
托托->桃乐丝: 汪！
```

````markdown title="PlantUML"
```plantuml
@startuml
Dorothy -> Toto: Ready?
Toto -> Dorothy: Woof!
@enduml
```
````

<!-- /tabs -->

##### 准备返航

1. 清点戒指。
2. 拉好次元拉链。

~~赶路~~　[-独行-] {+结伴回家+}

<!-- fold open -->

**蓝珠指环**

<!-- drawing-layout: width="280" -->

![戒指草图](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJhcHBTdGF0ZSI6eyJuYW1lIjoiZG9yb3RoeSIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjMTAxMjI4In0sImZpbGVzIjp7fSwiZWxlbWVudHMiOlt7ImlkIjoiYmFuZCIsIngiOjQwLCJ5IjozNywid2lkdGgiOjc4LCJoZWlnaHQiOjc4LCJzdHJva2VDb2xvciI6IiNmN2Q1OWEiLCJiYWNrZ3JvdW5kQ29sb3IiOiJ0cmFuc3BhcmVudCIsInR5cGUiOiJlbGxpcHNlIiwiYW5nbGUiOjAsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjMsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjAsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJyb3VuZG5lc3MiOm51bGwsInNlZWQiOjEsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6MSwiaXNEZWxldGVkIjpmYWxzZSwiYm91bmRFbGVtZW50cyI6bnVsbCwidXBkYXRlZCI6MSwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6InN0b25lIiwieCI6NjAsInkiOjEzLCJ3aWR0aCI6MzgsImhlaWdodCI6MzgsInN0cm9rZUNvbG9yIjoiI2ZmZDY5MyIsImJhY2tncm91bmRDb2xvciI6IiM0NTU0YWUiLCJ0eXBlIjoiZWxsaXBzZSIsImFuZ2xlIjowLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjozLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsImdyb3VwSWRzIjpbXSwiZnJhbWVJZCI6bnVsbCwicm91bmRuZXNzIjpudWxsLCJzZWVkIjoyLCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjIsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJnbGludCIsIngiOjY4LCJ5IjoyMCwid2lkdGgiOjEwLCJoZWlnaHQiOjEwLCJzdHJva2VDb2xvciI6IiNmZmZmZmYiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjZmZmZmZmIiwidHlwZSI6ImVsbGlwc2UiLCJhbmdsZSI6MCwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Mywic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MCwib3BhY2l0eSI6MTAwLCJncm91cElkcyI6W10sImZyYW1lSWQiOm51bGwsInJvdW5kbmVzcyI6bnVsbCwic2VlZCI6MywidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjozLCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJ1cGRhdGVkIjoxLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfV19)

> [!CAUTION]
> 别把蓝珠和辫子上的珠子弄混了。

<!-- /fold -->

<u>一共找回多少枚戒指？</u> <u data-blank="17">＿＿</u>

```input
17
```

> [!IMPORTANT]
> 回去时给托托带块点心。

---

## 月下归途

月亮还挂在塔尖，长街最后一盏灯也熄了。桃乐丝收起魔帚，和托托一起走完最后一段路。

![月下举戒](./featured/dorothy.svg "Dorothy")

###### 寄给明天的风

她把一缕西风藏进戒指，留着明早吹开窗。

<details>
<summary>书签</summary>
<p><ruby>桃乐丝<rt>ドロシー</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[^map]: 本篇为主题预览创作的故事。Markdown 语法参考 https://commonmark.org/help/
