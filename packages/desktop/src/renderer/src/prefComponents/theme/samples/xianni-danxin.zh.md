---
series: 仙逆
chapter: 修魔海
---

# 雾海丹心

一炉丹火
----------------

修魔海的雾漫到了洞口。王林问李慕婉，炼一炉**天离丹**，还缺什么？她摊开手，比划出一尊丹炉的模样。

后来他取回了丹炉。洞外的雾聚了又散，洞里多了一盏长明的火。她在炉边翻过一页丹方，抬眼时，恰好撞见他从入定中醒来。

> 那时两人说好的，是等他结丹，便送她回家。

### 三丹归一

海底七千余丈，白骨间最后一缕阴寒之气汇入丹田。三颗寒丹渐渐融成一枚丹胚，离破境只差最后一步。

阵纹的裂痕已经爬到了脚边。李慕婉把手按回阵眼，身后忽然亮起一道==金光==。

![修魔海](./featured/xianni-danxin.svg)

- 一页被丹火燎黄的药方。
- 半截刻完阵纹的玉屑。
- 一本记着归途的手札。[^xianni-danxin]

> [!NOTE]
> 炉底的灰还是温的。

#### 剑破斗龙

斗邪派山门上，万道剑光次第亮起。王林凝聚*极境神识*，赤剑击中阵眼，满山剑光倏然熄灭。

>>>
还记得回去的路吗？

看得见海，就认得路。
>>>

**手记：**回程的路上，炉中还剩几星~~飞灰~~余火。

<!-- table-layout: col-widths="1:96" -->

| 地点 | 余火 | 记事 |
| :--- | ---: | :--- |
| 洞府 | 6 | 开炉 |
| 阵前 | 3 | 守阵 |
| 山门 | 2 | 出剑 |
| 海岸 | 1 | 赠简 |

> [!TIP]
> 逆着翻这几页，便是回洞府的路。

$$
6 - 3 - 2 = 1
$$

<!-- fold -->

**行程**

    洞府 ── 阵前 ── 山门 ── 海岸

<!-- /fold -->

```yaml title="余火" {3-5} max-lines=5
journal: 雾海丹心
embers:
  洞府: 6
  阵前: 3
  山门: 2
  海岸: 1
```

> [!WARNING]
> 海雾合拢之前，记得收起阵旗。

<!-- tabs -->

### | 归途

```mermaid
flowchart LR
  A[洞府] --> B[阵前] --> C[山门] --> D[海岸]
```

### | 余火

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "x": "洞府",
        "y": 6
      },
      {
        "x": "阵前",
        "y": 3
      },
      {
        "x": "山门",
        "y": 2
      },
      {
        "x": "海岸",
        "y": 1
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#75cbbc",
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
      "title": "余火",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | 雾散

```flowchart
st=>start: 洞府
ready=>condition: 雾散了？
hold=>operation: 等待
end=>end: 海岸
st->ready
ready(no)->hold->ready
ready(yes)->end
```

### | 回声

```sequence
A->B: 还记得回去的路吗？
B-->A: 看得见海，就认得路。
```

````markdown title="PlantUML"
```plantuml
@startuml
A->B: 还记得回去的路吗？
B-->A: 看得见海，就认得路。
@enduml
```
````

<!-- /tabs -->

##### 赠简还血

到了分别的地方，李慕婉把一枚**青龙玉简**递了过去。她从斗龙大阵里悟出的变化，一道一道，都刻在了这方寸之间。

王林摊开手。多年前收下的那滴魂血，如今裹着一丝赤红的神识，轻轻落回她的眉心。

- [x] 封好最后一瓶天离丹
- [x] 收起阵旗
- [ ] 回头再看一眼

页边批注　[-别离-] {+归期+}

<!-- fold open -->

**海上落日**

<!-- drawing-layout: width="280" -->

![雾海](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3sidHlwZSI6ImxpbmUiLCJ4IjoxMiwieSI6MTE4LCJ3aWR0aCI6MjY4LCJoZWlnaHQiOjc1LCJwb2ludHMiOltbMCwwXSxbMzQsLTMwXSxbNTQsLTE1XSxbODIsLTY3XSxbMTEwLC0xOV0sWzE0MSwtMzFdLFsxNzYsLTE1XSxbMjAzLC03NV0sWzIzOSwtMThdLFsyNjgsMF1dLCJzdHJva2VDb2xvciI6IiM4Y2RkZDEiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6NDF9LHsidHlwZSI6ImVsbGlwc2UiLCJ4IjoxMjgsInkiOjMxLCJ3aWR0aCI6MzUsImhlaWdodCI6MzUsInN0cm9rZUNvbG9yIjoiI2ZmZDQ5MyIsImJhY2tncm91bmRDb2xvciI6IiNlNTlhNGIiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInNlZWQiOjQyfSx7InR5cGUiOiJsaW5lIiwieCI6ODIsInkiOjExOSwid2lkdGgiOjE1MiwiaGVpZ2h0IjoxNCwicG9pbnRzIjpbWzAsMF0sWzgzLDBdLFs0Niw3XSxbMTUyLDE0XV0sInN0cm9rZUNvbG9yIjoiI2Q1YWM3MyIsInNlZWQiOjQzfV0sImFwcFN0YXRlIjp7Im5hbWUiOiJ4aWFubmktZGFueGluIiwidmlld0JhY2tncm91bmRDb2xvciI6IiMwNzFhMjQifX0=)

1. 沿着山脊勾出远处的峰峦。
2. 在峰间画下最后一点日光。

> [!CAUTION]
> 最后一行墨还没干。

<!-- /fold -->

<u>玉简里刻着什么？</u> <u data-blank="青龙">＿＿</u>

```input
青龙
```

> [!IMPORTANT]
> 只要玉简在，护阵便随身而行。

---

###### 雾散之后

王林走出很远，才发现手心里还攥着那枚玉简。掌纹之间，青龙的鳞片印得清清楚楚。

<details>
<summary>雾海丹心</summary>
<p><ruby>仙逆<rt>Xiān Nì</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[^xianni-danxin]: 更多排版示例见 https://commonmark.org/help/
