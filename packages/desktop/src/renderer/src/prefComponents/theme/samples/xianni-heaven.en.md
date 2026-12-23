---
Series: Renegade Immortal
Volume: 2
---

# Defiance

> Wang Lin held Wan’er a little closer. The hand had cleared the peak.

The hand of Heaven
----------------

The clouds fell still. **Li Muwan** lay against his chest, her eyes closed. A lock of hair had slipped over his arm. Before he could tuck it back, the clouds parted and a hand traced with gold reached through.

It descended slowly, certain that no one would stand in its way.

### Two bodies, one will

His two bodies merged. Red hair streamed behind him as a golden wheel opened at his back. Wang Lin gathered Wan’er to his chest and looked up at the hand that blotted out the sky.

Her sleeve had caught on his bracer. ==He never loosened his grip.==

![Thunder log](./featured/xianni-heaven.svg "Thunder log")

- A lock of black hair caught on the bracer.
- A sleeve shielding her eyes from the light.
- A single drop of rain on her lashes.[^xianni-heaven]

<!-- table-layout: col-widths="1:96" -->

| Location | Thunder delay | Field notes |
| :--- | ---: | :--- |
| Peak | 1 | Golden ring |
| Clouds | 3 | Thunder |
| Ridge | 5 | Slanting rain |
| Eaves | 8 | First cry |

> [!NOTE]
> Count the heartbeats between lightning and thunder.

#### Beyond the cycle

The hand stirred up a wind that lifted stones from the mountainside. Shielding her Nascent Soul, Wang Lin bent his head to speak. The thunder drowned out his own voice.

>>>
Can you hear me?

When the wind drops.
>>>

**Field notes** Thunder log · ~~Thunder~~ → A cry

> [!TIP]
> Farther down the slope, thunder took longer to reach them.

Up in the clouds, three seconds passed between the flash and the thunder. At about 340 metres per second, how far did the sound travel?

$$
d = vt = 340 \times 3 = 1020\,\mathrm{m}
$$

<!-- fold -->

**Thunder log**

    Peak ── Clouds ── Ridge ── Eaves

<!-- /fold -->

```yaml title="Thunder log" {3-5} max-lines=5
volume: 2
unit: s
observations:
  Peak: 1
  Clouds: 3
  Ridge: 5
  Eaves: 8
```

> [!WARNING]
> The light will soon vanish into the clouds.

<!-- tabs -->

### | Route

```mermaid
flowchart LR
  A[Peak] --> B[Clouds] --> C[Ridge] --> D[Eaves]
```

### | Thunder delay

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "x": "Peak",
        "y": 1
      },
      {
        "x": "Clouds",
        "y": 3
      },
      {
        "x": "Ridge",
        "y": 5
      },
      {
        "x": "Eaves",
        "y": 8
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#986418",
    "cornerRadiusTopLeft": 3,
    "cornerRadiusTopRight": 3
  },
  "encoding": {
    "x": {
      "field": "x",
      "type": "ordinal",
      "title": null,
      "sort": null,
      "axis": {
        "labelAngle": 0
      }
    },
    "y": {
      "field": "y",
      "type": "quantitative",
      "title": "Thunder delay",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | Crossroads

```flowchart
st=>start: Peak
ready=>condition: Clouds?
a=>operation: Ridge
b=>end: Eaves
st->ready
ready(yes)->a->b
ready(no)->b
```

### | Echo

```sequence
A->B: Can you hear me?
B-->A: When the wind drops.
```

````markdown title="PlantUML"
```plantuml
@startuml
A->B: Can you hear me?
B-->A: When the wind drops.
@enduml
```
````

<!-- /tabs -->

##### One chance

The golden light fell to earth. Beneath a distant roof a newborn cried.

As a child she had slept through storms with her fingers in her ears, holding on to her mother’s sleeve.

- [x] Sketch the view at peak
- [x] Check the old notes
- [ ] Return to the last stop

In the margin　[-Thunder-] {+A cry+}

<!-- fold open -->

**Sun wheel · Cloud sea**

<!-- drawing-layout: width="280" -->

![Sun wheel](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjEwLCJ5Ijo5MSwid2lkdGgiOjIxMSwiaGVpZ2h0IjoxNSwicG9pbnRzIjpbWzAsMF0sWzQ2LDBdLFs4NywtMTVdLFsxMzMsMF0sWzIxMSwwXV0sInN0cm9rZUNvbG9yIjoiIzI2NDk2NyIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyNH0seyJ0eXBlIjoibGluZSIsIngiOjg1LCJ5Ijo0Miwid2lkdGgiOjYyLCJoZWlnaHQiOjcyLCJwb2ludHMiOltbMCwwXSxbMzAsLTM3XSxbNjIsMF0sWzMwLDM1XSxbMCwwXV0sInN0cm9rZUNvbG9yIjoiIzk4NjQxOCIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyNX0seyJ0eXBlIjoibGluZSIsIngiOjExNCwieSI6MjIsIndpZHRoIjowLCJoZWlnaHQiOjQwLCJwb2ludHMiOltbMCwwXSxbMCw0MF1dLCJzdHJva2VDb2xvciI6IiMyNjQ5NjciLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjZ9LHsidHlwZSI6ImxpbmUiLCJ4Ijo5NCwieSI6NDIsIndpZHRoIjo0MywiaGVpZ2h0IjowLCJwb2ludHMiOltbMCwwXSxbNDMsMF1dLCJzdHJva2VDb2xvciI6IiM5ODY0MTgiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6Mjd9XSwiYXBwU3RhdGUiOnsibmFtZSI6InhpYW5uaS1oZWF2ZW4iLCJ2aWV3QmFja2dyb3VuZENvbG9yIjoiI2ZmZjRkOSJ9fQ==)

1. Mark the centre of the wheel with the tip of the pen.
2. Draw two rings around it. Leave a gap in the outer ring.

> [!CAUTION]
> Keep clear of the rocks split by lightning.

<!-- /fold -->

<u>How long did he have??</u> <u data-blank="Eighteen years">＿＿＿＿</u>

```input
Eighteen years
```

> [!IMPORTANT]
> Keep her Nascent Soul safe.

---

###### Eighteen years

Wang Lin marked the day. He had eighteen years to work out how he would stop that hand the next time.

<details>
<summary>Thunder log</summary>
<p><ruby>仙逆<rt>Xiān Nì</rt></ruby> · Press <kbd>Esc</kbd> to leave the preview.</p>
</details>

[^xianni-heaven]: More on Markdown at https://commonmark.org/help/
