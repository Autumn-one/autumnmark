---
篇章: 第四次忍界大战
手记: 木叶的红色猛兽
---

# 八门遁甲

> 父亲说过，只有在守护重要之人的时候，才能解开这最后一道束缚。

夕象
----

迈特凯一拳击出，空气被压成巨柱。从**壹足**到**伍足**，每一拳都比前一拳更快。第五拳落下时，脚下的大地才传来第一声闷响。

### 夜凯

凯俯下身，五指扣紧碎石。心脏又跳了一下，**红色蒸汽**在背后聚成龙首。起脚的那一瞬，连眼前的空间也弯曲了。

![木叶的印记](./featured/eight-gates.svg)

#### 演武场

- 左键连点五次，看看夕象怎样合围。
- 右键唤出昼虎，中键展开朝孔雀。
- 按住左键，等八个光点亮起后松开。

##### 留给小李的功课

- [x] 沿木桩跑完最后一圈
- [x] 整理绷带
- [ ] 陪老师一起走回村子

---

###### 黄昏

>>>
小李低头看了看手心。木桩留下的茧，已经和老师的一样厚了。
>>>

<!-- fold -->

**训练场路线**

    村口 → 木桥 → 河岸 → 木桩

~~独自折返~~ → ==等老师一起==

<!-- /fold -->

**手记：**小李每天多跑一圈。[^laps]

<!-- table-layout: col-widths="1:136" -->

| 训练日 | 圈数 |
| :--- | ---: |
| 第一天 | 7 |
| 第二天 | 8 |
| 第三天 | 9 |
| 第四天 | 10 |

> [!NOTE]
> 画圈开启八门。

$$
N = 7 + 8 + 9 + 10 = 34
$$

```yaml title="圈数" {2-4} max-lines=4
laps:
  - 7
  - 8
  - 9
  - 10
total: 34
```

> [!WARNING]
> 死门是最后一门。

<!-- tabs -->

### | 木叶

```mermaid
flowchart LR
  A[回村] --> B[木桩] --> A
```

### | 圈数

```vega-lite
{
  "width": 260,
  "height": 140,
  "data": { "values": [{"day":"第一天","laps":7},{"day":"第二天","laps":8},{"day":"第三天","laps":9},{"day":"第四天","laps":10}] },
  "mark": { "type": "bar", "color": "#ff684c" },
  "encoding": {
    "x": { "field": "day", "type": "ordinal", "title": "训练日", "sort": null },
    "y": { "field": "laps", "type": "quantitative", "title": "圈数" }
  }
}
```

### | 折返

```flowchart
start=>start: 木桩
more=>condition: 还有一圈吗
lap=>operation: 圈数
stop=>end: 回村
start->more
more(yes)->lap->more
more(no)->stop
```

### | 对话

```sequence
小李->凯: 再来一圈？
凯-->小李: 一起跑！
```

````markdown title="PlantUML"
```plantuml
@startuml
小李 -> 凯: 再来一圈？
凯 --> 小李: 一起跑！
@enduml
```
````

<!-- /tabs -->

<!-- fold open -->

**八门之阵**

<!-- drawing-layout: width="280" -->

