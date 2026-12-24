---
篇章: 那美克星决战篇
手记: 那美克星的最后五分钟
---

# 金色觉醒

> 那一刻，悟饭第一次听见父亲用那么陌生的声音，叫他快走。

天空换了颜色
------------------

湖水一点点离开地面。石子、碎土、折断的草茎，都停在悟空肩膀的高度。没有人去看探测器。克林刚才站过的地方，**风把一小圈尘土吹散了**。

### 最后的撤离

- [x] 确认比克还能呼吸
- [x] 带他离开战场，不要回头
- [ ] 给爸爸留一个回家的位置

![那美克星的天际线](./featured/namek-awakening.svg "那美克星的最后五分钟")

*神龙现身*　七颗龙珠把湖边的草照成了橙色。白昼突然熄灭，波仑伽从光柱里探出身来。丹迪仰起头，认真地把每一个愿望说清楚。[^signals]

#### 最后形态

弗利萨落在石头上，脚下连灰尘都没有扬起来。先前那些庞大的身影消失了，眼前这个安静的对手，才真正让人喘不过气。

**举起双手**

>>>
悟空把两只手伸向天空。水面升起一点蓝光，接着是第二点、第三点。连那些叫不出名字的小树，也借给了他一点力气。
>>>

##### 金色觉醒

克林最后的呼喊还没散尽。雷声从很远的地方滚过来，黑发在一阵阵气浪中亮起金色。传说第一次有了一张朋友的脸。

---

###### 星球倒数

地表裂开了。两个身影隔着炽热的峡谷对望。对于正在离开这颗星球的人，每一秒都长得足够把一个名字念上好几遍。

<!-- fold -->

**夹在末页的纸条**

    湖心  →  林地  →  山崖  →  海岛

~~五分钟~~ → ==等爸爸回来==

<!-- /fold -->

**手记：**悟饭记得那片湖最后映出的颜色。

