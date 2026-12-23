# 雾岭手记

十月山行
--------

### 走进杉林

#### 雾中石桥

##### 溪边拾叶

###### 叶脉如山

清晨六点四十，我们从**杉林口**出发。走到桥边，*一片银杏叶*落在[路线图](#trail)上，==叶脉和山脊刚好重合==。

在 `ridge.md` 里，我把~~秋色~~改成了***掌心的山***。

> 原来把一座山带回家，只需要一片叶子。

---

<a name="trail"></a>

| 途经地点 | 到达时间 | 海拔[^height] |
| :--- | :---: | ---: |
| 杉林口 | 06:40 | 720 m |
| 林间浅溪 | 07:18 | 610 m |
| 旧石桥 | 08:04 | 645 m |

![雾岭沿途三站](./ridge-map.png "杉林口至旧石桥")

:compass: 地图上的 \* 代表水源。桥边的路标已从 [-渡口-] 改为 {+石桥+}。

1. 在桥头拍一张全景。
   - 镜头朝东，让树影落在画面左侧。
2. 沿小径回到林口。
   a. 收好地图。
   b. 带走随身物品。

- [x] 备份照片和轨迹
- [ ] 把银杏叶压进标本册

以 $v = 3$ km/h 的步速走完 4.2 km，单程用时为

$$
t = \frac{d}{v} = \frac{4.2}{3} = 1.4\,\mathrm{h}
$$

```js title="trail-time.js" {3}
const distance = 4.2
const speed = 3
const minutes = Math.round(distance / speed * 60)
console.log(minutes + ' min')
```

    06:40 → 08:04    84 min

<!-- tabs -->

#### | Mermaid

```mermaid
flowchart LR
    A([杉林口]) --> B[林间浅溪] --> C([旧石桥])
```

#### | Vega-Lite

```vega-lite
{
  "data": {"values": [{"站点":"杉林口","海拔":720},{"站点":"林间浅溪","海拔":610},{"站点":"旧石桥","海拔":645}]},
  "mark": {"type":"line","point":true},
  "encoding": {
    "x": {"field":"站点","type":"ordinal","sort":null},
    "y": {"field":"海拔","type":"quantitative","scale":{"zero":false},"title":"海拔 (m)"}
  }
}
```

#### | Flowchart

```flowchart
st=>start: 到达桥头
op=>operation: 拍下全景
e=>end: 原路返回
st(right)->op(right)->e
```

#### | Sequence

```sequence
小林->阿遥: 到石桥了吗？
阿遥-->小林: 我在桥边等你。
```

#### | PlantUML

![徒步者的两项活动](./ridge-actors.svg "PlantUML")

<!-- /tabs -->

> [!TIP]
> 把叶片夹在两张吸水纸之间，回家再装册。

<!-- fold -->

**翻看路边的告示**

> [!NOTE]
> 里程从杉林口起算。

> [!IMPORTANT]
> 出入口的木门随手关好。

> [!WARNING]
> 雨后桥面湿滑。

> [!CAUTION]
> 请勿进入河道。

<!-- /fold -->

<!-- fold open -->

**补记 · 观察卡**

在 1 m^2^ 的石面上，落叶间还留着水珠（H~2~O）。\
今天捡到的叶子来自 <u data-blank="银杏">＿＿＿＿</u>。

```input
扇形，顶端有一道浅浅的缺口。
```

<p>按 <kbd>Ctrl</kbd> + <kbd>S</kbd> 保存手记，将 <abbr title="全球定位系统">GPS</abbr> 轨迹放在同一目录。</p>

<!-- /fold -->

手记格式参照 [CommonMark][spec]，规范见 <https://spec.commonmark.org/>。

[spec]: https://commonmark.org/ "CommonMark"
[^height]: 海拔取自沿途路标，按整米记录。
