---
卷名: 尾兽列传
地点: 封印之门
---

# 九喇嘛

封印之门
----------------

水面倒映着一道朱红的铁门。门后，**九条巨尾**缓缓铺开。鸣人走过积水，抬起拳头，第一次叫出了九尾的名字。

> 铁门开了。一大一小两只拳头，终于碰在了一起。

### 尾兽玉

黑与白两股查克拉以**八比二**的比例在口前聚合，越压越紧。九喇嘛抬起头，峡谷的另一端亮如白昼。

---

#### 沙与火

守鹤在沙丘上咧嘴一笑。又旅踏过山脊，石头上亮起三道蓝焰。

##### 潮声

矶抚沉入水中，珊瑚在脚下生长。孙悟空踏裂岩层，穆王从沸腾的白雾里冲了出来。

###### 夜尽之前

犀犬身旁的泡沫映着重明洒落的鳞粉。牛鬼留下一滴墨，足够写完==九个名字==。

![月下的九道查克拉](./featured/bijuu.svg)

---

**分镜手记：**用十二格记录封印打开的那一刻。[^bijuu]

- 墨黑画铁栏。
- 橙金留给尾焰。
- 紫光围住尾兽玉。

<!-- table-layout: col-widths="1:120" -->

| 镜头 | 格数 |
| :--- | ---: |
| 铁门 | 2 |
| 对视 | 3 |
| 碰拳 | 3 |
| 尾兽玉 | 4 |

> [!NOTE]
> 把最长的镜头留给尾兽玉。

>>>
第一格画什么？

水里的倒影。
>>>

$$
2+3+3+4=12
$$

> [!TIP]
> 从倒影开始画，最后再添铁栏。

<!-- fold -->

**镜头顺序**

    铁门 ── 对视 ── 碰拳 ── 尾兽玉

<!-- /fold -->

```yaml title="分镜表" {2-5} max-lines=5
frames:
  铁门: 2
  对视: 3
  碰拳: 3
  尾兽玉: 4
ink: amber
```

> [!WARNING]
> 不要让铁栏挡住两只拳头。

<!-- tabs -->

### | 顺序

```mermaid
flowchart LR
  S0[铁门] --> S1[对视] --> S2[碰拳] --> S3[尾兽玉]
```

