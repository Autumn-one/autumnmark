;;;
{"broth": "一乐 · 晨市"}
;;;

# 木叶早安

太阳越过火影岩以前，村里最先醒的是一乐的汤锅。

<ruby>麺<rt>めん</rt></ruby> · *一乐 · 晨市* · `BROTH-03`[^dawn]

清晨五点的订单
------------------

手打把一张皱巴巴的纸压在碗底。昨晚有人预订了三碗面，还特别交代要留出相邻的三个位置。

那张纸是从任务报告上撕下来的，背面有一大片擦掉重写的字。手打把纸翻过来，只认出了最后一行。三个人的名字挤在一处，笔画互相压着，像极了他们第一次一齐钻进门帘的样子。

写到**“挨着”**两个字时，笔尖把纸戳了个洞。手打从洞里望出去，正好看见鸣人站在路口，假装没往这边瞧。

:ramen:　[鱼板](#konoha-dawn)　·　[一乐食帖][broth]

>>>
老板，今天别把我的那碗先端上来。

上回我等不住，等他们来的时候，就只好再叫一碗了。
>>>

<a name="konoha-dawn"></a>

<!-- table-layout: col-widths="1:88" -->

| 座位 | 碗沿 | 特意交代 |
| :--- | :---: | ---: |
| 左 | 蓝线 | 加蛋 |
| 中 | 红圈 | 多葱 |
| 右 | 白瓷 | 等齐 |
| 门边 | 小碟 | 清水 |

> [!NOTE]
> 片数按一只碗算。

### 备料单

- [x] 鱼板切成厚片
- [x] 多煮一颗鸡蛋
- [ ] 等最后一个人掀开门帘再下面

菖蒲说照旧，~~先下面~~。手打摇头，揭起帘子让她看。==那个总坐不住的孩子今天在替人占座。==

![暖帘下冒着热气的三只面碗](./featured/konoha-dawn.svg "一乐 · 晨市")

> 你怎么知道是他们？
>
> > 纸上有一圈汤印。别人家哪有这么宽的碗。

**砧板底下的师徒口诀**

> [!TIP]
> 把鱼板转半圈，让红卷朝客人笑。

***菖蒲分汤***　锅中有 $1.2$ 升汤。先舀 \(300\) 毫升留给晚班，另 \\(3\\) 碗均分余量。每碗刚好 $`300`$ 毫升。

$$
V_{\rm bowl}=\frac{1200-300}{3}=300\,\mathrm{mL}
$$

<!-- fold -->

**三只碗的分量**

    三席   ◎◎◎◎   ◎◎◎◎   ◎◎◎◎

<!-- /fold -->

```yaml title="一乐晨间预订" {4-6,9-10} max-lines=7
party: 3
counter: east
service:
  seats: together
  serve: together
  wait_for: teacher
extra:
  guest: Pakkun
  dish: saucer
  drink: water
  onions: false
```

I.  第一锅汤留给早客。
II. 第二锅汤等任务归来。

> [!WARNING]
> 面一凉就会抱团。

<!-- tabs -->

### | 传菜

```mermaid
flowchart TD
  A[揭帘] --> B{三人到齐}
  B -- 是 --> C[下面]
  B -- 否 --> D[温碗]
  D --> B
  C --> E[撒葱]
  C --> F[门边添水]
```

### | 汤量

```vega-lite
{
  "width": 222,
  "height": 132,
  "data": {
    "values": [
      {
        "x": "左",
        "y": 300
      },
      {
        "x": "中",
        "y": 300
      },
      {
        "x": "右",
        "y": 300
      },
      {
        "x": "门边",
        "y": 0
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#c14e25",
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
      "title": "汤量",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | 火候

```flowchart
st=>start: 备餐
ok=>condition: 客齐了吗
a=>operation: 捞面
b=>operation: 温碗
st->ok
ok(yes)->a
ok(no)->b
```

### | 加面

```sequence
小樱->手打: 还有空位吗
手打-->小樱: 三张凳子
小樱->手打: 还差一位
Note over 手打: 门帘动了
手打-->小樱: 谁呀
小樱->手打: 往下看
手打-->小樱: 添个水碗
```

````markdown title="PlantUML"
```plantuml
@startuml
小樱 -> 手打: 还有空位吗
手打 --> 小樱: 三张凳子
小樱 -> 手打: 还差一位
note over 手打: 门帘动了
手打 --> 小樱: 谁呀
小樱 -> 手打: 往下看
手打 --> 小樱: 添个水碗
@enduml
```
````

<!-- /tabs -->

<!-- fold open -->

**柜台一角**

<!-- drawing-layout: width="280" -->

![鱼板](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjAsInkiOjMxLCJ3aWR0aCI6MTIzLCJoZWlnaHQiOjQyLCJwb2ludHMiOltbMCwwXSxbMzYsNDJdLFs5Miw0Ml0sWzEyMywwXSxbMCwwXV0sInN0cm9rZUNvbG9yIjoiIzc0NTEzNSIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoxOX0seyJ0eXBlIjoibGluZSIsIngiOjgyLCJ5IjozMCwid2lkdGgiOjk0LCJoZWlnaHQiOjM2LCJwb2ludHMiOltbMCwwXSxbOTQsLTMwXSxbMiw2XV0sInN0cm9rZUNvbG9yIjoiI2MxNGUyNSIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyMH0seyJ0eXBlIjoiZWxsaXBzZSIsIngiOjE0NSwieSI6NjAsIndpZHRoIjo0OCwiaGVpZ2h0IjoxMSwic3Ryb2tlQ29sb3IiOiIjYzE0ZTI1Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjIxfSx7InR5cGUiOiJsaW5lIiwieCI6NDAsInkiOjc2LCJ3aWR0aCI6NDUsImhlaWdodCI6NSwicG9pbnRzIjpbWzAsMF0sWzEsM10sWzQ0LDNdLFs0NSwtMl1dLCJzdHJva2VDb2xvciI6IiM3NDUxMzUiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjJ9LHsidHlwZSI6ImVsbGlwc2UiLCJ4Ijo0OCwieSI6NDIsIndpZHRoIjoyNSwiaGVpZ2h0IjoxOSwic3Ryb2tlQ29sb3IiOiIjYzE0ZTI1Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjIzfSx7InR5cGUiOiJsaW5lIiwieCI6NTcsInkiOjQ3LCJ3aWR0aCI6MTEsImhlaWdodCI6OCwicG9pbnRzIjpbWzAsMF0sWzksMV0sWzgsOF0sWy0yLDddXSwic3Ryb2tlQ29sb3IiOiIjYzE0ZTI1Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjI0fSx7InR5cGUiOiJsaW5lIiwieCI6MTksInkiOjIyLCJ3aWR0aCI6OCwiaGVpZ2h0Ijo0MywicG9pbnRzIjpbWzAsMF0sWy04LC0xM10sWzAsLTI2XSxbLTcsLTQzXV0sInN0cm9rZUNvbG9yIjoiIzc0NTEzNSIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyNX0seyJ0eXBlIjoibGluZSIsIngiOjQwLCJ5IjoxOSwid2lkdGgiOjgsImhlaWdodCI6NDEsInBvaW50cyI6W1swLDBdLFstNiwtMTJdLFsyLC0yNF0sWy0yLC00MV1dLCJzdHJva2VDb2xvciI6IiM3NDUxMzUiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjZ9LHsidHlwZSI6ImxpbmUiLCJ4IjoxNDQsInkiOjY1LCJ3aWR0aCI6NTAsImhlaWdodCI6MTQsInBvaW50cyI6W1swLDBdLFsxMCwxNF0sWzQxLDE0XSxbNTAsMV1dLCJzdHJva2VDb2xvciI6IiM3NDUxMzUiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6Mjd9LHsidHlwZSI6InRleHQiLCJmb250RmFtaWx5IjoxLCJ0ZXh0IjoiSUNISVJBS1UiLCJ4IjotNywieSI6LTY1LCJmb250U2l6ZSI6MTUsIndpZHRoIjo4Mi44LCJoZWlnaHQiOjE4Ljc1LCJzdHJva2VDb2xvciI6IiM3NDUxMzUiLCJzZWVkIjo1NjB9LHsidHlwZSI6InRleHQiLCJmb250RmFtaWx5IjoxLCJ0ZXh0Ijoid2F0ZXIiLCJ4Ijo3NywieSI6LTQ5LCJmb250U2l6ZSI6MTYsIndpZHRoIjo1NS4xOTk5OTk5OTk5OTk5OTYsImhlaWdodCI6MjAsInN0cm9rZUNvbG9yIjoiI2MxNGUyNSIsInNlZWQiOjU2MH0seyJ0eXBlIjoiYXJyb3ciLCJ4IjoxMjgsInkiOi00MCwid2lkdGgiOjQ2LCJoZWlnaHQiOjk3LCJwb2ludHMiOltbMCwwXSxbMjkuOTAwMDAwMDAwMDAwMDAyLDRdLFs0Niw5N11dLCJzdHJva2VDb2xvciI6IiNjMTRlMjUiLCJlbmRBcnJvd2hlYWQiOiJhcnJvdyIsInN0cm9rZVdpZHRoIjoxLCJzZWVkIjo0M31dLCJhcHBTdGF0ZSI6eyJuYW1lIjoia29ub2hhLWRhd24iLCJ2aWV3QmFja2dyb3VuZENvbG9yIjoiI2ZiZjBkNCJ9fQ==)

1. 隔帘听脚步
   a. 踩水的是鸣人
   b. 走两步停一下的是小樱
2. 听到狗爪响再揭帘。

> [!CAUTION]
> 小碗里别搁葱，帕克会打喷嚏。

<!-- /fold -->

#### 迟到的客人

鸣人已经把筷子掰开了。小樱托着下巴数屋檐上的麻雀。卡卡西终于探进头，说自己在路上遇到了一件很难解释的事。

卡卡西没说完，门帘下面已经探出一只湿鼻子。

- 脖子上挂着护额。
- 嘴里衔着一张点菜单。

[-分开上-] → {+一道上+}

- [x] 摆好三只凳子
- [ ] 给帕克换清水
  - [x] 刷净小碗

<u>谁先动了筷子？</u> <u data-blank="鸣人">＿＿＿＿</u>

```input
还没上面，他已经把两根筷子在手心里搓热了。
```

> [!IMPORTANT]
> 门边那碗不要浇汤。

##### 第四只碗

手打笑着把一只小碗推到桌边。那是给门口那条戴着护额的小狗盛水的。

---

帕克喝完了水，三个人还在争论谁的碗里多了一片。手打低头切鱼板，把最后那片悄悄吃了。

###### 开店

> 帘子翻过来，门牌上的**营业中**刚好接住第一束阳光。

<a name="konoha-dawn-folio"></a>

<details>
<summary>一乐食帖</summary>
<p><abbr title="暖帘下冒着热气的三只面碗">BROTH</abbr> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[broth]: #konoha-dawn-folio "一乐食帖"

[^dawn]: 手打在账上给第七班单留一页，赊欠一栏画着一张笑脸。\
    馆藏 BROTH~7~ · 第 7^页^ · \* 一乐

    **编目：**馆藏 https://example.org/konoha-dawn · <https://example.org/> · broth@example.org