![八门之阵](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJnYXRlLTgiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjI4LCJ5IjoyOCwid2lkdGgiOjE5MiwiaGVpZ2h0IjoxOTIsImFuZ2xlIjowLCJzdHJva2VDb2xvciI6IiNmYzY5NDgiLCJiYWNrZ3JvdW5kQ29sb3IiOiJ0cmFuc3BhcmVudCIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJyb3VuZG5lc3MiOm51bGwsInNlZWQiOjYyMiwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo0MTUsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJnYXRlLTciLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjQyLjYxNzc0OTAwNjA5MTQzLCJ5Ijo0Mi42MTc3NDkwMDYwOTE0NDQsIndpZHRoIjoyNywiaGVpZ2h0IjoyNywiYW5nbGUiOjAsInN0cm9rZUNvbG9yIjoiIzQ4OWJiYiIsImJhY2tncm91bmRDb2xvciI6IiM0ODliYmIiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsImdyb3VwSWRzIjpbXSwiZnJhbWVJZCI6bnVsbCwicm91bmRuZXNzIjpudWxsLCJzZWVkIjo2MjEsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NDE0LCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJ1cGRhdGVkIjoxLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiZ2F0ZS02IiwidHlwZSI6ImVsbGlwc2UiLCJ4IjoxNC41LCJ5IjoxMTAuNTAwMDAwMDAwMDAwMDEsIndpZHRoIjoyNywiaGVpZ2h0IjoyNywiYW5nbGUiOjAsInN0cm9rZUNvbG9yIjoiI2ZjNjk0OCIsImJhY2tncm91bmRDb2xvciI6IiNiNTI4MTYiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsImdyb3VwSWRzIjpbXSwiZnJhbWVJZCI6bnVsbCwicm91bmRuZXNzIjpudWxsLCJzZWVkIjo2MjAsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NDEzLCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJ1cGRhdGVkIjoxLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiZ2F0ZS01IiwidHlwZSI6ImVsbGlwc2UiLCJ4Ijo0Mi42MTc3NDkwMDYwOTE0NDQsInkiOjE3OC4zODIyNTA5OTM5MDg1Nywid2lkdGgiOjI3LCJoZWlnaHQiOjI3LCJhbmdsZSI6MCwic3Ryb2tlQ29sb3IiOiIjZmM2OTQ4IiwiYmFja2dyb3VuZENvbG9yIjoiI2I1MjgxNiIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJyb3VuZG5lc3MiOm51bGwsInNlZWQiOjYxOSwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo0MTIsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJnYXRlLTQiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjExMC41LCJ5IjoyMDYuNSwid2lkdGgiOjI3LCJoZWlnaHQiOjI3LCJhbmdsZSI6MCwic3Ryb2tlQ29sb3IiOiIjZmM2OTQ4IiwiYmFja2dyb3VuZENvbG9yIjoiI2I1MjgxNiIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJyb3VuZG5lc3MiOm51bGwsInNlZWQiOjYxOCwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo0MTEsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJnYXRlLTMiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjE3OC4zODIyNTA5OTM5MDg1NywieSI6MTc4LjM4MjI1MDk5MzkwODU0LCJ3aWR0aCI6MjcsImhlaWdodCI6MjcsImFuZ2xlIjowLCJzdHJva2VDb2xvciI6IiNmYzY5NDgiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjYjUyODE2IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJncm91cElkcyI6W10sImZyYW1lSWQiOm51bGwsInJvdW5kbmVzcyI6bnVsbCwic2VlZCI6NjE3LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjQxMCwiaXNEZWxldGVkIjpmYWxzZSwiYm91bmRFbGVtZW50cyI6bnVsbCwidXBkYXRlZCI6MSwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6ImdhdGUtMiIsInR5cGUiOiJlbGxpcHNlIiwieCI6MjA2LjUsInkiOjExMC41LCJ3aWR0aCI6MjcsImhlaWdodCI6MjcsImFuZ2xlIjowLCJzdHJva2VDb2xvciI6IiNmYzY5NDgiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjYjUyODE2IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJncm91cElkcyI6W10sImZyYW1lSWQiOm51bGwsInJvdW5kbmVzcyI6bnVsbCwic2VlZCI6NjE2LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjQwOSwiaXNEZWxldGVkIjpmYWxzZSwiYm91bmRFbGVtZW50cyI6bnVsbCwidXBkYXRlZCI6MSwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6ImdhdGUtMSIsInR5cGUiOiJlbGxpcHNlIiwieCI6MTc4LjM4MjI1MDk5MzkwODU3LCJ5Ijo0Mi42MTc3NDkwMDYwOTE0NDQsIndpZHRoIjoyNywiaGVpZ2h0IjoyNywiYW5nbGUiOjAsInN0cm9rZUNvbG9yIjoiI2ZjNjk0OCIsImJhY2tncm91bmRDb2xvciI6IiNiNTI4MTYiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsImdyb3VwSWRzIjpbXSwiZnJhbWVJZCI6bnVsbCwicm91bmRuZXNzIjpudWxsLCJzZWVkIjo2MTUsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NDA4LCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJ1cGRhdGVkIjoxLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiZ2F0ZS0wIiwidHlwZSI6ImVsbGlwc2UiLCJ4IjoxMTAuNSwieSI6MTQuNSwid2lkdGgiOjI3LCJoZWlnaHQiOjI3LCJhbmdsZSI6MCwic3Ryb2tlQ29sb3IiOiIjZmM2OTQ4IiwiYmFja2dyb3VuZENvbG9yIjoiI2I1MjgxNiIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJyb3VuZG5lc3MiOm51bGwsInNlZWQiOjYxNCwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo0MDcsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9XSwiYXBwU3RhdGUiOnsibmFtZSI6ImVpZ2h0LWdhdGVzIiwidmlld0JhY2tncm91bmRDb2xvciI6IiMxMDBlMTAifSwiZmlsZXMiOnt9fQ==)

1. 沿圆周标出八道门。
2. 把最后一门标成红色。

> [!TIP]
> 画圈开启八门。

<!-- /fold -->

> [!CAUTION]
> 别忘了休息。

[-回村-] {+等老师+}

<u>最后开启的是哪一门？</u> <u data-blank="死门">＿＿＿＿</u>

```input
死门
```

> [!IMPORTANT]
> 一起跑！

<details>
<summary>演武笔记</summary>
<p><ruby>門<rt>もん</rt></ruby> · <kbd>Esc</kbd> 退出预览</p>
</details>

[^laps]: 排版参考 https://commonmark.org/help/
