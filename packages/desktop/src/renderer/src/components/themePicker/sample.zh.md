# 秋岭观星志

霜降山行与夜观手记
------------------

### 穿林见雾

#### 石桥听溪

##### 落叶标本

###### 观星台夜录

<ruby>霜降<rt>shuāng jiàng</rt></ruby>清晨六点四十，我们从**杉林口**出发。薄雾顺着山脊缓缓退去，走到旧石桥时，*一片边缘微卷的银杏叶*恰好落在[观测站点与海拔表](#trail)上，==叶脉的走向与等高线几乎重合==。

在 `almanac-1023.md` 中，我把~~旧版踏勘草图~~修订为***秋岭昼夜观测志***，并把夜间的<u>露点告警线</u>设为 2.5 °C。入夜后天顶极限星等可达 $m_v \le 5.8$[^seeing]，:compass: 路标上的 \* 代表常年山泉，渡口铭牌已从 [-旧渡口-] 更新为 {+旧石桥+}。

> 把一座山带回家，有时只需要一片银杏叶、几行海拔读数，以及入夜后抬头望见的那条银色星带。
>
> > 在同一处垭口停下五分钟，再看一次风向与云底高度——单次读数只记录瞬间，两次对照才看得见天气的走向。
> >
> > —— 《秋岭气象手记 · 第七卷》

---

## 一、路线剖面与观测站点

<a name="trail"></a>

沿线共设四处记录点，覆盖林线、浅溪、石桥与山脊观星台，便于对照不同海拔下的温湿度与能见度变化[^elevation]。

| 编号 | 观测站点 | 到达时间 | 海拔 | 累计里程 | 路况与备注 |
| :--- | :--- | :---: | ---: | ---: | :--- |
| `A-01` | **杉林口** | 06:40 | 720 m | 0.0 km | :fallen_leaf: 起点木门，路面干燥 |
| `B-02` | 林间浅溪 | 07:25 | 610 m | 1.9 km | 踏脚石*微滑*，水深 0.25 m |
| `C-03` | 旧石桥 | 08:15 | 645 m | 3.4 km | ==避风补给点==，可设延时机位 |
| `D-04` | **山脊观星台** | 17:50 | 1140 m | 6.8 km | :milky_way: Bortle 3，视野 360° |

![秋岭四站海拔与观星路线剖面](./autumn-ridge-map.svg "杉林口至山脊观星台（6.8 km · 累计爬升 530 m）")

---

## 二、行前清单与分层记录

### 行程与采样步骤

1. 清晨在杉林口完成气象仪校准与基准气压归零。
   - 确认气压计读数与参考海拔 720 m 一致。
   - 同步主备两台记录仪的 UTC 时间戳：
     - 主机保存原始 CSV 轨迹。
     - 备机每 15 分钟写入一次精简摘要。
2. 经过浅溪与旧石桥，按顺序完成三项记录：
   a. 拍摄桥面朝东全景，保留树影与水汽层次。
   b. 采集两枚完整银杏叶，夹入无酸吸水纸。
   c. 核对风速与露点差，决定是否上行至观星台。
3. 日落后架设赤道仪并开启红光头灯，避免影响暗适应。

### 任务清单

- [x] 导出离线等高线底图与 GPX 路线
- [x] 核对浅溪水位及桥面防滑情况
- [x] 备份白日样本照片至 `photos/2026-10-23/`
- [ ] 将银杏叶压平并编号入册
- [ ] 校准极轴并完成 30 组暗场拍摄
  - [x] 准备红光头灯与防露加热带
  - [ ] 归档次日清晨的温湿度漂移曲线

---

## 三、公式推演与光学估算

按奈史密斯法则（Naismith's Rule）[^naismith]，在平路步速 $v = 3.2\ \mathrm{km/h}$、路程 $d = 6.8\ \mathrm{km}$、累计爬升 $\Delta h = 530\ \mathrm{m}$ 条件下，单程预计耗时为：

$$
\begin{aligned}
t_{\text{total}} &= \frac{d}{v} + \frac{\Delta h}{600\ \mathrm{m/h}} \\
&= \frac{6.8}{3.2} + \frac{530}{600} \approx 2.13 + 0.88 = 3.01\ \mathrm{h}
\end{aligned}
$$

对于口径 $D = 80\ \mathrm{mm}$ 的折射望远镜，其理论瑞利角分辨率 $\theta$ 与地平坐标旋转矩阵可写作：

$$
\theta = 1.22\,\frac{\lambda}{D}, \qquad
R_z(\alpha) = \begin{pmatrix}
\cos\alpha & -\sin\alpha & 0 \\
\sin\alpha & \cos\alpha & 0 \\
0 & 0 & 1
\end{pmatrix}
$$

---

## 四、多语言代码与原始日志

### TypeScript · 站点遥测汇总

```ts title="ridge-telemetry.ts" {5,12-14}
// 汇总沿途站点的海拔落差与估算用时
export interface Waypoint {
  readonly code: string
  name: string
  elevationM: number
  distanceKm: number
  wetSurface?: boolean
}

export function summarizeTrail(stops: Waypoint[], paceKmh = 3.2): string {
  const totalKm = stops.at(-1)?.distanceKm ?? 0
  const climbM = stops.reduce((sum, stop, i) =>
    i === 0 ? sum : sum + Math.max(0, stop.elevationM - stops[i - 1].elevationM), 0)
  const hours = totalKm / paceKmh + climbM / 600
  const tag = /^D-\d+$/.test(stops.at(-1)?.code ?? '') ? 'summit' : 'ridge'
  return `[${tag}] ${totalKm.toFixed(1)} km · +${climbM} m · ${hours.toFixed(2)} h`
}
```

### Python · 露点温度估算

```python title="dewpoint.py" {7}
import math

def dew_point_c(temp_c: float, rh_percent: float) -> float:
    """使用 Magnus 近似公式计算露点温度 (°C)。"""
    a, b = 17.625, 243.04
    gamma = math.log(rh_percent / 100.0) + (a * temp_c) / (b + temp_c)
    return round((b * gamma) / (a - gamma), 2)

reading = {"station": "D-04", "temp_c": 4.8, "rh": 78}
print(f"{reading['station']} 露点: {dew_point_c(reading['temp_c'], reading['rh'])} °C")
```

### CSS · 夜读护眼令牌

```css title="night-reading.css" {3-5}
:root[data-observatory='night'] {
  --sky-bg: #111622;
  --star-ink: #e8e2d5;
  --amber-accent: #eab862;
  --rule-hairline: color-mix(in srgb, var(--star-ink) 14%, transparent);
}
```

气象站原始串口回传（缩进代码块）：

    2026-10-23T06:40Z  A-01  ELEV=720m   TEMP=8.6C   RH=82%  VIS=900m
    2026-10-23T08:15Z  C-03  ELEV=645m   TEMP=9.8C   RH=74%  VIS=2400m
    2026-10-23T21:30Z  D-04  ELEV=1140m  TEMP=4.8C   RH=78%  BORTLE=3

---

## 五、可视化图表工作台

<!-- tabs -->

#### | Mermaid

```mermaid
flowchart LR
    A([杉林口 720m]) --> B[浅溪测站 610m]
    B --> C[旧石桥 645m]
    C --> D{云量低于 20%?}
    D -- 是 --> E([山脊观星台 1140m])
    D -- 否 --> F[林下记录雾况]
    E --> G[(归档观测志)]
    F --> G
```

#### | Vega-Lite

```vega-lite
{
  "data": {
    "values": [
      {"站点": "杉林口", "海拔": 720, "气温": 8.6},
      {"站点": "林间浅溪", "海拔": 610, "气温": 7.4},
      {"站点": "旧石桥", "海拔": 645, "气温": 9.8},
      {"站点": "山脊观星台", "海拔": 1140, "气温": 4.8}
    ]
  },
  "mark": {"type": "line", "point": {"filled": true, "size": 72}, "strokeWidth": 2.5},
  "encoding": {
    "x": {"field": "站点", "type": "ordinal", "sort": null, "axis": {"labelAngle": 0}},
    "y": {"field": "海拔", "type": "quantitative", "scale": {"zero": false}, "title": "海拔 (m)"},
    "tooltip": [{"field": "站点"}, {"field": "海拔"}, {"field": "气温"}]
  }
}
```

#### | Flowchart

```flowchart
st=>start: 抵达旧石桥
op1=>operation: 读取风速与露点差
cond=>condition: 云量低于 20%？
op2=>operation: 上行至山脊观星台
op3=>operation: 记录雾况后原路折返
e=>end: 同步日志与标本
st->op1->cond
cond(yes)->op2->e
cond(no)->op3->e
```

#### | Sequence

```sequence
领队->浅溪测站: 查询水位与空气湿度
浅溪测站-->领队: 水深 0.25 m，湿度 78%
领队->观星台: 确认天顶云量与视宁度
Note right of 观星台: Bortle 3 · 视宁度 1.2"
观星台-->领队: 夜空通透，准许夜间观测
```

#### | PlantUML

![观测站角色与用例图](./observatory-actors.svg "PlantUML 用例示意")

<!-- /tabs -->

---

## 六、全类型提示与告警卡片

> [!NOTE]
> 所有里程均从 **杉林口 (`A-01`)** 起点木门起算，海拔数据已按当地气压基准校准。

> [!TIP]
> 采集到的银杏叶应先夹在两张无酸吸水纸之间静置 48 小时，待叶柄微干后再装入标本册。

> [!IMPORTANT]
> 进入山脊观星台后请立即切换为**红光照明**，并在通过林区木门后随手回扣插销。

> [!WARNING]
> 霜降前后气温下降较快，当温度接近露点时，石桥木板与望远镜物镜都会迅速结露。

> [!CAUTION]
> 夜间能见度低于 50 m 或阵风超过 6 级时，请勿继续沿裸露山脊上行，也不要涉入河道。

---

## 七、折叠区块与互动观察卡

<!-- fold -->

**展开查看逐时气象观测记录**

| 观测时刻 | 站位 | 气温 | 相对湿度 | 云量与视宁度 |
| :---: | :--- | ---: | ---: | :--- |
| 06:40 | 杉林口 | 8.6 °C | 82% | 薄雾贴地，能见度 900 m |
| 12:10 | 旧石桥 | 13.2 °C | 61% | 晴间少云，风力 2 级 |
| 18:30 | 观星台 | 6.4 °C | 71% | 晚霞散尽，西北地平清晰 |
| 22:00 | 观星台 | 4.8 °C | 78% | 无云，天顶视宁度 `1.2"` |

<!-- /fold -->

<!-- fold open -->

**补记 · 现场观察卡**

在 1 m^2^ 的花岗岩面上，落叶叶缘凝结着细密水珠（H~2~O），夜间二氧化碳（CO~2~）通量保持平稳。\
今天在旧石桥北岸拾得的最完整叶片来自 <u data-blank="银杏">＿＿＿＿</u>。

```input
叶面呈扇形，金黄带微绿叶脉，顶端中央有一道柔和的浅裂口。
```

<p>按 <kbd>Ctrl</kbd> + <kbd>S</kbd> 保存手记，使用 <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>P</kbd> 打开命令面板，并将 <abbr title="全球定位系统">GPS</abbr> 与 <abbr title="协调世界时">UTC</abbr> 校准记录放在同一目录。</p>

<!-- /fold -->

<details>
<summary>离线备份与归档说明（原生 HTML 折叠块）</summary>
<p>出发前请保留一份离线 Markdown 副本，并将原始照片与 <code>ridge-telemetry.ts</code> 脚本归档在同一日期目录中。</p>
</details>

---

文档语法遵循 [CommonMark][spec] 与 [GitHub Flavored Markdown][gfm]，完整规范见 <https://spec.commonmark.org/>。

[spec]: https://commonmark.org/ "CommonMark"
[gfm]: https://github.github.com/gfm/ "GitHub Flavored Markdown"
[^elevation]: 海拔取自沿途实测路标与气压高度计均值，按整米记录。
[^seeing]: 极限星等在无月暗适应 20 分钟后于天顶附近目视估算。
[^naismith]: 奈史密斯法则每 600 米累计爬升额外增加约 1 小时步行时间。
