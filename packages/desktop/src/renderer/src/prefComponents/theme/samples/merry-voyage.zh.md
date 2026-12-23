---
航海日志: 东海寄出的信
收件人: 梅利
---

# 梅利远航

> 梅利，我一直没告诉你。靠岸以后，我也常常梦见甲板在脚下轻轻地晃。

第一张海图
----------

铺开那张旧海图的时候，一粒橘子籽从折缝里滚了出来。纸的边缘被海水泡得发白，只有从 **东海** 出发的那条红线，还跟我们离开村子的早晨一样鲜亮。

还记得吗？那天风把海图吹得直打卷。娜美让我找个东西压住图角。我把剥到一半的橘子放了上去。[^seed]

### 出航前的约定

- [x] 给甲板上的橘子树浇水，把花盆绑紧
- [x] 把 `3` 桶淡水搬进底舱，留一桶给厨房
- [ ] 在海图背面给每位伙伴留一个签名的位置

最后一项一直空着。昨晚我把海图翻了个面，发现早就有人签过了。沿着纸边有一排浅浅的钉印，间距和你船头的木板 *一模一样*。

:anchor:　[发芽的日子](#merry-voyage)　·　[东海邮袋][mail]

![旧海图、红蜡封的信和刚发芽的橘子树](./featured/merry-voyage.svg "东海 · 未寄")

<a name="merry-voyage"></a>

<!-- table-layout: col-widths="1:96" -->

| 周次 | 靠泊处 | 新叶总数 | 见闻 |
| :--- | :---: | ---: | :--- |
| 一 | 旧船坞 | 0 | 泥土鼓起 |
| 二 | 白沙湾 | 2 | 两片嫩叶 |
| 三 | 风车港 | 3 | 第三片朝海 |
| 四 | 灯塔下 | 5 | 有了橘子味 |

> [!NOTE]
> 这粒籽住进了你旧舷窗下那只搪瓷杯。杯底有个小洞，刚好漏水。

#### 船匠的修补簿

船坞里的人说，换一块木板很容易。可要是换下楼梯口的那块，夜里有人偷偷去厨房的时候，谁来替我听见那声 ==吱呀== 呢？

>>>
“要把它刨平吗？”

“留着吧。冰箱要靠它值夜。”
>>>

乌索普在修补簿上划掉了~~异响~~两个字，写上 **警报器**。第二天，山治真的给那块木板多刷了一层清漆。

> [!TIP]
> 沿纸边摸一摸。第三个钉印比别的都深，那是我们第一次自己补船的地方。

***船上的水账***　每桶 $20$ 升，共 \(3\) 桶。厨房领走 \\(1\\) 桶，我们还剩 $`40`$ 升。树苗每天只要半杯。

$$
V = (3-1)\times 20 = 40\,\mathrm{L}
$$

<!-- fold -->

**修补簿的夹页**

    舱门 ── 第一级 ── 吱呀 ── 厨房
                         ↑
                      不准刨平

<!-- /fold -->

```yaml title="东海邮船托运单" {3-5,8} max-lines=6
vessel: Merry
cargo:
  plant: tangerine
  leaves: 5
  container: enamel-cup
mail:
  letters: 1
  address: the-whole-sea
  postage: paid
```

> [!WARNING]
> 杯把上系的是信。提杯子的时候，小心那根细绳。

<!-- tabs -->

### | 投递路线

```mermaid
flowchart TD
  A[旧海图] --> B[信封]
  B --> C[港口]
  C --> D[邮船]
  C --> E[灯塔]
```

### | 果核簿

```vega-lite
{
  "width": 248,
  "height": 148,
  "data": {
    "values": [
      { "x": "第一周", "y": 0 },
      { "x": "第二周", "y": 2 },
      { "x": "第三周", "y": 3 },
      { "x": "第四周", "y": 5 }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#247575",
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
      "title": "新叶数",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | 育苗

```flowchart
st=>start: 看土色
ready=>condition: 表土干了吗
a=>operation: 浇水
b=>operation: 再等一天
st->ready
ready(yes)->a
ready(no)->b
```

### | 港口电台

```sequence
我->灯塔: 收到信了吗
灯塔-->我: 连同一盆小树
我->灯塔: 树上有东西吗
灯塔-->我: 有一封回信
```

````markdown title="PlantUML"
```plantuml
@startuml
我 -> 灯塔: 收到信了吗
灯塔 --> 我: 连同一盆小树
我 -> 灯塔: 树上有东西吗
灯塔 --> 我: 有一封回信
@enduml
```
````

<!-- /tabs -->

##### 寄不出的信

邮差把信封翻来覆去地看。他说，海上投递得有个能靠岸的地方。我报了三个名字。

- 西罗布村外的小码头
- 一头鲸鱼守着的海峡
- 一个连天上都停得下船的港口

他说这三个地方隔得太远，收信人究竟住哪儿？我想了想，在地址栏写下 [-水之都-] {+整片大海+}。

<!-- fold open -->

**信纸边上的小船**

<!-- drawing-layout: width="280" -->

![船舷边的小帆](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjEyLCJ5Ijo4MCwid2lkdGgiOjIwNywiaGVpZ2h0IjoyOSwicG9pbnRzIjpbWzAsMF0sWzIwNywwXSxbMTc3LDI5XSxbMzksMjldLFswLDBdXSwic3Ryb2tlQ29sb3IiOiIjODA1MDJhIiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjIxfSx7InR5cGUiOiJsaW5lIiwieCI6MTEwLCJ5Ijo2LCJ3aWR0aCI6MCwiaGVpZ2h0Ijo3NCwicG9pbnRzIjpbWzAsMF0sWzAsNzRdXSwic3Ryb2tlQ29sb3IiOiIjODA1MDJhIiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjIyfSx7InR5cGUiOiJsaW5lIiwieCI6OTksInkiOjE5LCJ3aWR0aCI6NTEsImhlaWdodCI6NTAsInBvaW50cyI6W1swLDBdLFstNTEsNTBdLFswLDUwXSxbMCwwXV0sInN0cm9rZUNvbG9yIjoiIzgwNTAyYSIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyM30seyJ0eXBlIjoibGluZSIsIngiOjEyMSwieSI6MTQsIndpZHRoIjo2NCwiaGVpZ2h0Ijo1NSwicG9pbnRzIjpbWzAsMF0sWzQ4LDE4XSxbNjQsNTVdLFswLDU1XSxbMCwwXV0sInN0cm9rZUNvbG9yIjoiIzgwNTAyYSIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyNH0seyJ0eXBlIjoibGluZSIsIngiOjIsInkiOjExOSwid2lkdGgiOjIzMywiaGVpZ2h0Ijo5LCJwb2ludHMiOltbMCwwXSxbNDYsLTVdLFs4NywzXSxbMTQwLC0zXSxbMTczLDFdLFsyMzMsLTZdXSwic3Ryb2tlQ29sb3IiOiIjMWI3NDc0Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjI1fV0sImFwcFN0YXRlIjp7Im5hbWUiOiJtZXJyeS12b3lhZ2UiLCJ2aWV3QmFja2dyb3VuZENvbG9yIjoiI2Y4ZWJjOSJ9fQ==)

1. 把信折成一面小帆。
   a. 写过字的那一面朝里。
   b. 用缝船帆剩下的线穿过帆角。
2. 把帆系在杯把上，托邮船送到灯塔。

> [!CAUTION]
> 别把纸帆绑在树苗上。它还经不起海风。

<!-- /fold -->

<u>信封上写了多大的地址？</u> <u data-blank="整片大海">＿＿＿＿</u>

```input
我写了整片大海。
```

> [!IMPORTANT]
> 守塔人说，等第一艘回来的小船捎走一片叶子，就算投递成功。

---

###### 回信

今早，港口电台叫醒了我。守塔人说杯子里多了一片叶子，叶子旁边还多了一封信。一个在灯塔下学造船的小姑娘，把她第一艘小船的图纸寄给了我。

船头画着弯弯的羊角。图纸背面，<ruby>梅利<rt>Merry</rt></ruby>两个字写得歪歪扭扭，下面只有一句话。

> 你们家的楼梯，是第几级会唱歌？

我拿起笔，先在第三级台阶上，画了一枚小小的音符。

<a name="merry-voyage-folio"></a>

<details>
<summary>东海邮袋</summary>
<p>一张船图，一片橘叶，一份修补簿的拓本。按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[mail]: #merry-voyage-folio "东海邮袋"

[^seed]: 那天的橘子很酸。我们每个人都说甜，怕娜美收回去。\
    <abbr title="东海邮船">EB</abbr>~3~ · 第 4^周^ · \* 灯塔

    **编目：**邮袋 https://example.org/merry-voyage · <https://example.org/> · harbor@example.org
