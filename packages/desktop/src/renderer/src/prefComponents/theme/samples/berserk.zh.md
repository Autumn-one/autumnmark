---
篇章: 黑色剑士
地点: 鹰之团旧营地
---

# 剑风传奇

黑色剑士
----------------

天亮以前，格斯又磨了一遍刀。**屠龙剑**太宽，搁在膝上，正好挡住火堆最后一点光。磨石每推过一道豁口，他就想起一个人的名字。

> 最先忘掉的，是他们笑起来的声音。

他把左臂的铁扣拉紧。林子里有东西在走，脚步很轻，颈后的烙印却已经疼得像一块烧红的铁。

### 出发前

- [x] 磨去卷刃
- [x] 填装火药
- [ ] 收起行囊

## 铁腕余烟

一声闷响，震得枝头落了一阵水。林子里那东西退回了雾中。格斯等到炮口的烟散尽，才去捡掉在脚边的磨石。

![屠龙剑、义手炮、白鹰佩剑与骑士剑](./featured/berserk.svg "兵装图鉴")

## 白鹰的剑

格里菲斯的剑很轻。许多年前，格斯第一次看见那柄剑时，剑尖已经抵在他的喉前。细窄的剑身映着蓝天。

#### 篝火之梦

>>>
山坡下有人在修马具，有人在争一块干面包。捷度坐在火旁，拿飞刀慢慢削一只苹果，皮一圈圈地垂到地上。
>>>

##### 旧营地

**值夜簿：**那一晚，山脊上有七堆火。天快亮时，还剩一堆。[^fires]

---

## 千人长的夜巡

卡思嘉每晚都要沿着营地走上一圈。有一回她回来时，剑鞘上挂着个缺了口的杯子。她把杯子递给格斯，里面的汤还热。

###### 黎明之前

天色发白。格斯背起剑，弯腰将火堆旁那只杯子也收进了行囊。

<!-- fold -->

**巡夜路线**

    山脊 → 河滩 → 城下 → 林间

~~山脊~~ → ==林间==

<!-- /fold -->

- [火堆清点](#watch)
- [营地草图][camp]

<a name="watch"></a>

<!-- table-layout: col-widths="1:120" -->

| 地点 | 火堆 | 巡夜次序 |
| :--- | ---: | :---: |
| 山脊 | 7 | 1 |
| 河滩 | 5 | 2 |
| 城下 | 3 | 3 |
| 林间 | 1 | 4 |

> [!NOTE]
> 山脊的火堆从河滩也能看见，只记一次。

合计　`fires`　$N$

$$
N = 7 + 5 + 3 + 1 = 16
$$

```yaml title="巡夜簿" {2-5} max-lines=5
fires:
  ridge: 7
  river: 5
  walls: 3
  woods: 1
total: 16
```

> [!WARNING]
> 河滩的旧桥已经断了。

<!-- tabs -->

### | 路线

```mermaid
flowchart LR
  A[山脊] --> B[河滩] --> C[城下] --> D[林间]
```

### | 火堆

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      {
        "place": "山脊",
        "fires": 7
      },
      {
        "place": "河滩",
        "fires": 5
      },
      {
        "place": "城下",
        "fires": 3
      },
      {
        "place": "林间",
        "fires": 1
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#cc503b"
  },
  "encoding": {
    "x": {
      "field": "place",
      "type": "ordinal",
      "sort": null,
      "title": null,
      "axis": {
        "labelAngle": 0
      }
    },
    "y": {
      "field": "fires",
      "type": "quantitative",
      "title": "火堆"
    }
  }
}
```

### | 换岗

```flowchart
st=>start: 山脊
fork=>condition: 哨兵到齐？
left=>operation: 换岗
right=>operation: 再等一会
st->fork
fork(yes)->left
fork(no)->right
```

### | 对话

```sequence
Casca->Judeau: 还有几处火光？
Judeau-->Casca: 林间还有一处
```

````markdown title="PlantUML"
```plantuml
@startuml
Casca -> Judeau: 还有几处火光？
Judeau --> Casca: 林间还有一处
@enduml
```
````

<!-- /tabs -->

<a name="camp-sketch"></a>

<!-- fold open -->

**鹰旗和四处哨位**

<!-- drawing-layout: width="280" -->

![营地草图](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJ3YXRjaC0wIiwidHlwZSI6ImRpYW1vbmQiLCJ4IjoxMDksInkiOjEwLCJ3aWR0aCI6MjYsImhlaWdodCI6NTQsInN0cm9rZUNvbG9yIjoiI2YwYmM3OCIsImJhY2tncm91bmRDb2xvciI6IiM5ZTM3MjIiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjY0NCwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo5MTUsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJ3YXRjaC0xIiwidHlwZSI6ImVsbGlwc2UiLCJ4IjoxMiwieSI6ODUsIndpZHRoIjoyNiwiaGVpZ2h0IjoyMywic3Ryb2tlQ29sb3IiOiIjZjBiYzc4IiwiYmFja2dyb3VuZENvbG9yIjoiIzllMzcyMiIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6NjQ1LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjkxNiwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6IndhdGNoLTIiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjYyLCJ5Ijo2MCwid2lkdGgiOjI2LCJoZWlnaHQiOjIzLCJzdHJva2VDb2xvciI6IiNmMGJjNzgiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjOWUzNzIyIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjo2NDYsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6OTE3LCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoid2F0Y2gtMyIsInR5cGUiOiJlbGxpcHNlIiwieCI6MTYyLCJ5Ijo2MCwid2lkdGgiOjI2LCJoZWlnaHQiOjIzLCJzdHJva2VDb2xvciI6IiNmMGJjNzgiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjOWUzNzIyIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjo2NDcsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6OTE4LCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoid2F0Y2gtNCIsInR5cGUiOiJlbGxpcHNlIiwieCI6MjEyLCJ5Ijo4NSwid2lkdGgiOjI2LCJoZWlnaHQiOjIzLCJzdHJva2VDb2xvciI6IiNmMGJjNzgiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjOWUzNzIyIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjo2NDgsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6OTE5LCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlfV0sImFwcFN0YXRlIjp7Im5hbWUiOiJiZXJzZXJrIiwidmlld0JhY2tncm91bmRDb2xvciI6IiMxNTEzMTQifSwiZmlsZXMiOnt9fQ==)

1. 先标鹰旗的位置。
2. 再沿山坡画出四处哨位。

> [!TIP]
> 旗杆旁有一处避风的凹地。

<!-- /fold -->

> [!CAUTION]
> 别踩到灰烬里的铁片。

[-旧营地-] {+归处+}

<u>最后一堆火在哪里？</u> <u data-blank="林间">＿＿＿＿</u>

```input
林间
```

> [!IMPORTANT]
> 替夜巡的人留一碗汤。

<details>
<summary>营地笔记</summary>
<p><ruby>鹰<rt>yīng</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[camp]: #camp-sketch "营地草图"

[^fires]: 排版参考 https://commonmark.org/help/
