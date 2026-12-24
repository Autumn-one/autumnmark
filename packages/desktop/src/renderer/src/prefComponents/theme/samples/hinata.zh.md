---
人物: 日向雏田
地点: 木叶隐村
---

# 向阳而立

鸣人趴在地上，抬起头。眼前多了一个熟悉的背影。

风从巨坑里卷起尘土。雏田站在他和佩恩之间，屈起膝，一手收在腰间，一手向前探出。鸣人想伸手拉住她，手背上的黑棒却纹丝不动。

藏了很久的话
----------------

“快走，雏田！”

雏田没有走。她知道自己打不过佩恩，也知道鸣人一定会叫她走。

她说起那个总爱哭、总想放弃的自己。每当她想停下来的时候，抬起头，总能看见**鸣人还在往前走**。说到最后，她轻轻笑了。

> 因为……我最喜欢鸣人君了。

### 这一次，换我来

就在刚才，雏田还站在远处的瓦砾间。透过白眼，她看见了巨坑中央那件红色的披风，看见一根根黑棒落下。

她太熟悉鸣人跌倒的样子了。接下来，他总会用手撑住地面，咬着牙再爬起来。可是这一次，连他的手也被钉住了。

---

#### 柔步双狮拳

鸣人睁大了眼睛。雏田已经冲了出去。

淡蓝色的查克拉裹住双拳，化作两头狮子。她迎着佩恩抬起的手，一脚踏进扬起的尘土里。

##### 那根黑棒

被弹开，又站起来。到了最后，雏田只能一步一步挪向鸣人。她在他伸出的双手前跪下来，==两只手一起握住了那根黑棒。==

###### 同样的忍道

佩恩问她，为什么还不肯放弃。雏田低着头，手指依旧扣紧那根黑棒。她说，自己许下的诺言就一定会做到。这也是她的忍道。

![风越过山脊，一朵向日葵迎着晨光](./featured/hinata.svg "向阳")

---

**分镜手记：**把这段故事画在四格纸上。铅笔先落在鸣人的手背，最后一格，再回到同一个地方。[^hinata]

- 红色留给披风。
- 靛紫色留给逆风扬起的长发。
- 蓝色留到双狮扑出的那一刻。

<!-- table-layout: col-widths="1:120" -->

| 画面 | 景别 | 格宽 |
| :--- | :--- | ---: |
| 凝望 | 特写 | 2 |
| 守护 | 远景 | 4 |
| 告白 | 近景 | 3 |
| 双手 | 特写 | 3 |

> [!NOTE]
> 整页横分十二格。远景占四格，让人看清她横在两人之间的那一步。

>>>
纸上最亮的地方在哪里？

在她眼里，也在她指节上。
>>>

$$
2 + 4 + 3 + 3 = 12
$$

> [!TIP]
> 先用一条浅线定下地平线，再画三个人的位置。

<!-- fold -->

**铅笔底稿**

    瓦砾 ── 坑沿 ── 尘土 ── 红披风

<!-- /fold -->

```yaml title="四格草图" {3-6} max-lines=5
纸张: 米白
格宽:
  凝望: 2
  守护: 4
  告白: 3
  双手: 3
留白: 左侧
```

> [!WARNING]
> 别让坑沿的线穿过眼睛。把它往下移，目光就清楚了。

<!-- tabs -->

### | 顺序

```mermaid
flowchart LR
  A[凝望] --> B[守护] --> C[告白] --> D[双手]
```

### | 格宽

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "panel": "凝望",
        "columns": 2
      },
      {
        "panel": "守护",
        "columns": 4
      },
      {
        "panel": "告白",
        "columns": 3
      },
      {
        "panel": "双手",
        "columns": 3
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#78578e",
    "cornerRadiusTopLeft": 3,
    "cornerRadiusTopRight": 3
  },
  "encoding": {
    "x": {
      "field": "panel",
      "type": "ordinal",
      "title": null,
      "sort": null,
      "axis": {
        "labelAngle": 0
      }
    },
    "y": {
      "field": "columns",
      "type": "quantitative",
      "title": "格宽"
    }
  }
}
```

### | 构图

```flowchart
st=>start: 草稿
clear=>condition: 看得清双手吗
move=>operation: 拉近
end=>end: 上色
st->clear
clear(yes)->end
clear(no)->move->clear
```

### | 对话

```sequence
鸣人->雏田: 快走
雏田-->鸣人: 这次换我来
```

````markdown title="PlantUML"
```plantuml
@startuml
鸣人->雏田: 快走
雏田-->鸣人: 这次换我来
@enduml
```
````

<!-- /tabs -->

- [x] 铺一层淡紫色
- [x] 加深衣褶
- [ ] 等纸干透再擦去铅笔线

页边改稿　~~远去~~　[-松开-] {+握紧+}

<!-- fold open -->

**坑沿与日光**

<!-- drawing-layout: width="280" -->

![山脊上方的日轮](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjAsInkiOjQ1LCJ3aWR0aCI6MjY2LCJoZWlnaHQiOjQwLCJwb2ludHMiOltbMCwwXSxbMzUsOV0sWzk0LDMxXSxbMTI1LDI2XSxbMTc0LDE1XSxbMjMxLC01XSxbMjY2LC05XV0sInN0cm9rZUNvbG9yIjoiIzc0NTc4NCIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoxMTEsImlkIjoiZGF3bjExMSJ9LHsidHlwZSI6ImxpbmUiLCJ4Ijo1LCJ5Ijo2OCwid2lkdGgiOjI1OCwiaGVpZ2h0IjozMiwicG9pbnRzIjpbWzAsMF0sWzQwLDEyXSxbNzgsMjJdLFsxNzAsMTldLFsyMjAsLTJdLFsyNTgsLTEwXV0sInN0cm9rZUNvbG9yIjoiI2E5OTBiNyIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoxMTIsImlkIjoiZGF3bjExMiJ9LHsidHlwZSI6ImxpbmUiLCJ4IjoxMDYsInkiOjI5LCJ3aWR0aCI6NDQsImhlaWdodCI6NDQsInBvaW50cyI6W1swLDBdLFsxLDZdLFszLDExXSxbNiwxNl0sWzExLDE5XSxbMTYsMjFdLFsyMiwyMl0sWzI4LDIxXSxbMzMsMTldLFszOCwxNl0sWzQxLDExXSxbNDMsNl0sWzQ0LDBdLFs0MywtNl0sWzQxLC0xMV0sWzM4LC0xNl0sWzMzLC0xOV0sWzI4LC0yMV0sWzIyLC0yMl0sWzE2LC0yMV0sWzExLC0xOV0sWzYsLTE2XSxbMywtMTFdLFsxLC02XSxbMCwwXV0sInN0cm9rZUNvbG9yIjoiI2M1NzUyMSIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoxMTMsImlkIjoiZGF3bjExMyJ9XSwiYXBwU3RhdGUiOnsibmFtZSI6ImhpbmF0YSJ9LCJmaWxlcyI6e319)

1. 用两道弧线勾出坑沿。
2. 在山脊上方留一圈白。

> [!CAUTION]
> 水彩还湿时，第二笔容易洇进留白。

<!-- /fold -->

<u>哪一格最宽？</u> <u data-blank="守护">＿＿＿＿</u>

```input
守护
```

> [!IMPORTANT]
> 收笔前，把整页放远一点。你还能一眼找到那抹红吗？

<details>
<summary>题记</summary>
<p><ruby>日向雏田<rt>ひゅうが ヒナタ</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[^hinata]: 分镜以《告白》为灵感，格宽为本页设计。动画资料见 https://naruto-official.com/anime/naruto2/list/01_610
