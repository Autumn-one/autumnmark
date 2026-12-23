# Autumn Ridge Almanac

An October ridge & sky journal
------------------------------

### Through the cedar mist

#### Creek by the stone bridge

##### Pressed leaf specimens

###### Midnight sky log

On <ruby>Frost's Descent<rt>Oct 23</rt></ruby> at 06:40, we set out from **Cedar Pass**. As mist drifted off the crest, *a crisp ginkgo leaf* landed squarely on our [waypoint & elevation table](#trail), ==its veins aligning with the contour lines==.

In `almanac-1023.md`, I revised ~~Draft Trail Sketch~~ into ***Autumn Ridge Almanac*** and marked the nocturnal <u>dew-point alert line</u> at 2.5 °C. After twilight, zenith limiting magnitude reaches $m_v \le 5.8$[^seeing]. On the paper chart, :compass: a literal \* marks a spring, and the crossing sign now reads [-Old Ferry-] {+Stone Bridge+}.

> Sometimes all it takes to bring a mountain home is one pressed leaf, a column of elevation notes, and the silver band of stars overhead after dusk.
>
> > Pause at the same saddle five minutes later and check the wind and cloud deck again—a single reading captures a moment, while two reveal the weather's trend.
> >
> > — *Autumn Ridge Weather Ledger, Vol. VII*

---

## 1. Route Profile & Waypoints

<a name="trail"></a>

Four logged stations span the timberline, creek crossing, stone bridge, and summit overlook, letting us compare temperature, humidity, and visibility across elevation bands[^elevation].

| Code | Waypoint | Arrival | Elevation | Distance | Conditions & Notes |
| :--- | :--- | :---: | ---: | ---: | :--- |
| `A-01` | **Cedar Pass** | 06:40 | 720 m | 0.0 km | :fallen_leaf: Trailhead gate, dry gravel |
| `B-02` | Forest Creek | 07:25 | 610 m | 1.9 km | Stepping stones *damp*, depth 0.25 m |
| `C-03` | Stone Bridge | 08:15 | 645 m | 3.4 km | ==Sheltered rest stop==, timelapse spot |
| `D-04` | **Summit Overlook** | 17:50 | 1140 m | 6.8 km | :milky_way: Bortle 3, 360° horizon |

![Elevation profile and stargazing route across four stops](./autumn-ridge-map.svg "Cedar Pass to Summit Overlook (6.8 km · +530 m gain)")

---

## 2. Field Checklist & Structured Notes

### Route & Sampling Steps

1. Zero the barometric altimeter at Cedar Pass before leaving the gate.
   - Confirm baseline altitude reads 720 m against the benchmark plaque.
   - Sync UTC timestamps across both field loggers:
     - Primary recorder writes raw CSV telemetry.
     - Backup unit stores a 15-minute summary digest.
2. Complete three observations between the creek and the stone bridge:
   a. Frame an east-facing panorama to capture tree shadows and mist layers.
   b. Press two intact ginkgo leaves between acid-free blotting sheets.
   c. Compare wind speed and dew-point spread before ascending to the overlook.
3. Switch to red-light headlamps after dusk to preserve dark adaptation.

### Expedition Checklist

- [x] Export offline topographic tiles and GPX track
- [x] Verify creek depth and stepping-stone traction
- [x] Back up daytime field frames to `photos/2026-10-23/`
- [ ] Mount the pressed ginkgo specimen with catalog label
- [ ] Polar-align the mount and capture 30 dark calibration frames
  - [x] Pack red-light headlamp and dew-heater strap
  - [ ] Archive the dawn temperature drift log

---

## 3. Formulas & Optical Estimates

Using Naismith's Rule[^naismith] at a base pace of $v = 3.2\ \mathrm{km/h}$ over $d = 6.8\ \mathrm{km}$ with $\Delta h = 530\ \mathrm{m}$ of ascent, the one-way estimate is:

$$
\begin{aligned}
t_{\text{total}} &= \frac{d}{v} + \frac{\Delta h}{600\ \mathrm{m/h}} \\
&= \frac{6.8}{3.2} + \frac{530}{600} \approx 2.13 + 0.88 = 3.01\ \mathrm{h}
\end{aligned}
$$

For an $80\ \mathrm{mm}$ refractor, the Rayleigh angular resolution $\theta$ and azimuth rotation matrix take the form:

$$
\theta = 1.22\,\frac{\lambda}{D}, \qquad
R_z(\alpha) = \begin{pmatrix}
\cos\alpha & -\sin\alpha & 0 \\
\sin\alpha & \cos\alpha & 0 \\
0 & 0 & 1
\end{pmatrix}
$$

---

## 4. Code & Telemetry Logs

### TypeScript · Waypoint Summary

```ts title="ridge-telemetry.ts" {5,12-14}
// Compute cumulative elevation gain and estimated hike duration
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

### Python · Dew-Point Estimate

```python title="dewpoint.py" {7}
import math

def dew_point_c(temp_c: float, rh_percent: float) -> float:
    """Estimate dew point in Celsius using the Magnus approximation."""
    a, b = 17.625, 243.04
    gamma = math.log(rh_percent / 100.0) + (a * temp_c) / (b + temp_c)
    return round((b * gamma) / (a - gamma), 2)

