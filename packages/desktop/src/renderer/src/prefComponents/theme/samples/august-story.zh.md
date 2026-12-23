---
日期: 1999-08-01
天气: 雪，晴，极光
---

# 八月物语

> 巴士开动了。我趴在后窗拼命挥手，忽然想起，还没教会它写我的名字。

八月一日，晴
------------

夏令营的第二天，山上下起了雪。大家都跑去看天，只有我听见草丛里响了两声。拨开叶子，一台巴掌大的机器亮了起来。屏幕上有一行小字，**正在寻找伙伴**。

一只黄脑袋从我胳膊底下钻出来，打了个很响的喷嚏。它问我，雪是什么味道的。[^snow]

### 夏令营行李清单

- [x] 把哨子和手电筒放在背包最上面
- [x] 给电子表换一颗 `CR2032` 电池
- [ ] 留出一半的面包，等另一位乘客上车

“我叫小禾。*禾苗的禾*。”我用树枝在雪上写了一遍。写到最后一捺，阳光穿过云层，整行字都化了。它急得用两只爪子捂住那摊水。

:butterfly:　[收信记录](#august-story)　·　[夏令营拾物箱][lost]

![湖边铁塔与显示着禾字的数码装置](./featured/august-story.svg "八月一日 · 湖畔")

<a name="august-story"></a>

<!-- table-layout: col-widths="1:96" -->

| 时间 | 地点 | 新收到的笔画 | 累计 |
| :--- | :---: | :--- | ---: |
| 08:01 | 营地 | 撇 | 1 |
| 11:17 | 湖边 | 横 | 2 |
| 13:05 | 林间 | 竖 | 3 |
| 16:32 | 铁塔 | 撇、捺 | 5 |

> [!NOTE]
> 林间那一竖停在屏幕中央。我转了半天机器，以为那是一根指北针。

#### 电波穿过森林

山谷里没有路牌。黄脑袋跑在前面，每过一个岔口就回头看看我。有一回我故意躲起来，它找了很久，眼眶都红了。

>>>
“你怎么不喊我的名字？”

“我怕一张嘴，刚才记住的东西就掉出来了。”
>>>

它把爪子摊开。掌心里躺着一小截树枝。

> [!TIP]
> 把哨子轻轻吹两下。第二声停了，再听树林那头的回答。

***接收器的秘密***　它每次只传一笔。营地和湖边各收到 $1$ 笔，树林里又来 \(1\) 笔。到铁塔时，最后 \\(2\\) 笔一起抵达，屏幕才亮满 $`5`$ 格。

$$
S = 1+1+1+2 = 5
$$

<!-- fold -->

**草稿纸上的三个猜想**

    丿   一根弯掉的天线
    千   营地离车站还有一千米
    禾   ……

<!-- /fold -->

```javascript title="八月一日的接收器" {2-4,8} max-lines=6
const packets = [
  ['camp', 1],
  ['lake', 1],
  ['woods', 1],
  ['tower', 2]
]
let strokes = 0
for (const [, count] of packets) strokes += count
if (strokes === 5) console.log('禾')
```

> [!WARNING]
> 别按背面的复位键。今天的记录只有这一份。

<!-- tabs -->

### | 接收路径

```mermaid
flowchart TD
  A[哨声] --> B[铁塔]
  B --> C[接收器]
  C --> D[耳机]
  C --> E[液晶屏]
```

### | 信号记录

```vega-lite
{
  "width": 248,
  "height": 148,
  "data": {
    "values": [
      { "x": "营地", "y": 1 },
      { "x": "湖边", "y": 2 },
      { "x": "林间", "y": 3 },
      { "x": "铁塔", "y": 5 }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#1768b9",
    "cornerRadiusTopLeft": 3,
    "cornerRadiusTopRight": 3
  },
  "encoding": {
    "x": {
      "field": "x",
      "type": "ordinal",
      "title": null,
      "sort": null,
      "axis": {
        "labelAngle": 0
      }
    },
    "y": {
      "field": "y",
      "type": "quantitative",
      "title": "收到的笔画",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | 译码

```flowchart
st=>start: 收到信号
ready=>condition: 五笔齐了吗
a=>operation: 保存名字
b=>operation: 继续收听
st->ready
ready(yes)->a
ready(no)->b
```

### | 联络频道

```sequence
小禾->伙伴: 你听得见吗
伙伴-->小禾: 听得见
小禾->伙伴: 你在写什么
伙伴-->小禾: 等你上车再看
```

````markdown title="PlantUML"
```plantuml
@startuml
小禾 -> 伙伴: 你听得见吗
伙伴 --> 小禾: 听得见
小禾 -> 伙伴: 你在写什么
伙伴 --> 小禾: 等你上车再看
@enduml
```
````

<!-- /tabs -->

##### 另一张车票

回程的巴士到了。司机数完人数，问我旁边的空位还留不留。我说留，手却把车票揉得越来越小。

- 靠窗的位置有一顶被风吹走过的帽子。
- 靠过道的位置有半个面包。
  - 面包上多了两个很小的牙印。

我把日记里的 [-走丢了-] 擦掉，改成 {+它送我到了车站+}。

<!-- fold open -->

**铁塔旁的五笔**

<!-- drawing-layout: width="280" -->

![铁塔旁的五笔](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjMxLCJ5Ijo0LCJ3aWR0aCI6NjYsImhlaWdodCI6MTA4LCJwb2ludHMiOltbMCwwXSxbLTI5LDEwOF0sWzM3LDEwOF0sWzAsMF1dLCJzdHJva2VDb2xvciI6IiMxMTRlODciLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjF9LHsidHlwZSI6ImxpbmUiLCJ4IjoxNSwieSI6NjUsIndpZHRoIjo1OCwiaGVpZ2h0Ijo2MCwicG9pbnRzIjpbWzAsMF0sWzQzLDBdLFstOCwzMV0sWzMzLC0yOV0sWzQsLTI5XSxbNTAsMzFdXSwic3Ryb2tlQ29sb3IiOiIjMTE0ZTg3Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjIyfSx7InR5cGUiOiJsaW5lIiwieCI6OTgsInkiOjYsIndpZHRoIjoxNDAsImhlaWdodCI6MTEwLCJwb2ludHMiOltbMCwwXSxbMCwxMTBdLFsxNDAsMTEwXSxbMTQwLDBdLFswLDBdXSwic3Ryb2tlQ29sb3IiOiIjMTE0ZTg3Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjIzfSx7InR5cGUiOiJsaW5lIiwieCI6MTk4LCJ5IjoyNCwid2lkdGgiOjYwLCJoZWlnaHQiOjE1LCJwb2ludHMiOltbMCwwXSxbLTYwLDE1XV0sInN0cm9rZUNvbG9yIjoiI2U1OGEyNyIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyNH0seyJ0eXBlIjoibGluZSIsIngiOjEyNSwieSI6NTQsIndpZHRoIjo5MiwiaGVpZ2h0IjowLCJwb2ludHMiOltbMCwwXSxbOTIsMF1dLCJzdHJva2VDb2xvciI6IiNlNThhMjciLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjV9LHsidHlwZSI6ImxpbmUiLCJ4IjoxNjgsInkiOjMyLCJ3aWR0aCI6MCwiaGVpZ2h0Ijo3MiwicG9pbnRzIjpbWzAsMF0sWzAsNzJdXSwic3Ryb2tlQ29sb3IiOiIjZTU4YTI3Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjI2fSx7InR5cGUiOiJsaW5lIiwieCI6MTY2LCJ5Ijo1NSwid2lkdGgiOjQ2LCJoZWlnaHQiOjM4LCJwb2ludHMiOltbMCwwXSxbLTE3LDIyXSxbLTQ2LDM4XV0sInN0cm9rZUNvbG9yIjoiI2U1OGEyNyIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyN30seyJ0eXBlIjoibGluZSIsIngiOjE2OCwieSI6NTUsIndpZHRoIjo0NywiaGVpZ2h0IjozNywicG9pbnRzIjpbWzAsMF0sWzI0LDI0XSxbNDcsMzddXSwic3Ryb2tlQ29sb3IiOiIjZTU4YTI3Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjI4fV0sImFwcFN0YXRlIjp7Im5hbWUiOiJhdWd1c3Qtc3RvcnkiLCJ2aWV3QmFja2dyb3VuZENvbG9yIjoiI2UxZjVmZCJ9fQ==)

1. 把接收器举到眼前。
   a. 让屏幕透过山坡那边的光。
   b. 把五笔叠在同一个方格里。
2. 念出树枝在雪地上写过的那个字。

> [!CAUTION]
> 旧液晶屏怕压。合上书包以前，先把它从水壶底下拿出来。

<!-- /fold -->

<u>它在练习哪个字？</u> <u data-blank="禾">＿＿</u>

```input
原来它早就会写了。那是我的名字。
```

> [!IMPORTANT]
> 最后一个数据包的发送时间，就在我们离开铁塔的前两分钟。

---

###### 第二声哨响

车窗外的铁塔退成了一根细线。天还没黑，山脊上就亮起了一条绿色的极光。我按下播放键，那五笔就一笔一笔地出现在玻璃上。最后一捺特别长，像它总舍不得收回去的小尾巴。

开学那天，老师把我叫到讲台边，问八月一日的天气怎么填了~~一个~~三个答案。我还没想好怎么解释，书包里传来一声短哨。

> 我把手伸进口袋，==吹了第二声==。

窗外一只金黄的<ruby>蝶<rt>dié</rt></ruby>落在那张空车票上。它合起翅膀，正好遮住了“单程”两个字。

<a name="august-story-folio"></a>

<details>
<summary>夏令营拾物箱</summary>
<p>一条粉色帽带，一枚哨子。按 <kbd>Esc</kbd> 合上拾物簿。</p>
</details>

[lost]: #august-story-folio "夏令营拾物箱"

[^snow]: 我说雪像没有糖的刨冰。它问明年能不能带糖来。\
    频道 <abbr title="数码世界">DW</abbr>~8~ · 第 1^页^ · \* 山顶营地

    **编目：**营地 https://example.org/august-story · <https://example.org/> · camp@example.org
