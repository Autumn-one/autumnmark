---
篇章: 完美世界 · 截天教
人物: 魔女
---

# 魔女

北海初逢
----------------

海雾刚散，甲板上多了一串湿漉漉的脚印。石昊顺着脚印望去，一个黑衣姑娘正坐在船舷上，两脚悬在浪尖，手里还拎着他刚烤好的那只鸟。

> 你看中了鲲鹏巢里的宝贝，我也看中了。这笔买卖，做不做？

她说得极有诚意，连战利品怎么分都想好了。等到石昊回过神来，火堆上只剩下一根干干净净的木签。

### 神魔战域

再见是在皇都的碧湖边。天狐仙子只提了一句北海旧事，石昊便认出了眼前的**魔女**。湖上起雾，岸边的亭台逐渐隐去。

![锁识阵纹](./featured/monv.svg "镇神珠")

- [x] 认出北海旧识
- [x] 随她踏进战域
- [ ] 找到回湖边的路

#### 掌心镇神

>>>
她把灰扑扑的石珠往掌心一托，几缕瑞彩便从指缝里透出来。识海深处，花瓣一片片翻转，露出细密的道纹。
>>>

##### 十指截天

**祭坛手记：**她敛了笑意，十指扬起，虹芒照亮了祭坛边缘的刻痕。[^lake]

---

###### 碧湖归寂

云开了。石昊低头，脚边躺着一瓣湿透的花。

<!-- fold -->

**截天术**

    凝光 → 蓄力 → 释放

~~微光~~ → ==十道虹芒==

<!-- /fold -->

