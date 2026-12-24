---
篇章: L 的最后一案 · 沉默篇
手记: 调查总部的最后一页
---

# 雨中钟声

> 录音里只有雨声。我把音量调到最大，还是没能听见他所说的钟。

第十三天
------------------

屏幕的冷光落在一摞卷宗上。调查员在「十三天」旁画了一个问号，把钢笔搁回桌面。如果一条规则恰好能让两个嫌疑人脱罪，**谁最希望我们相信它？**

### 待核实的证物

- [x] 封存直升机上的通话记录
- [x] 对照笔记上的两种字迹
- [ ] 等他回来，问清钟声是从哪里传来的

![录音带与银匙](./featured/rain-bells.svg "调查总部的最后一页")

*记忆回流*　夜神月的手指碰到了那本黑色笔记。直升机仍在上升，玻璃上映出他的脸。几秒钟以前，那双眼睛还在寻找凶手。[^tape]

#### 十三日之疑

纸页翻到最后，留下的规则严密得近乎体贴。L 咬着拇指，没有勾掉嫌疑人的名字。他在新的一页写下了验证的方法。

**天台听雨**

>>>
雨从白衬衫的袖口滴下来。天台上的两个人站得很近，却只有一个人听见钟声。楼下，咖啡杯里的糖已经化完了。
>>>

##### 雷姆的选择

雷姆一直看着海砂。她终于看清了那道选择题，也明白出题的人为何胸有成竹。她握住笔，窗边开始飘起细白的灰。

---

###### 空椅与银匙

监视器还亮着。一把银匙滑落，轻轻撞了一下椅脚。再也没有人蹲在那张椅子上，伸手往苦咖啡里多放一块糖。

<!-- fold -->

**夹在末页的纸条**

    电梯  →  门口  →  天台  →  空椅

~~结案~~ → ==未决==

<!-- /fold -->

**手记：**录音带里的最后一声脆响，来自一把银匙。

- [录音片段](#rain-bells)
- [手绘][rooftop]

<a name="rain-bells"></a>

<!-- table-layout: col-widths="1:104" -->

| 地点 | 录音片段 | 次序 |
| :--- | ---: | :---: |
| 电梯 | 2 | 1 |
| 门口 | 3 | 2 |
| 天台 | 7 | 3 |
| 空椅 | 1 | 4 |

> [!NOTE]
> 雨停的间隙，把回放速度降到一半。

合计　`tape`　$N$

$$
N = 2 + 3 + 7 + 1 = 13
$$

```yaml title="调查总部的最后一页" {3-5} max-lines=5
log: rooftop
tape:
  电梯: 2
  门口: 3
  天台: 7
  空椅: 1
total: 13
```

> [!WARNING]
> 核实之前，不要从名单里划掉任何人。

<!-- tabs -->

### | 行迹

```mermaid
flowchart LR
  A[电梯] --> B[门口] --> C[天台] --> D[空椅]
```

### | 录音片段

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      { "x": "电梯", "y": 2 },
      { "x": "门口", "y": 3 },
      { "x": "天台", "y": 7 },
      { "x": "空椅", "y": 1 }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#f07479",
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
      "title": "录音片段",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | 岔路

```flowchart
st=>start: 电梯
fork=>condition: 有杂音吗?
left=>operation: 标记时段
right=>operation: 继续回放
st->fork
fork(yes)->left
fork(no)->right
```

### | 对话

```sequence
调查员->值班员: 听见钟声了吗?
值班员-->调查员: 只有雨
```

````markdown title="PlantUML"
```plantuml
@startuml
调查员 -> 值班员: 听见钟声了吗?
值班员 --> 调查员: 只有雨
@enduml
```
````

<!-- /tabs -->

<a name="rain-bells-sketch"></a>

<!-- fold open -->

**手绘 · 录音波形**

<!-- drawing-layout: width="280" -->

![录音波形](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjgsInkiOjYwLCJ3aWR0aCI6MjI0LCJoZWlnaHQiOjkwLCJwb2ludHMiOltbMCwwXSxbMjcsMF0sWzM2LC0xNV0sWzQ2LDddLFs1NywtMzFdLFs2OSwyM10sWzgwLC01NF0sWzk1LDM2XSxbMTA5LC05XSxbMTIyLDBdLFsxNDgsMF0sWzE1NiwtMTddLFsxNjIsMTZdLFsxNzIsLTMyXSxbMTgyLDE1XSxbMTkzLDBdLFsyMjQsMF1dLCJzdHJva2VDb2xvciI6IiNmMDc0NzkiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MTd9XSwiYXBwU3RhdGUiOnsibmFtZSI6InJhaW4tYmVsbHMiLCJ2aWV3QmFja2dyb3VuZENvbG9yIjoiIzI0MjIyNSJ9fQ==)

1. 先用铅笔勾出轮廓。
2. 再用彩笔标出录音波形。

> [!TIP]
> 沿着第一笔画，最后再补上细节。

<!-- /fold -->

> [!CAUTION]
> 别覆盖原始录音。

[-结案-] {+未决+}

<u>谁听见了钟声？</u> <u data-blank="L">＿＿＿＿</u>

```input
L
```

> [!IMPORTANT]
> 给最后一位听录音的人留一份副本。

<details>
<summary>调查总部的最后一页</summary>
<p><ruby>鐘<rt>かね</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[rooftop]: #rain-bells-sketch "手绘"

[^tape]: 排版参考 https://commonmark.org/help/
