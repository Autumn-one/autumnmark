# Ridge notes

An October walk
---------------

### Into the cedars

#### A bridge in the mist

##### By the creek

###### Veins like ridges

We left **Cedar Pass** at 06:40. At the bridge, *a ginkgo leaf* landed on our [map](#trail). ==Its veins followed the ridgeline exactly.==

In `ridge.md`, I renamed the photograph from ~~Autumn~~ to ***A mountain in my palm***.

> It only takes one leaf to bring a mountain home.

---

<a name="trail"></a>

| Stop | Arrival | Elevation[^height] |
| :--- | :---: | ---: |
| Cedar Pass | 06:40 | 720 m |
| Forest Creek | 07:18 | 610 m |
| Stone Bridge | 08:04 | 645 m |

![Three stops along the ridge](./ridge-map.png "Cedar Pass to Stone Bridge")

:compass: A \* marks water on the map. The sign at the crossing now reads [-Ferry-] {+Bridge+}.

1. Take a panorama from the bridge.
   - Face east to keep the shadows on the left.
2. Follow the path back to the pass.
   a. Pack the map.
   b. Collect our things.

- [x] Back up the photos and track
- [ ] Press the ginkgo leaf

Walking 4.2 km at $v = 3$ km/h takes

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
    A([Cedar Pass]) --> B[Forest Creek] --> C([Stone Bridge])
```

#### | Vega-Lite

```vega-lite
{
  "data": {"values": [{"Stop":"Cedar Pass","Elevation":720},{"Stop":"Forest Creek","Elevation":610},{"Stop":"Stone Bridge","Elevation":645}]},
  "mark": {"type":"line","point":true},
  "encoding": {
    "x": {"field":"Stop","type":"ordinal","sort":null},
    "y": {"field":"Elevation","type":"quantitative","scale":{"zero":false},"title":"Elevation (m)"}
  }
}
```

#### | Flowchart

```flowchart
st=>start: Reach the bridge
op=>operation: Take a photo
e=>end: Return
st(right)->op(right)->e
```

#### | Sequence

```sequence
Lin->Yao: At the bridge yet?
Yao-->Lin: Waiting for you here.
```

#### | PlantUML

![Two activities for a walker](./ridge-actors.svg "PlantUML")

<!-- /tabs -->

> [!TIP]
> Press the leaf between two sheets of blotting paper before mounting it.

<!-- fold -->

**Trail signs**

> [!NOTE]
> Distances start at Cedar Pass.

> [!IMPORTANT]
> Close the gate behind you.

> [!WARNING]
> The bridge is slippery after rain.

> [!CAUTION]
> Stay out of the river.

<!-- /fold -->

<!-- fold open -->

**Field card**

Drops of water (H~2~O) lingered on 1 m^2^ of rock.\
The leaf came from a <u data-blank="ginkgo">＿＿＿＿</u> tree.

```input
Fan-shaped, with a shallow notch at the tip.
```

<p>Press <kbd>Ctrl</kbd> + <kbd>S</kbd> to save. Keep the <abbr title="Global Positioning System">GPS</abbr> track in the same folder.</p>

<!-- /fold -->

These notes use [CommonMark][spec]. See <https://spec.commonmark.org/>.

[spec]: https://commonmark.org/ "CommonMark"
[^height]: Elevations come from the trail signs and are rounded to the nearest metre.
