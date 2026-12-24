---
Location: Shibuya Station
Weather: Rain
---

# Unlimited Void

Limitless
----------

A raindrop hangs just short of Gojo’s eye. The tiny gap still holds **an infinite number of halves**.

**「Blue」** draws everything inward. *「Red」* drives it away. Where they meet, ***「Purple」*** cuts a path through the downpour.

> The rain keeps falling. This drop will never reach him.

### Mission log

- [x] Lower the curtain around the station
- [ ] Map the traces of cursed energy
- [ ] Check that everyone has left the last train

---

#### Techniques

<!-- table-layout: col-widths="1:118" -->

| Technique | Action | Trace |
| :--- | :--- | :--- |
| 「Blue」 | Attraction | Signs bend toward a single point |
| 「Red」 | Repulsion | Water surges out of the puddles |
| 「Purple」 | Collision | A gap opens in the rain |

##### Field notes

I hold out my hand over the edge of the platform. Only when the rain runs between my fingers do I notice I’ve been holding my breath.

###### After the last train

Yuji sets his umbrella on the bench and bends to tie his shoes. For a moment the far end of the platform lights up. A streak of ==「Black Flash」== splits the night.

![A rainy crossing in Shibuya](./featured/jujutsu.svg "Empty crossing")

**Storyboard notes** for the four shots on the way out of the station.[^rain]

- Leave an umbrella on the platform.
- Reflect a red traffic light in the puddles.
- Let the rain thin out by the exit.

> [!NOTE]
> The four shots last ten seconds in all. Give the crossing the longest shot.

>>>
How far is the drop from his eye?

If it covers half the remaining distance each time, a sixteenth of the original gap remains after four steps.
>>>

$$
d_4 = d_0 \left(\frac{1}{2}\right)^4 = \frac{d_0}{16}
$$

> [!TIP]
> Start with the horizon, then trace the platform edge with two diagonal lines.

<!-- fold -->

**Pencil sketch**

    Platform ── Crossing ── Tunnel ── Exit

<!-- /fold -->

```yaml title="Shot lengths" {3-6} max-lines=5
unit: seconds
shots:
  Platform: 2
  Crossing: 4
  Tunnel: 3
  Exit: 1
total: 10
```

> [!WARNING]
> Keep the tiny red light clear of the umbrella.

<!-- tabs -->

### | Order

```mermaid
flowchart LR
  A[Platform] --> B[Crossing] --> C[Tunnel] --> D[Exit]
```

### | Timing

```vega-lite
{
  "width": 256,
  "height": 132,
  "data": {
    "values": [
      {
        "shot": "Platform",
        "seconds": 2
      },
      {
        "shot": "Crossing",
        "seconds": 4
      },
      {
        "shot": "Tunnel",
        "seconds": 3
      },
      {
        "shot": "Exit",
        "seconds": 1
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#5397ea"
  },
  "encoding": {
    "x": {
      "field": "shot",
      "type": "ordinal",
      "title": null,
      "sort": null,
      "axis": {
        "labelAngle": 0
      }
    },
    "y": {
      "field": "seconds",
      "type": "quantitative",
      "title": "Seconds"
    }
  }
}
```

### | Framing

```flowchart
st=>start: Sketch
clear=>condition: Platform visible
move=>operation: Move umbrella
end=>end: Add color
st->clear
clear(yes)->end
clear(no)->move->clear
```

### | Dialogue

```sequence
Yuji->Gojo: Has the rain stopped?
Gojo-->Yuji: Hold out your hand.
```

````markdown title="PlantUML"
```plantuml
@startuml
Yuji->Gojo: Has the rain stopped?
Gojo-->Yuji: Hold out your hand.
@enduml
```
````

<!-- /tabs -->

Revision　~~thunder~~　[-downpour-] {+drizzle+}

<!-- fold open -->

**Three traces of energy**

<!-- drawing-layout: width="460" -->

![Blue, Red and Purple](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoiZWxsaXBzZSIsIngiOjAsInkiOjAsIndpZHRoIjo4MiwiaGVpZ2h0Ijo4Miwic3Ryb2tlQ29sb3IiOiIjMzg5NmZmIiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjEsImlkIjoib3JiMDAifSx7InR5cGUiOiJlbGxpcHNlIiwieCI6MTUsInkiOjE1LCJ3aWR0aCI6NTIsImhlaWdodCI6NTIsInN0cm9rZUNvbG9yIjoiIzM4OTZmZiIsInN0cm9rZVdpZHRoIjo1LCJzZWVkIjoyLCJpZCI6Im9yYjAxIn0seyJ0eXBlIjoiZWxsaXBzZSIsIngiOjEyNSwieSI6MCwid2lkdGgiOjgyLCJoZWlnaHQiOjgyLCJzdHJva2VDb2xvciI6IiNmZjNiNTEiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MywiaWQiOiJvcmIxMCJ9LHsidHlwZSI6ImVsbGlwc2UiLCJ4IjoxNDAsInkiOjE1LCJ3aWR0aCI6NTIsImhlaWdodCI6NTIsInN0cm9rZUNvbG9yIjoiI2ZmM2I1MSIsInN0cm9rZVdpZHRoIjo1LCJzZWVkIjo0LCJpZCI6Im9yYjExIn0seyJ0eXBlIjoiZWxsaXBzZSIsIngiOjI1MCwieSI6MCwid2lkdGgiOjgyLCJoZWlnaHQiOjgyLCJzdHJva2VDb2xvciI6IiNhYzYyZmYiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6NSwiaWQiOiJvcmIyMCJ9LHsidHlwZSI6ImVsbGlwc2UiLCJ4IjoyNjUsInkiOjE1LCJ3aWR0aCI6NTIsImhlaWdodCI6NTIsInN0cm9rZUNvbG9yIjoiI2FjNjJmZiIsInN0cm9rZVdpZHRoIjo1LCJzZWVkIjo2LCJpZCI6Im9yYjIxIn1dLCJhcHBTdGF0ZSI6eyJuYW1lIjoianVqdXRzdSJ9LCJmaWxlcyI6e319)

1. Draw the inward paths in blue.
2. Send red outward and leave purple where the two meet.

> [!CAUTION]
> A bright halo can hide the fine lines at the center.

<!-- /fold -->

<u>Which shot lasts longest?</u> <u data-blank="Crossing">＿＿＿＿</u>

```input
Crossing
```

> [!IMPORTANT]
> In the final panel, the umbrella is still on the bench.

<details>
<summary>End note</summary>
<p><ruby>五条悟<rt>Satoru Gojo</rt></ruby> · Press <kbd>Esc</kbd> to leave the preview.</p>
</details>

[^rain]: An original field note inspired by Jujutsu Kaisen. Series website https://jujutsukaisen.jp/
