---
Captain: Shanks
Waters: East Blue
---

# Red-Haired Shanks

A promise at the pier
---------------------

A barrel rattled across the planks. Luffy clenched his fists and called after the **Red Hair Pirates**. Shanks paused, lifted the straw hat from his head and settled it over the boy’s eyes.

> Give it back to me when you’ve become a great pirate.

### A bet on the next generation

Years later, Whitebeard asked about the arm he had left in the *East Blue*. Shanks smiled. He could still see the eyes beneath that brim and hear the boy’s words.

---

#### A change of wind

The sails of the ==Red Force== filled again.

![A ship beneath the red sun](./featured/shanks.svg "New World")

##### Beyond the horizon

The harbor was quiet. In a flash of **Observation Haki**, Shanks saw fire racing from ship to ship. His smile vanished. His right hand closed around the hilt of Gryphon.

###### Divine Departure

A single cut stood between the future he saw and the one he chose.[^shanks]

**Lookout’s sketchbook** I saved the last of four panels for a mast emerging from the spray.

- The red ribbon around the brim
- A darkening sea
- Black lightning dancing on the blade

<!-- table-layout: col-widths="1:120" -->

| Panel | Beats |
| :--- | ---: |
| Vision | 3 |
| Grip | 2 |
| Strike | 5 |
| Wake | 2 |

> [!NOTE]
> Give the widest panel to the strike.

>>>
What did you hear when the spray fell?

Only the wind.
>>>

$$
3 + 2 + 5 + 2 = 12
$$

> [!TIP]
> Place the horizon first, then draw the crests.

<!-- fold -->

**Sketch**

    Vision ── Grip ── Strike ── Wake

<!-- /fold -->

```yaml title="Deck storyboard" {2-5} max-lines=4
Shots:
  Vision: 3
  Grip: 2
  Strike: 5
  Wake: 2
```

> [!WARNING]
> Keep the mast clear of the blade.

<!-- tabs -->

### | Action

```mermaid
flowchart LR
  A[Vision] --> B[Grip] --> C[Strike] --> D[Wake]
```

### | Rhythm

```vega-lite
{
  "width": 260,
  "height": 140,
  "data": {
    "values": [
      {
        "shot": "Vision",
        "beats": 3
      },
      {
        "shot": "Grip",
        "beats": 2
      },
      {
        "shot": "Strike",
        "beats": 5
      },
      {
        "shot": "Wake",
        "beats": 2
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#de4a2f"
  },
  "encoding": {
    "x": {
      "field": "shot",
      "type": "ordinal",
      "sort": null,
      "title": null,
      "axis": {
        "labelAngle": 0
      }
    },
    "y": {
      "field": "beats",
      "type": "quantitative",
      "title": null
    }
  }
}
```

### | Framing

```flowchart
st=>start: Vision
op=>operation: Grip
e=>end: Strike
st->op->e
```

### | Signals

```sequence
Lookout->Helm: Swell ahead
Helm-->Lookout: Reef the sails
```

````markdown title="PlantUML"
```plantuml
@startuml
Lookout -> Helm: Swell ahead
Helm --> Lookout: Reef the sails
@enduml
```
````

<!-- /tabs -->

- [x] Block in the sea
- [ ] Add the glint of the blade

The wind ~~dies~~ rises. The sails [-drop-] {+fill+}.

<!-- fold open -->

**Logbook sketch**

<!-- drawing-layout: width="280" -->

![Sun and waves](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsImlkIjoid2FrZTAiLCJ4IjowLCJ5IjowLCJ3aWR0aCI6MjcwLCJoZWlnaHQiOjcwLCJwb2ludHMiOltbMCw0Ml0sWzQxLDM3XSxbOTMsNDZdLFsxNDgsMzRdLFsyMDMsNDNdLFsyNzAsMzVdXSwic3Ryb2tlQ29sb3IiOiIjZjE0NDI4Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjgyOX0seyJ0eXBlIjoibGluZSIsImlkIjoid2FrZTEiLCJ4IjowLCJ5IjowLCJ3aWR0aCI6MjcwLCJoZWlnaHQiOjcwLCJwb2ludHMiOltbMCw1NV0sWzU1LDUwXSxbMTE4LDYxXSxbMTcwLDQ5XSxbMjQyLDUxXSxbMjcwLDQ2XV0sInN0cm9rZUNvbG9yIjoiI2RlOTgyZCIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjo4MzB9LHsidHlwZSI6ImxpbmUiLCJpZCI6Indha2UyIiwieCI6MCwieSI6MCwid2lkdGgiOjY3LCJoZWlnaHQiOjcwLCJwb2ludHMiOltbMCwwXSxbNDQsMjJdLFsyOSw4XSxbNjcsMjVdXSwic3Ryb2tlQ29sb3IiOiIjYTcyMjE1Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjgzMX0seyJ0eXBlIjoiZWxsaXBzZSIsImlkIjoic3VuIiwieCI6MTEzLCJ5IjoyLCJ3aWR0aCI6NDIsImhlaWdodCI6NDIsInN0cm9rZUNvbG9yIjoiI2ZmYmQ3NSIsImJhY2tncm91bmRDb2xvciI6IiNmYTQ1MjYiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyNzF9XSwiYXBwU3RhdGUiOnsibmFtZSI6InNoYW5rcyJ9LCJmaWxlcyI6e319)

1. Draw an arc.
2. Let the sun sink behind the waves.

> [!CAUTION]
> Leave the sun clear of the second line.

<!-- /fold -->

<u>Which panel lasts longest?</u> <u data-blank="Strike">＿＿＿＿</u>

```input
Strike
```

> [!IMPORTANT]
> Leave space for the sound of the waves to fade.

<details>
<summary>Colophon</summary>
<p><ruby>Red Hair<rt>あかがみ</rt></ruby> · Press <kbd>Esc</kbd> to leave the preview.</p>
</details>

[^shanks]: An original logbook entry for the theme. Series information at https://one-piece.com/
