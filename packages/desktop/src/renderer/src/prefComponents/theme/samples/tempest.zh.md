---
地点: 海岸
时间: 风暴来临前
---

# 绝园的暴风雨

孤岛的来信
------------

潮水退去时，沙滩上多了一只玻璃瓶。瓶里的纸条被海水浸湿了一角，署名却依然清晰。写信的人叫**锁部叶风**，她说，自己被困在一座无人岛上。

> 隔着一片海，我们听见的，也许并不是同一刻的潮声。

真广把木偶举到耳边。先是一阵沙沙声，像有人在很远的地方翻动书页。接着，一个少女的声音穿过了海风。

### 潮汐笔记

- [x] 把瓶里的纸条晾干。
- [ ] 记下下一次退潮的时间。

## 黑铁色的蝶群

吉野走出墓园时，一只蝴蝶落在他的袖口。它扇了两下翅膀，忽然变得很重。再抬头时，整条街都安静了下来。

电线杆上，数不清的蝶翼在夕阳里泛着暗光。那些被风吹落的黑色碎片，敲在柏油路面上，发出金属特有的脆响。

## 两棵树的逻辑

如果世界是一座舞台，谁写好了我们的台词？吉野在笔记本上画了两棵树，把其中一棵倒了过来。

<!-- table-layout: col-widths="1:120" -->

| 树 | 力量 | 笔记里的意象 |
| :--- | :--- | :--- |
| 始源之树 | 守护与秩序 | 供物、枝芽、结界 |
| 绝园之树 | 破坏 | 果实、断链、刀刃 |

#### 海上的回声

- 海岸的钟声
- 无人岛的潮声
- 木偶的回答[^tide]

>>>
纸页合拢，两棵树的根恰好碰在了一起。
>>>

**手记：**叶风让我们数一数==两道浪之间的间隔==。

> [!NOTE]
> 从听见第一道浪开始计时。

$$
(6 + 8 + 7 + 11) / 4 = 8
$$

> [!TIP]
> 比较海岸两端的记录。

<!-- fold -->

**漂流路线**

    孤岛 ── 洋流 ── 海岸

<!-- /fold -->

```yaml title="潮声" {3-4} max-lines=5
unit: seconds
intervals:
  - 6
  - 8
  - 7
  - 11
```

> [!WARNING]
> 风开始变了，收起纸笔。

<!-- tabs -->

### | 路线

```mermaid
flowchart LR
  A[孤岛] --> B[洋流]
  B --> C[海岸]
```