- [光点记录](#namek-awakening)
- [手绘][Namek]

<a name="namek-awakening"></a>

<!-- table-layout: col-widths="1:104" -->

| 地点 | 光点记录 | 次序 |
| :--- | ---: | :---: |
| 湖心 | 3 | 1 |
| 林地 | 5 | 2 |
| 山崖 | 8 | 3 |
| 海岛 | 13 | 4 |

> [!NOTE]
> 从湖面看，更容易分清光点。

合计　`signals`　$N$

$$
N = 3 + 5 + 8 + 13 = 29
$$

```yaml title="那美克星的最后五分钟" {3-5} max-lines=5
log: Namek
signals:
  湖心: 3
  林地: 5
  山崖: 8
  海岛: 13
total: 29
```

> [!WARNING]
> 地面快要裂开了。

<!-- tabs -->

### | 行迹

```mermaid
flowchart LR
  A[湖心] --> B[林地] --> C[山崖] --> D[海岛]
```

### | 光点记录

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      { "x": "湖心", "y": 3 },
      { "x": "林地", "y": 5 },
      { "x": "山崖", "y": 8 },
      { "x": "海岛", "y": 13 }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#b53c12",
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
      "title": "光点记录",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | 岔路

```flowchart
st=>start: 湖心
fork=>condition: 还有气息吗?
left=>operation: 带上比克
right=>operation: 再听一次
st->fork
fork(yes)->left
fork(no)->right
```

### | 对话

```sequence
悟饭->比克: 听得见吗?
比克-->悟饭: 快走
```

````markdown title="PlantUML"
```plantuml
@startuml
悟饭 -> 比克: 听得见吗?
比克 --> 悟饭: 快走
@enduml
```
````

<!-- /tabs -->

<a name="namek-awakening-sketch"></a>

<!-- fold open -->

**手绘 · 龙珠**

<!-- drawing-layout: width="280" -->

![龙珠](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjE2NiwieSI6NTMsIndpZHRoIjo5MiwiaGVpZ2h0Ijo5MiwicG9pbnRzIjpbWzAsMF0sWy0yLDEyXSxbLTYsMjNdLFstMTMsMzNdLFstMjMsNDBdLFstMzQsNDRdLFstNDYsNDZdLFstNTgsNDRdLFstNjksNDBdLFstNzksMzNdLFstODYsMjNdLFstOTAsMTJdLFstOTIsMF0sWy05MCwtMTJdLFstODYsLTIzXSxbLTc5LC0zM10sWy02OSwtNDBdLFstNTgsLTQ0XSxbLTQ2LC00Nl0sWy0zNCwtNDRdLFstMjMsLTQwXSxbLTEzLC0zM10sWy02LC0yM10sWy0yLC0xMl0sWzAsMF1dLCJzdHJva2VDb2xvciI6IiNiNTNjMTIiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MTd9LHsidHlwZSI6ImxpbmUiLCJ4IjoxMDgsInkiOjMwLCJ3aWR0aCI6MTksImhlaWdodCI6MTgsInBvaW50cyI6W1swLDBdLFsyLDddLFsxMCw3XSxbNCwxMV0sWzYsMThdLFswLDE0XSxbLTYsMThdLFstNCwxMV0sWy0xMCw3XSxbLTIsN10sWzAsMF1dLCJzdHJva2VDb2xvciI6IiMwOTZlNjQiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MTh9LHsidHlwZSI6ImxpbmUiLCJ4IjoxMzIsInkiOjMwLCJ3aWR0aCI6MTksImhlaWdodCI6MTgsInBvaW50cyI6W1swLDBdLFsyLDddLFsxMCw3XSxbNCwxMV0sWzYsMThdLFswLDE0XSxbLTYsMThdLFstNCwxMV0sWy0xMCw3XSxbLTIsN10sWzAsMF1dLCJzdHJva2VDb2xvciI6IiMwOTZlNjQiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MTl9LHsidHlwZSI6ImxpbmUiLCJ4IjoxMDgsInkiOjU1LCJ3aWR0aCI6MTksImhlaWdodCI6MTgsInBvaW50cyI6W1swLDBdLFsyLDddLFsxMCw3XSxbNCwxMV0sWzYsMThdLFswLDE0XSxbLTYsMThdLFstNCwxMV0sWy0xMCw3XSxbLTIsN10sWzAsMF1dLCJzdHJva2VDb2xvciI6IiMwOTZlNjQiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjB9LHsidHlwZSI6ImxpbmUiLCJ4IjoxMzIsInkiOjU1LCJ3aWR0aCI6MTksImhlaWdodCI6MTgsInBvaW50cyI6W1swLDBdLFsyLDddLFsxMCw3XSxbNCwxMV0sWzYsMThdLFswLDE0XSxbLTYsMThdLFstNCwxMV0sWy0xMCw3XSxbLTIsN10sWzAsMF1dLCJzdHJva2VDb2xvciI6IiMwOTZlNjQiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjF9XSwiYXBwU3RhdGUiOnsibmFtZSI6Im5hbWVrLWF3YWtlbmluZyIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjZWRmNGRiIn19)

1. 先用铅笔勾出轮廓。
2. 再用彩笔标出龙珠。

> [!TIP]
> 沿着第一笔画，最后再补上细节。

<!-- /fold -->

> [!CAUTION]
> 别往熔岩的方向飞。

[-五分钟-] {+等爸爸回来+}

<u>黑发变成了什么颜色？</u> <u data-blank="金色">＿＿＿＿</u>

```input
金色
```

> [!IMPORTANT]
> 飞船上还给爸爸留着一个位置。

<details>
<summary>那美克星的最后五分钟</summary>
<p><ruby>気<rt>き</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[Namek]: #namek-awakening-sketch "手绘"

[^signals]: 排版参考 https://commonmark.org/help/
