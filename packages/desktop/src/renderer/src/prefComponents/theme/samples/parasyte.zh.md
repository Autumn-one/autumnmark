---
地点: 泉家的书桌
时间: 凌晨两点
---

# 寄生兽

右手里的另一个我
----------------

凌晨两点，我被翻书声吵醒了。

台灯亮着。我的**右手**正用食指压住一页纸，另一根手指在字典里往回翻。它在找一个字。

> 新一，你说「我」的时候，算上这只右手了吗？

我张了张嘴。还没想好怎么回答，==小右==已经把书推到我面前。那一页上，只有一个字被铅笔圈了两遍。

### 观察记录

- [x] 把字典放在床头，书脊朝右。
- [ ] 问问小右，睡着以后会不会做梦。

## 两种心跳

早上挤电车时，右手忽然用力，替我握紧了吊环。一个背书包的小学生从我胳膊底下钻了过去。

我低头看手心。小右没有睁眼，只在我掌心轻轻敲了两下。我也敲了两下。

<!-- table-layout: col-widths="1:110" -->

| 时间 | 我的反应 | 右手的反应 |
| :--- | :--- | :--- |
| 02:00 | 从梦里惊醒 | 翻到「我」字 |
| 07:35 | 侧身让路 | 握紧吊环 |
| 17:20 | 停下脚步 | 松开五指 |

## 生存的边界

放学经过天桥，一只飞蛾撞在灯罩上。它扑棱着翅膀，在玻璃里面绕了一圈，又一圈。

> 它要去的地方，和它以为的方向，是同一个吗？

我搬来一把椅子。右手早已伸到灯罩后面，拧松了第一颗螺丝。

#### 灯下的几分钟

- 站上椅子
- 摘下灯罩
- 等飞蛾自己飞出去[^lamp]

>>>
如果我没有搬来椅子，它还会把手伸出去吗？
>>>

**手记：**我数了四次振翅间隔。

> [!NOTE]
> 从撞上玻璃的那一刻开始计时。

$$
3 + 5 + 8 + 13 = 29
$$

> [!TIP]
> 把四段时间放在一起，看看它是怎么慢下来的。

<!-- fold -->

**回家路线**

    车站 ── 天桥 ── 路灯 ── 家

<!-- /fold -->

```yaml title="天桥观察" {3-4} max-lines=5
unit: 秒
intervals:
  - 3
  - 5
  - 8
  - 13
```

> [!WARNING]
> 玻璃罩还烫着，等它凉了再装回去。

<!-- tabs -->

### | 记录

```mermaid
flowchart LR
  A[天桥] --> B[灯罩]
  B --> C[夜空]
```

### | 间隔

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "interval": 1,
        "seconds": 3
      },
      {
        "interval": 2,
        "seconds": 5
      },
      {
        "interval": 3,
        "seconds": 8
      },
      {
        "interval": 4,
        "seconds": 13
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#ab422e"
  },
  "encoding": {
    "x": {
      "field": "interval",
      "type": "ordinal"
    },
    "y": {
      "field": "seconds",
      "type": "quantitative"
    }
  }
}
```

### | 选择

```flowchart
st=>start: 飞蛾
cond=>condition: 有出口吗
open=>operation: 揭开灯罩
done=>end: 飞走
st->cond
cond(no)->open->done
cond(yes)->done
```

### | 对话

```sequence
新一->小右: 帮个忙？
小右->新一: 已经拧开了。
```

````markdown title="PlantUML"
```plantuml
@startuml
新一 -> 小右: 椅子搬来了
小右 -> 新一: 抬头看
@enduml
```
````

<!-- /tabs -->

##### 松手

1. 放回椅子。
2. 在笔记上改掉一个字。

~~记录者~~　[-我-] {+我们+}

<!-- fold open -->

**飞行轨迹**

<!-- drawing-layout: width="280" -->

![飞行轨迹](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJtb3RoLXBhdGgiLCJ0eXBlIjoibGluZSIsIngiOjEyLCJ5Ijo0NCwid2lkdGgiOjIxMCwiaGVpZ2h0Ijo2MiwiYW5nbGUiOjAsInN0cm9rZUNvbG9yIjoiI2FiNDIyZSIsImJhY2tncm91bmRDb2xvciI6InRyYW5zcGFyZW50IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJncm91cElkcyI6W10sInNlZWQiOjI1NSwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjoxLCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJ1cGRhdGVkIjoxLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlLCJwb2ludHMiOltbMCwwXSxbNDAsLTI3XSxbNzgsMTJdLFsxMTIsLTM4XSxbMTY5LDE4XSxbMjEwLC00NF1dLCJsYXN0Q29tbWl0dGVkUG9pbnQiOm51bGwsInN0YXJ0QmluZGluZyI6bnVsbCwiZW5kQmluZGluZyI6bnVsbCwic3RhcnRBcnJvd2hlYWQiOm51bGwsImVuZEFycm93aGVhZCI6bnVsbH1dLCJhcHBTdGF0ZSI6eyJ2aWV3QmFja2dyb3VuZENvbG9yIjoiI2ZhZjhmMiIsIm5hbWUiOiJwYXJhc3l0ZSJ9fQ==)

> [!CAUTION]
> 天快黑了，最后一段是凭记忆画的。

<!-- /fold -->

<u>观察者有几位？</u> <u data-blank="两位">＿＿</u>

```input
两位
```

> [!IMPORTANT]
> 明天去看看那盏灯。

---

## 天亮以后

第二天，床头的字典合上了。铅笔滚到地板上，窗帘被风吹得一鼓一鼓的。

![回家的路](./featured/parasyte.svg "共生")

###### 掌心的铅笔印

我伸手去捡。右手又是平常的样子，掌心有一道很浅的铅笔印。我没有擦掉它。

<details>
<summary>书签</summary>
<p><ruby>右<rt>みぎ</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[^lamp]: 这篇手记是主题预览的原创短篇。Markdown 语法参考 https://commonmark.org/help/