- [北海初逢](#北海初逢)
- [掌心镇神](#掌心镇神)

<!-- table-layout: col-widths="1:145" -->

| 招式 | 手势 | 形态 |
| :--- | :--- | :--- |
| 截天术 | 长按再松手 | 十道虹芒 |
| 镇神珠 | 连击三次 | 阵纹合拢 |
| 神魔战域 | 画圈 | 古战场 |

> [!NOTE]
> 战域由至宝化成，踏入其中，修为便会受到压制。

左右手各五指，合计 `rays` 为 $N$。

$$
N = 5 + 5 = 10
$$

```yaml title="monv" {2-4} max-lines=4
jietian:
  left: 5
  right: 5
  rays: 10
  hold: 420
  charge: 1100
```

> [!WARNING]
> 铅云压下，脚下的石板已经开裂。

<!-- tabs -->

### | 凝光

```mermaid
flowchart LR
  A[Hold] --> B[Charge] --> C[Release] --> D[Light]
```

### | 虹芒

```vega-lite
{
  "data": {"values": [
    {"phase":"I","rays":1},
    {"phase":"II","rays":4},
    {"phase":"III","rays":7},
    {"phase":"IV","rays":10}
  ]},
  "mark":{"type":"bar","color":"#e58498"},
  "encoding":{
    "x":{"field":"phase","type":"ordinal"},
    "y":{"field":"rays","type":"quantitative"}
  }
}
```

### | 压境

```flowchart
st=>start: Lake
fork=>condition: Circle?
yes1=>operation: Battlefield
no1=>operation: Mist
st->fork
fork(yes)->yes1
fork(no)->no1
```

### | 入阵

```sequence
Mo Nu->Shi Hao: Enter the arena
Shi Hao-->Mo Nu: I remember you
```

````markdown title="PlantUML"
```plantuml
@startuml
MoNu -> ShiHao: Enter the arena
ShiHao --> MoNu: I remember you
@enduml
```
````

<!-- /tabs -->

<!-- fold open -->

**手绘封印**

<!-- drawing-layout: width="280" -->

![镇神珠](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJtb252LTAiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjEzMiwieSI6MTMyLCJ3aWR0aCI6OTYsImhlaWdodCI6OTYsInN0cm9rZUNvbG9yIjoiI2ZmZGI5ZiIsImJhY2tncm91bmRDb2xvciI6IiNhMzdhY2MiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjEwMCwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3NzMsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2UsImluZGV4IjpudWxsfSx7ImlkIjoibW9udi0xIiwidHlwZSI6ImVsbGlwc2UiLCJ4IjoyNzEuNzkwMjQzMjU3NDkzMDUsInkiOjI0Mi41ODc2NTMzMDI2MDY0NCwid2lkdGgiOjMwLCJoZWlnaHQiOjMwLCJzdHJva2VDb2xvciI6IiNmZmRiOWYiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjZGQ3NThlIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMDEsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NzczLCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlLCJpbmRleCI6bnVsbH0seyJpZCI6Im1vbnYtMiIsInR5cGUiOiJlbGxpcHNlIiwieCI6MjA1Ljc5MDI0MzI1NzQ5MzA1LCJ5IjoyOTAuNTM5NDYwMTUwOTYwMywid2lkdGgiOjMwLCJoZWlnaHQiOjMwLCJzdHJva2VDb2xvciI6IiNmZmRiOWYiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjZGQ3NThlIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMDIsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NzczLCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlLCJpbmRleCI6bnVsbH0seyJpZCI6Im1vbnYtMyIsInR5cGUiOiJlbGxpcHNlIiwieCI6MTI0LjIwOTc1Njc0MjUwNjk1LCJ5IjoyOTAuNTM5NDYwMTUwOTYwMywid2lkdGgiOjMwLCJoZWlnaHQiOjMwLCJzdHJva2VDb2xvciI6IiNmZmRiOWYiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjZGQ3NThlIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMDMsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NzczLCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlLCJpbmRleCI6bnVsbH0seyJpZCI6Im1vbnYtNCIsInR5cGUiOiJlbGxpcHNlIiwieCI6NTguMjA5NzU2NzQyNTA2OTU0LCJ5IjoyNDIuNTg3NjUzMzAyNjA2NDQsIndpZHRoIjozMCwiaGVpZ2h0IjozMCwic3Ryb2tlQ29sb3IiOiIjZmZkYjlmIiwiYmFja2dyb3VuZENvbG9yIjoiI2RkNzU4ZSIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MTA0LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjc3MywiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZSwiaW5kZXgiOm51bGx9LHsiaWQiOiJtb252LTUiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjMzLCJ5IjoxNjUuMDAwMDAwMDAwMDAwMDMsIndpZHRoIjozMCwiaGVpZ2h0IjozMCwic3Ryb2tlQ29sb3IiOiIjZmZkYjlmIiwiYmFja2dyb3VuZENvbG9yIjoiI2RkNzU4ZSIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MTA1LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjc3MywiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZSwiaW5kZXgiOm51bGx9LHsiaWQiOiJtb252LTYiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjU4LjIwOTc1Njc0MjUwNjk0LCJ5Ijo4Ny40MTIzNDY2OTczOTM1Niwid2lkdGgiOjMwLCJoZWlnaHQiOjMwLCJzdHJva2VDb2xvciI6IiNmZmRiOWYiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjZGQ3NThlIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMDYsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NzczLCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlLCJpbmRleCI6bnVsbH0seyJpZCI6Im1vbnYtNyIsInR5cGUiOiJlbGxpcHNlIiwieCI6MTI0LjIwOTc1Njc0MjUwNjkzLCJ5IjozOS40NjA1Mzk4NDkwMzk3Mywid2lkdGgiOjMwLCJoZWlnaHQiOjMwLCJzdHJva2VDb2xvciI6IiNmZmRiOWYiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjZGQ3NThlIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMDcsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NzczLCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlLCJpbmRleCI6bnVsbH0seyJpZCI6Im1vbnYtOCIsInR5cGUiOiJlbGxpcHNlIiwieCI6MjA1Ljc5MDI0MzI1NzQ5MzA1LCJ5IjozOS40NjA1Mzk4NDkwMzk3Miwid2lkdGgiOjMwLCJoZWlnaHQiOjMwLCJzdHJva2VDb2xvciI6IiNmZmRiOWYiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjZGQ3NThlIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMDgsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NzczLCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlLCJpbmRleCI6bnVsbH0seyJpZCI6Im1vbnYtOSIsInR5cGUiOiJlbGxpcHNlIiwieCI6MjcxLjc5MDI0MzI1NzQ5MzA1LCJ5Ijo4Ny40MTIzNDY2OTczOTM1Miwid2lkdGgiOjMwLCJoZWlnaHQiOjMwLCJzdHJva2VDb2xvciI6IiNmZmRiOWYiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjZGQ3NThlIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMDksInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NzczLCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlLCJpbmRleCI6bnVsbH0seyJpZCI6Im1vbnYtMTAiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjI5NywieSI6MTY0Ljk5OTk5OTk5OTk5OTk3LCJ3aWR0aCI6MzAsImhlaWdodCI6MzAsInN0cm9rZUNvbG9yIjoiI2ZmZGI5ZiIsImJhY2tncm91bmRDb2xvciI6IiNkZDc1OGUiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjExMCwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3NzMsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2UsImluZGV4IjpudWxsfV0sImFwcFN0YXRlIjp7Im5hbWUiOiJtb252Iiwidmlld0JhY2tncm91bmRDb2xvciI6IiMxMDEzMjAifSwiZmlsZXMiOnt9fQ==)

1. 在纸面中央勾勒石珠。
2. 沿外圈点出十处指光。

> [!TIP]
> 在空白处画圈，展开神魔战域。

<!-- /fold -->

> [!CAUTION]
> 湖面重现时，记得收回宝具。

[-尘封-] {+流光+}

<u>哪一门宝术能让十指射出虹芒？</u> <u data-blank="截天术">＿＿＿＿</u>

```input
截天术
```

> [!IMPORTANT]
> 本文为主题试读，情节与对白由原作改写。

<details>
<summary>手记</summary>
<p><ruby>芒<rt>máng</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[^lake]: Markdown · https://commonmark.org/help/