reading = {"station": "D-04", "temp_c": 4.8, "rh": 78}
print(f"{reading['station']} dew point: {dew_point_c(reading['temp_c'], reading['rh'])} °C")
```

### CSS · Night-Reading Tokens

```css title="night-reading.css" {3-5}
:root[data-observatory='night'] {
  --sky-bg: #111622;
  --star-ink: #e8e2d5;
  --amber-accent: #eab862;
  --rule-hairline: color-mix(in srgb, var(--star-ink) 14%, transparent);
}
```

Raw serial station feed (indented code block):

    2026-10-23T06:40Z  A-01  ELEV=720m   TEMP=8.6C   RH=82%  VIS=900m
    2026-10-23T08:15Z  C-03  ELEV=645m   TEMP=9.8C   RH=74%  VIS=2400m
    2026-10-23T21:30Z  D-04  ELEV=1140m  TEMP=4.8C   RH=78%  BORTLE=3

---

## 5. Interactive Diagram Workbench

<!-- tabs -->

#### | Mermaid

```mermaid
flowchart LR
    A([Cedar Pass 720m]) --> B[Forest Creek 610m]
    B --> C[Stone Bridge 645m]
    C --> D{Cloud cover < 20%?}
    D -- Yes --> E([Summit Overlook 1140m])
    D -- No --> F[Log valley mist]
    E --> G[(Archive Journal)]
    F --> G
```

#### | Vega-Lite

```vega-lite
{
  "data": {
    "values": [
      {"Stop": "Cedar Pass", "Elevation": 720, "Temp": 8.6},
      {"Stop": "Forest Creek", "Elevation": 610, "Temp": 7.4},
      {"Stop": "Stone Bridge", "Elevation": 645, "Temp": 9.8},
      {"Stop": "Summit Overlook", "Elevation": 1140, "Temp": 4.8}
    ]
  },
  "mark": {"type": "line", "point": {"filled": true, "size": 72}, "strokeWidth": 2.5},
  "encoding": {
    "x": {"field": "Stop", "type": "ordinal", "sort": null, "axis": {"labelAngle": 0}},
    "y": {"field": "Elevation", "type": "quantitative", "scale": {"zero": false}, "title": "Elevation (m)"},
    "tooltip": [{"field": "Stop"}, {"field": "Elevation"}, {"field": "Temp"}]
  }
}
```

#### | Flowchart

```flowchart
st=>start: Reach Stone Bridge
op1=>operation: Check wind & dew point
cond=>condition: Cloud cover < 20%?
op2=>operation: Ascend to Summit Overlook
op3=>operation: Log valley mist & return
e=>end: Sync notes & specimens
st->op1->cond
cond(yes)->op2->e
cond(no)->op3->e
```

#### | Sequence

```sequence
Lead->Creek Station: Request creek depth & humidity
Creek Station-->Lead: Depth 0.25 m, RH 78%
Lead->Overlook: Confirm sky clarity & seeing
Note right of Overlook: Bortle 3 · Seeing 1.2"
Overlook-->Lead: Clear zenith, ready for imaging
```

#### | PlantUML

![Field station actors and use cases](./observatory-actors.svg "PlantUML use-case diagram")

<!-- /tabs -->

---

## 6. Callouts & Advisories

> [!NOTE]
> All trail distances start at **Cedar Pass (`A-01`)** and elevations are calibrated against local barometric pressure.

> [!TIP]
> Press collected ginkgo leaves between two acid-free blotting sheets for 48 hours before mounting them in the field album.

> [!IMPORTANT]
> Switch to **red-light illumination** upon reaching the overlook, and latch the timber gate behind you at the trailhead.

> [!WARNING]
> Temperatures drop sharply after sunset; once air approaches the dew point, bridge planks and optics collect moisture rapidly.

> [!CAUTION]
> Do not climb the exposed ridgeline when visibility drops below 50 m or gusts exceed Beaufort 6, and stay out of the river channel.

---

## 7. Collapsible Panels & Field Card

<!-- fold -->

**Expand hourly weather observations**

| Time | Station | Temp | Humidity | Sky & Seeing |
| :---: | :--- | ---: | ---: | :--- |
| 06:40 | Cedar Pass | 8.6 °C | 82% | Ground mist, visibility 900 m |
| 12:10 | Stone Bridge | 13.2 °C | 61% | Clear with light breeze |
| 18:30 | Overlook | 6.4 °C | 71% | Crisp dusk, clean NW horizon |
| 22:00 | Overlook | 4.8 °C | 78% | Clear sky, zenith seeing `1.2"` |

<!-- /fold -->

<!-- fold open -->

**Addendum · Interactive Field Card**

Fine beads of water (H~2~O) lined the leaf margins across 1 m^2^ of granite, while nocturnal CO~2~ flux stayed steady.\
The most intact specimen from the north bank came from a <u data-blank="ginkgo">＿＿＿＿</u> tree.

```input
Fan-shaped golden blade with pale green veins and a gentle notch along the upper edge.
```

<p>Press <kbd>Ctrl</kbd> + <kbd>S</kbd> to save, <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>P</kbd> for the command palette, and keep <abbr title="Global Positioning System">GPS</abbr> and <abbr title="Coordinated Universal Time">UTC</abbr> calibration logs in the same folder.</p>

<!-- /fold -->

<details>
<summary>Offline backup & archiving notes (native HTML disclosure)</summary>
<p>Keep an offline Markdown copy before departing and store raw frames beside <code>ridge-telemetry.ts</code> in the same dated directory.</p>
</details>

---

Formatted according to [CommonMark][spec] and [GitHub Flavored Markdown][gfm]. Full reference at <https://spec.commonmark.org/>.

[spec]: https://commonmark.org/ "CommonMark"
[gfm]: https://github.github.com/gfm/ "GitHub Flavored Markdown"
[^elevation]: Elevations combine trailhead plaques with barometric averages, rounded to the nearest metre.
[^seeing]: Limiting magnitude was estimated near zenith after 20 minutes of moonless dark adaptation.
[^naismith]: Naismith's Rule adds roughly one hour of walking time for every 600 m of ascent.