### | 潮汐

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {"wave": 1, "seconds": 6},
      {"wave": 2, "seconds": 8},
      {"wave": 3, "seconds": 7},
      {"wave": 4, "seconds": 11}
    ]
  },
  "mark": {"type": "bar", "color": "#e47860"},
  "encoding": {
    "x": {"field": "wave", "type": "ordinal"},
    "y": {"field": "seconds", "type": "quantitative"}
  }
}
```

### | 信号

```flowchart
st=>start: 木偶
cond=>condition: 听见了吗
open=>operation: 靠近海岸
done=>end: 回答
st->cond
cond(no)->open->done
cond(yes)->done
```

### | 对话

```sequence
叶风->真广: 听得见吗？
真广->叶风: 听见了。
```

````markdown title="PlantUML"
```plantuml
@startuml
Hakaze -> Mahiro: Can you hear me?
Mahiro -> Hakaze: Yes.
@enduml
```
````

<!-- /tabs -->

##### 回信

1. 把信纸卷起来。
2. 塞紧瓶口。

~~收件人~~　[-孤岛-] {+叶风+}

<!-- fold open -->

**海浪**

<!-- drawing-layout: width="280" -->

![海浪](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJ3YXZlLTAiLCJ0eXBlIjoibGluZSIsIngiOjEyLCJ5IjozNSwid2lkdGgiOjIxMiwiaGVpZ2h0IjoyMywiYW5nbGUiOjAsInN0cm9rZUNvbG9yIjoiI2VmODE1ZiIsImJhY2tncm91bmRDb2xvciI6InRyYW5zcGFyZW50IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJncm91cElkcyI6W10sInNlZWQiOjI1NSwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjoxLCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJ1cGRhdGVkIjoxLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlLCJwb2ludHMiOltbMCwwXSxbMjgsLTEwXSxbNjAsMTNdLFs5NCwtN10sWzEyOCwxMV0sWzE3MSwtMTBdLFsyMTIsMF1dLCJsYXN0Q29tbWl0dGVkUG9pbnQiOm51bGwsInN0YXJ0QmluZGluZyI6bnVsbCwiZW5kQmluZGluZyI6bnVsbCwic3RhcnRBcnJvd2hlYWQiOm51bGwsImVuZEFycm93aGVhZCI6bnVsbH0seyJpZCI6IndhdmUtMSIsInR5cGUiOiJsaW5lIiwieCI6MTgsInkiOjU1LCJ3aWR0aCI6MjEyLCJoZWlnaHQiOjIzLCJhbmdsZSI6MCwic3Ryb2tlQ29sb3IiOiIjNTg5Y2FhIiwiYmFja2dyb3VuZENvbG9yIjoidHJhbnNwYXJlbnQiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsImdyb3VwSWRzIjpbXSwic2VlZCI6MjU1LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjEsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2UsInBvaW50cyI6W1swLDBdLFsyOCwtMTBdLFs2MCwxM10sWzk0LC03XSxbMTI4LDExXSxbMTcxLC0xMF0sWzIxMiwwXV0sImxhc3RDb21taXR0ZWRQb2ludCI6bnVsbCwic3RhcnRCaW5kaW5nIjpudWxsLCJlbmRCaW5kaW5nIjpudWxsLCJzdGFydEFycm93aGVhZCI6bnVsbCwiZW5kQXJyb3doZWFkIjpudWxsfSx7ImlkIjoid2F2ZS0yIiwidHlwZSI6ImxpbmUiLCJ4IjoyNCwieSI6NzUsIndpZHRoIjoyMTIsImhlaWdodCI6MjMsImFuZ2xlIjowLCJzdHJva2VDb2xvciI6IiMzOTg1YTUiLCJiYWNrZ3JvdW5kQ29sb3IiOiJ0cmFuc3BhcmVudCIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJzZWVkIjoyNTUsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6MSwiaXNEZWxldGVkIjpmYWxzZSwiYm91bmRFbGVtZW50cyI6bnVsbCwidXBkYXRlZCI6MSwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZSwicG9pbnRzIjpbWzAsMF0sWzI4LC0xMF0sWzYwLDEzXSxbOTQsLTddLFsxMjgsMTFdLFsxNzEsLTEwXSxbMjEyLDBdXSwibGFzdENvbW1pdHRlZFBvaW50IjpudWxsLCJzdGFydEJpbmRpbmciOm51bGwsImVuZEJpbmRpbmciOm51bGwsInN0YXJ0QXJyb3doZWFkIjpudWxsLCJlbmRBcnJvd2hlYWQiOm51bGx9XSwiYXBwU3RhdGUiOnsidmlld0JhY2tncm91bmRDb2xvciI6IiNmYWY4ZjIiLCJuYW1lIjoidGVtcGVzdCJ9fQ==)

> [!CAUTION]
> 最后一道浪是凭记忆画的。

<!-- /fold -->

<u>平均间隔是多少秒？</u> <u data-blank="8">＿＿</u>

```input
8
```

> [!IMPORTANT]
> 别忘记回信。

---

## 暴风雨之后

> 如果风停了，就把最后一页留给明天。

![黄昏](./featured/tempest.svg "绯蝶")

###### 窗台上的红叶

书摊开在窗台上，一片红叶落在空白的页边。吉野重新拿起笔，划去了清单上的第一行。

<details>
<summary>书签</summary>
<p><ruby>風<rt>かぜ</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[^tide]: 主题预览原创短篇。Markdown 语法参考 https://commonmark.org/help/