### | 格数

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "panel": "铁门",
        "frames": 2
      },
      {
        "panel": "对视",
        "frames": 3
      },
      {
        "panel": "碰拳",
        "frames": 3
      },
      {
        "panel": "尾兽玉",
        "frames": 4
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#ef8038"
  },
  "encoding": {
    "x": {
      "field": "panel",
      "type": "ordinal",
      "sort": null
    },
    "y": {
      "field": "frames",
      "type": "quantitative"
    }
  }
}
```

### | 构图

```flowchart
st=>start: 铁门
end=>end: 尾兽玉
st->end
```

### | 对白

```sequence
鸣人->九喇嘛: 听得见吗？
九喇嘛-->鸣人: 一直听得见。
```

````markdown title="PlantUML"
```plantuml
@startuml
鸣人->九喇嘛: 听得见吗？
九喇嘛-->鸣人: 一直听得见。
@enduml
```
````

<!-- /tabs -->

- [x] 勾出尾焰
- [x] 留出水面
- [ ] 补上星火

~~远景~~　[-铁门-] {+水面+}

<!-- fold open -->

**尾焰草图**

<!-- drawing-layout: width="280" -->

![九条尾焰](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJpZCI6InRhaWwwIiwidHlwZSI6ImxpbmUiLCJ4IjoxNDQsInkiOjExMSwid2lkdGgiOjEyMCwiaGVpZ2h0IjoyNywicG9pbnRzIjpbWzAsMF0sWy04MiwtMTQuODUwMDAwMDAwMDAwMDAxXSxbLTEyMCwtMjddXSwic3Ryb2tlQ29sb3IiOiIjZWQ5YTIyIiwic3Ryb2tlV2lkdGgiOjMsInNlZWQiOjkyN30seyJpZCI6InRhaWwxIiwidHlwZSI6ImxpbmUiLCJ4IjoxNDQsInkiOjExMSwid2lkdGgiOjkwLCJoZWlnaHQiOjQ1LCJwb2ludHMiOltbMCwwXSxbLTYyLjUsLTI0Ljc1MDAwMDAwMDAwMDAwNF0sWy05MCwtNDVdXSwic3Ryb2tlQ29sb3IiOiIjZTU1MjIxIiwic3Ryb2tlV2lkdGgiOjMsInNlZWQiOjkyOH0seyJpZCI6InRhaWwyIiwidHlwZSI6ImxpbmUiLCJ4IjoxNDQsInkiOjExMSwid2lkdGgiOjYwLCJoZWlnaHQiOjYzLCJwb2ludHMiOltbMCwwXSxbLTQzLC0zNC42NTAwMDAwMDAwMDAwMDZdLFstNjAsLTYzXV0sInN0cm9rZUNvbG9yIjoiI2VkOWEyMiIsInN0cm9rZVdpZHRoIjozLCJzZWVkIjo5Mjl9LHsiaWQiOiJ0YWlsMyIsInR5cGUiOiJsaW5lIiwieCI6MTQ0LCJ5IjoxMTEsIndpZHRoIjozMCwiaGVpZ2h0Ijo4MSwicG9pbnRzIjpbWzAsMF0sWy0yMy41LC00NC41NTAwMDAwMDAwMDAwMDRdLFstMzAsLTgxXV0sInN0cm9rZUNvbG9yIjoiI2U1NTIyMSIsInN0cm9rZVdpZHRoIjozLCJzZWVkIjo5MzB9LHsiaWQiOiJ0YWlsNCIsInR5cGUiOiJsaW5lIiwieCI6MTQ0LCJ5IjoxMTEsIndpZHRoIjowLCJoZWlnaHQiOjk5LCJwb2ludHMiOltbMCwwXSxbLTQsLTU0LjQ1XSxbMCwtOTldXSwic3Ryb2tlQ29sb3IiOiIjZWQ5YTIyIiwic3Ryb2tlV2lkdGgiOjMsInNlZWQiOjkzMX0seyJpZCI6InRhaWw1IiwidHlwZSI6ImxpbmUiLCJ4IjoxNDQsInkiOjExMSwid2lkdGgiOjMwLCJoZWlnaHQiOjgxLCJwb2ludHMiOltbMCwwXSxbMTUuNSwtNDQuNTUwMDAwMDAwMDAwMDA0XSxbMzAsLTgxXV0sInN0cm9rZUNvbG9yIjoiI2U1NTIyMSIsInN0cm9rZVdpZHRoIjozLCJzZWVkIjo5MzJ9LHsiaWQiOiJ0YWlsNiIsInR5cGUiOiJsaW5lIiwieCI6MTQ0LCJ5IjoxMTEsIndpZHRoIjo2MCwiaGVpZ2h0Ijo2MywicG9pbnRzIjpbWzAsMF0sWzM1LC0zNC42NTAwMDAwMDAwMDAwMDZdLFs2MCwtNjNdXSwic3Ryb2tlQ29sb3IiOiIjZWQ5YTIyIiwic3Ryb2tlV2lkdGgiOjMsInNlZWQiOjkzM30seyJpZCI6InRhaWw3IiwidHlwZSI6ImxpbmUiLCJ4IjoxNDQsInkiOjExMSwid2lkdGgiOjkwLCJoZWlnaHQiOjQ1LCJwb2ludHMiOltbMCwwXSxbNTQuNSwtMjQuNzUwMDAwMDAwMDAwMDA0XSxbOTAsLTQ1XV0sInN0cm9rZUNvbG9yIjoiI2U1NTIyMSIsInN0cm9rZVdpZHRoIjozLCJzZWVkIjo5MzR9LHsiaWQiOiJ0YWlsOCIsInR5cGUiOiJsaW5lIiwieCI6MTQ0LCJ5IjoxMTEsIndpZHRoIjoxMjAsImhlaWdodCI6MjcsInBvaW50cyI6W1swLDBdLFs3NCwtMTQuODUwMDAwMDAwMDAwMDAxXSxbMTIwLC0yN11dLCJzdHJva2VDb2xvciI6IiNlZDlhMjIiLCJzdHJva2VXaWR0aCI6Mywic2VlZCI6OTM1fV0sImFwcFN0YXRlIjp7Im5hbWUiOiJiaWp1dSJ9LCJmaWxlcyI6e319)

1. 先画中间一条。
2. 再分别向两侧展开。

> [!CAUTION]
> 在轮廓之间留一线月光。

<!-- /fold -->

<u>最后一个镜头是什么？</u> <u data-blank="尾兽玉">＿＿＿＿</u>

```input
尾兽玉
```

> [!IMPORTANT]
> 记下九只尾兽各自的名字。

<details>
<summary>题记</summary>
<p><ruby>九喇嘛<rt>クラマ</rt></ruby> · 按 <kbd>Esc</kbd> 退出预览。</p>
</details>

[^bijuu]: 主题原创短篇。作品资料见 https://naruto-official.com/
