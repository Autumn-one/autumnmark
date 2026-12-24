---
地点: 狭雾山
时辰: 黎明前
---

# 藤花夜行

风停了，他听见石头里有水声。

狭雾山的最后一课
----------------

炭治郎把额头抵在巨石上。两年来，每一道刀痕都是他亲手留下的。今天，石头摸起来有些暖。

雾气散开，戴着狐面的少年又站在了对面。这一次，他先闻到了**破绽之线**的气味。

> 刀落下的时候，山里静得像一滴水。

### 壹之型 · 水面斩

木刀磕在一起的声音没有响起。脚边落了一小片白色，像是从面具上剥下来的。

他抬起头，眼前的巨石已经一分为二。

---

#### 修行手记

- [x] 背着竹篓跑完下山的路
- [x] 在瀑布下保持呼吸平稳
- [ ] 把劈开巨石的消息带回去

##### 山中夜记

在山里过夜，记得把刀放在惯用手一侧。天亮以前，==别让炉火熄了==。

###### 归途

暮色四合，老师的小屋终于从树林里露了出来。他还没敲门，就听见了*妹妹翻身的声音*。

![山口的朱日与石阶](./featured/fujihana.svg "天光")

---

**巡山手记：**鎹鸦带回四张纸条，每张都画着一段路。把它们依次排好，刚好能从山脚走到山门。[^map]

- 青线沿着水走。
- 金线穿过杉林。
- 朱点标着最后一段石阶。

<!-- table-layout: col-widths="1:120" -->

| 地点 | 路标 | 灯数 |
| :--- | :--- | ---: |
| 浅滩 | 木桥 | 2 |
| 杉林 | 石碑 | 4 |
| 花径 | 紫藤 | 3 |
| 山门 | 鸟居 | 1 |

> [!NOTE]
> 鎹鸦从山顶飞来，纸条的顺序恰好反了。

>>>
该从哪一头读起？

从纸角沾了水的那张开始。
>>>

$$
2 + 4 + 3 + 1 = 10
$$

> [!TIP]
> 把折痕对齐，就能看见一条完整的山路。

<!-- fold -->

**纸条背面**

    木桥 ── 石碑 ── 紫藤 ── 鸟居

<!-- /fold -->

```yaml title="巡山簿" {3-6} max-lines=5
日期: 初七
灯数:
  浅滩: 2
  杉林: 4
  花径: 3
  山门: 1
方向: 向北
```

> [!WARNING]
> 雨一大，桥头那两盏灯的倒影也会亮起来。别把它们算进去。

<!-- tabs -->

### | 路线

```mermaid
flowchart LR
  A[浅滩] --> B[杉林] --> C[花径] --> D[山门]
```

### | 灯数

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      { "place": "浅滩", "lights": 2 },
      { "place": "杉林", "lights": 4 },
      { "place": "花径", "lights": 3 },
      { "place": "山门", "lights": 1 }
    ]
  },
  "mark": { "type": "bar", "color": "#319aa2", "cornerRadiusTopLeft": 3, "cornerRadiusTopRight": 3 },
  "encoding": {
    "x": { "field": "place", "type": "ordinal", "title": null, "sort": null, "axis": { "labelAngle": 0 } },
    "y": { "field": "lights", "type": "quantitative", "title": "灯数" }
  }
}
```

### | 岔路

```flowchart
st=>start: 木桥
clear=>condition: 能看见石碑吗
wait=>operation: 等雾散去
end=>end: 进杉林
st->clear
clear(yes)->end
clear(no)->wait->clear
```

### | 口信

```sequence
鎹鸦->炭治郎: 到山门了吗
炭治郎-->鎹鸦: 就剩最后一盏灯了
```

````markdown title="PlantUML"
```plantuml
@startuml
鎹鸦->炭治郎: 到山门了吗
炭治郎-->鎹鸦: 就剩最后一盏灯了
@enduml
```
````

<!-- /tabs -->

纸条上的改动　~~渡河~~　[-向南-] {+向北+}

<!-- fold open -->

**山门的轮廓**

<!-- drawing-layout: width="280" -->

![石阶上的鸟居](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3sidHlwZSI6ImxpbmUiLCJ4IjowLCJ5IjowLCJ3aWR0aCI6MjY2LCJoZWlnaHQiOjgsInBvaW50cyI6W1swLDBdLFs1NCw4XSxbMjEyLDhdLFsyNjYsMF1dLCJzdHJva2VDb2xvciI6IiNjODRiMzYiLCJzdHJva2VXaWR0aCI6NSwic2VlZCI6NDIwLCJpZCI6ImdhdGUwIn0seyJ0eXBlIjoibGluZSIsIngiOjIzLCJ5IjoyOCwid2lkdGgiOjIyMSwiaGVpZ2h0IjowLCJwb2ludHMiOltbMCwwXSxbMjIxLDBdXSwic3Ryb2tlQ29sb3IiOiIjYzg0YjM2Iiwic3Ryb2tlV2lkdGgiOjMsInNlZWQiOjQyMSwiaWQiOiJnYXRlMSJ9LHsidHlwZSI6ImxpbmUiLCJ4Ijo3NiwieSI6Nywid2lkdGgiOjYsImhlaWdodCI6ODksInBvaW50cyI6W1swLDBdLFstNiw4OV1dLCJzdHJva2VDb2xvciI6IiNjODRiMzYiLCJzdHJva2VXaWR0aCI6Mywic2VlZCI6NDIyLCJpZCI6ImdhdGUyIn0seyJ0eXBlIjoibGluZSIsIngiOjE5MCwieSI6Nywid2lkdGgiOjYsImhlaWdodCI6ODksInBvaW50cyI6W1swLDBdLFs2LDg5XV0sInN0cm9rZUNvbG9yIjoiI2M4NGIzNiIsInN0cm9rZVdpZHRoIjozLCJzZWVkIjo0MjMsImlkIjoiZ2F0ZTMifSx7InR5cGUiOiJsaW5lIiwieCI6NDEsInkiOjk2LCJ3aWR0aCI6MTg0LCJoZWlnaHQiOjAsInBvaW50cyI6W1swLDBdLFsxODQsMF1dLCJzdHJva2VDb2xvciI6IiMzODg4OGEiLCJzdHJva2VXaWR0aCI6Mywic2VlZCI6NDI0LCJpZCI6ImdhdGU0In1dLCJhcHBTdGF0ZSI6eyJuYW1lIjoiZnVqaWhhbmEifSwiZmlsZXMiOnt9fQ==)

1. 先画两根向内收的立柱。
2. 再画上两道横梁。

> [!CAUTION]
> 纸条边上那道红痕是封泥，别把它当作岔路。

<!-- /fold -->

<u>哪段路的灯最多？</u> <u data-blank="杉林">＿＿＿＿</u>

```input
杉林
```

> [!IMPORTANT]
> 到了山门，记得把纸条交还给送信的鎹鸦。

<details>
<summary>题记</summary>
<p><ruby>藤袭山<rt>ふじかさねやま</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[^map]: 路线为本篇虚构。Markdown 语法参考 https://commonmark.org/help/
