;;;
{"flight": "第 27 航班 · 周五"}
;;;

# 风从海上来

`航邮第 27 号`　南港 → 白塔岛

南港的邮差头一回见到写着**“向上投递”**的信。地址旁画了一支铅笔箭头，箭尖一直伸到邮票里。

<ruby>邮<rt>yóu</rt></ruby> · *第 27 航班 · 周五* · `FLIGHT-27`[^airmail]

:airplane:　[塔梯](#airmail)　·　[海岛投递册][flight]

一封绕远的信
------------------

港口的邮筒漆成天蓝色。每逢周五，水上飞机沿着海岸线飞过，替三个小岛捎去报纸、药品和家书。

![白塔岛的灯塔和一架向海飞去的飞机](./featured/airmail.svg "第 27 航班 · 周五")

> [!NOTE]
> 信封比秤盘轻，里头没有夹照片。

> 退回南港？
>
> > 请再绕一圈。我的爷爷总在最高的地方。

### 九十三级台阶

<a name="airmail"></a>

<!-- table-layout: col-widths="1:96" -->

| 日期 | 经停 | 戳记 |
| :--- | :---: | ---: |
| 五月三 | 南港 | 蓝墨 |
| 五月四 | 避风湾 | 锚形 |
| 五月五 | 灯船 | 盐霜 |
| 五月八 | 白塔 | 半枚 |

一路上有两样东西替小姑娘带了路。

- 塔脚一行退色的蓝漆。
- 玻璃门上半枚红手印。

<!-- fold open -->

**转址联 · 只填蓝格**

[-塔楼-] → {+山脚+}

- [x] 擦干邮戳
- [ ] 补全新址
  - [x] 问到门牌颜色

> [!TIP]
> 新门牌画在船桨上，退潮才看得全。

<!-- /fold -->

#### 收件人已迁

信封上写的是**白塔顶楼**。新来的邮差爬了九十三级台阶，才发现守塔人已经搬去了山脚。

下山时遇到一场急雨。邮差把信藏进制服内袋，敲门时，帽檐还在往下滴水。老人接过信，先用毛巾裹住了邮差的肩膀。

信封上的地址是孙女照着旧照片抄的。那时她还小，只记得爷爷住在==离星星最近的一层==。

>>>
五月三日，蓝墨水。五月五日，灯船上一圈盐霜。

五月八日，半枚红章，另一半盖在了我的大拇指上。
>>>

老人拿出一张~~搬家启事~~，纸角都起了毛。写了好几回，没舍得寄。怕小姑娘一闭上眼睛，看不见海上的光了。

> [!WARNING]
> 玻璃门上映着海，别再往上走了。

**塔楼的投递记录**

<!-- fold -->

**信封背面的日期**

    南港 03  ──  灯船 05  ──  白塔 08

<!-- /fold -->

***飞行簿***　去程 $180$ 千米，静空时速 \(120\) 千米。迎风每小时少飞 \\(20\\) 千米，回程顺风能早到约 $`31`$ 分钟。

$$
\Delta t=60\left(\frac{180}{120-20}-\frac{180}{120+20}\right)\approx30.86\,\mathrm{min}
$$

I.  上行，报纸三卷。
II. 下行，回信一封。

1. 顺着桨柄找门
   a. 蓝门朝海
   b. 白门朝山
2. 敲两下，等收音机的声音小下去。

```json title="Flight 27" {4-7} max-lines=7
{
  "bay": "South",
  "bags": 3,
  "forward": {
    "from": "Tower",
    "to": "Blue door"
  },
  "signature": true,
  "return": "paper boat",
  "keepFlat": true
}
```

<!-- tabs -->

#### | 转投

```flowchart
st=>start: 塔顶
ok=>condition: 有人应门吗
a=>operation: 请签收
b=>operation: 去山脚
st->ok
ok(yes)->a
ok(no)->b
```

#### | 敲门

```sequence
邮差->老人: 是您的信吗
老人-->邮差: 看那箭头
邮差->老人: 她画的
Note over 老人: 雨打屋檐
老人-->邮差: 从小就画
邮差->老人: 回信呢
老人-->邮差: 借我张纸
```

````markdown title="PlantUML"
```plantuml
@startuml
邮差 -> 老人: 是您的信吗
老人 --> 邮差: 看那箭头
邮差 -> 老人: 她画的
note over 老人: 雨打屋檐
老人 --> 邮差: 从小就画
邮差 -> 老人: 回信呢
老人 --> 邮差: 借我张纸
@enduml
```
````

#### | 邮路

```mermaid
flowchart TD
  A[南港] --> B[避风湾]
  B --> C[灯船]
  C --> D[白塔顶楼]
  D --> E[山脚蓝门]
  E -. 回信 .-> A
```

#### | 航段千米

```vega-lite
{
  "width": 200,
  "height": 132,
  "data": {
    "values": [
      {
        "x": "湾",
        "y": 35
      },
      {
        "x": "船",
        "y": 45
      },
      {
        "x": "礁",
        "y": 30
      },
      {
        "x": "岛",
        "y": 70
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#e25746",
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
      "title": "航段千米",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

<!-- /tabs -->

> [!CAUTION]
> 塔顶的铜钟已经裂了，拉绳只会落下一头鸟毛。

##### 折一架纸飞机

老人读完信，沿着旧折痕叠了一遍。机翼下有一行小字，是孙女用蓝铅笔画的航线。

蓝线过了灯塔又拐回来，像一根打了结的鞋带。老人在结上轻轻按了一下。

<!-- drawing-layout: width="280" -->

![塔梯](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjAsInkiOjQ2LCJ3aWR0aCI6MjEwLCJoZWlnaHQiOjcxLCJwb2ludHMiOltbMCwwXSxbMjEwLC00Nl0sWzE3MywyNV0sWzAsMF0sWzEyMCwtM10sWzIxMCwtNDZdXSwic3Ryb2tlQ29sb3IiOiIjMzc1Zjg1Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjE5fSx7InR5cGUiOiJsaW5lIiwieCI6MTIwLCJ5Ijo0Mywid2lkdGgiOjI0LCJoZWlnaHQiOjI5LCJwb2ludHMiOltbMCwwXSxbLTIsMjldLFsyMiw3XV0sInN0cm9rZUNvbG9yIjoiI2UyNTc0NiIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyMH0seyJ0eXBlIjoibGluZSIsIngiOjQsInkiOjg0LCJ3aWR0aCI6ODUsImhlaWdodCI6NiwicG9pbnRzIjpbWzAsMF0sWzEzLC01XSxbMzMsMV0sWzQ5LC01XSxbNjQsMV0sWzg1LC0yXV0sInN0cm9rZUNvbG9yIjoiIzM3NWY4NSIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyMX0seyJ0eXBlIjoibGluZSIsIngiOjE0NiwieSI6OTMsIndpZHRoIjo3NiwiaGVpZ2h0IjoxMCwicG9pbnRzIjpbWzAsMF0sWzM2LC0xMF0sWzY1LC05XSxbNzYsMF1dLCJzdHJva2VDb2xvciI6IiMzNzVmODUiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjJ9LHsidHlwZSI6ImxpbmUiLCJ4IjoxODUsInkiOjgzLCJ3aWR0aCI6MjEsImhlaWdodCI6MzIsInBvaW50cyI6W1swLDBdLFs3LC0zMV0sWzE3LC0zMV0sWzIxLDFdXSwic3Ryb2tlQ29sb3IiOiIjZTI1NzQ2Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjIzfSx7InR5cGUiOiJyZWN0YW5nbGUiLCJ4IjoxOTEsInkiOjQ0LCJ3aWR0aCI6MTQsImhlaWdodCI6OSwic3Ryb2tlQ29sb3IiOiIjZTI1NzQ2Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjI0fSx7InR5cGUiOiJsaW5lIiwieCI6MTc2LCJ5Ijo0NSwid2lkdGgiOjE4LCJoZWlnaHQiOjEwLCJwb2ludHMiOltbMCwwXSxbLTE4LC0xMF1dLCJzdHJva2VDb2xvciI6IiMzNzVmODUiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjV9LHsidHlwZSI6ImxpbmUiLCJ4IjoyMTMsInkiOjQ1LCJ3aWR0aCI6MTUsImhlaWdodCI6OSwicG9pbnRzIjpbWzAsMF0sWzE1LC05XV0sInN0cm9rZUNvbG9yIjoiIzM3NWY4NSIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyNn0seyJ0eXBlIjoidGV4dCIsImZvbnRGYW1pbHkiOjEsInRleHQiOiJGTElHSFQgMjciLCJ4IjotNywieSI6LTQzLCJmb250U2l6ZSI6MTUsIndpZHRoIjo5My4xNDk5OTk5OTk5OTk5OSwiaGVpZ2h0IjoxOC43NSwic3Ryb2tlQ29sb3IiOiIjMzc1Zjg1Iiwic2VlZCI6NTYwfSx7InR5cGUiOiJ0ZXh0IiwiZm9udEZhbWlseSI6MSwidGV4dCI6ImlzbGFuZCIsIngiOjc3LCJ5IjotMjcsImZvbnRTaXplIjoxNiwid2lkdGgiOjY2LjI0LCJoZWlnaHQiOjIwLCJzdHJva2VDb2xvciI6IiNlMjU3NDYiLCJzZWVkIjo1NjB9LHsidHlwZSI6ImFycm93IiwieCI6MTM3LCJ5IjotMTgsIndpZHRoIjo2MCwiaGVpZ2h0IjoxNCwicG9pbnRzIjpbWzAsMF0sWzM5LDRdLFs2MCwxNF1dLCJzdHJva2VDb2xvciI6IiNlMjU3NDYiLCJlbmRBcnJvd2hlYWQiOiJhcnJvdyIsInN0cm9rZVdpZHRoIjoxLCJzZWVkIjo0M31dLCJhcHBTdGF0ZSI6eyJuYW1lIjoiYWlybWFpbCIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjZTFmMmY2In19)

> [!IMPORTANT]
> 回程捎的是一条纸船。请平放。

<u>纸飞机的航线画在何处？</u> <u data-blank="机翼下">＿＿＿＿</u>

```input
船底我也画了一条线。小船翻个身，刚好接上你的航线。
```

---

###### 回程

> 明天有顺风，我把回信折成船。

<a name="airmail-folio"></a>

<details>
<summary>海岛投递册</summary>
<p><abbr title="白塔岛的灯塔和一架向海飞去的飞机">FLIGHT</abbr> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[flight]: #airmail-folio "海岛投递册"

[^airmail]: 岛上的邮袋有两只扣子，一只扣信，另一只扣住风。\
    馆藏 FLIGHT~3~ · 第 3^页^ · \* 已转

    **编目：**馆藏 https://example.org/airmail · <https://example.org/> · flight@example.org
