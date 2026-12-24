---
Place: Mount Sagiri
Time: Before dawn
---

# Wisteria by Night

The wind died. He heard water inside the stone.

The last lesson on Mount Sagiri
-------------------------------

Tanjiro rested his forehead against the boulder. He knew every nick in its surface. He had put them there himself over two long years. Today the stone felt warm.

The mist parted. Across the clearing stood the boy in the fox mask. This time Tanjiro caught the scent of the **opening thread** first.

> When the blade fell, the whole mountain went still.

### First Form · Water Surface Slash

He waited for the clack of wooden swords. A white chip, small enough to have flaked off the mask, fell at his feet.

He looked up. The boulder stood in two halves.

---

#### Training log

- [x] Run down the mountain with a basket on my back
- [x] Keep a steady breath under the waterfall
- [ ] Tell my teacher about the stone

##### Night watch

Sleep with the sword within reach of your stronger hand. ==Keep the fire going== until dawn.

###### The way home

At dusk he spotted the cottage through the cedar trees. Before he could knock, he heard *his sister turn in her sleep*.

![Sunrise above the stone steps](./featured/fujihana.svg "Daybreak")

---

**Patrol notes.** The crow brought four scraps of paper, each showing part of the trail. Lay them in order to find the way to the gate.[^map]

- Blue follows the stream.
- Gold threads through the cedars.
- A red dot marks the last flight of stairs.

<!-- table-layout: col-widths="1:120" -->

| Stop | Landmark | Lanterns |
| :--- | :--- | ---: |
| Ford | Bridge | 2 |
| Grove | Stone marker | 4 |
| Path | Wisteria | 3 |
| Summit | Gate | 1 |

> [!NOTE]
> The crow flew down from the summit. The scraps are in reverse order.

>>>
Which end should I start from?

Look for the scrap with a damp corner.
>>>

$$
2 + 4 + 3 + 1 = 10
$$

> [!TIP]
> Line up the creases to trace the entire trail.

<!-- fold -->

**On the back**

    Bridge ── Marker ── Wisteria ── Gate

<!-- /fold -->

```yaml title="Patrol log" {3-6} max-lines=5
day: 7
lanterns:
  ford: 2
  grove: 4
  path: 3
  summit: 1
direction: north
```

> [!WARNING]
> In heavy rain, two more lights appear below the bridge. Leave the reflections out of your count.

<!-- tabs -->

### | Route

```mermaid
flowchart LR
  A[Ford] --> B[Grove] --> C[Path] --> D[Summit]
```

### | Lanterns

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      { "place": "Ford", "lights": 2 },
      { "place": "Grove", "lights": 4 },
      { "place": "Path", "lights": 3 },
      { "place": "Summit", "lights": 1 }
    ]
  },
  "mark": { "type": "bar", "color": "#319aa2", "cornerRadiusTopLeft": 3, "cornerRadiusTopRight": 3 },
  "encoding": {
    "x": { "field": "place", "type": "ordinal", "title": null, "sort": null, "axis": { "labelAngle": 0 } },
    "y": { "field": "lights", "type": "quantitative", "title": "Lanterns" }
  }
}
```

### | Fork

```flowchart
st=>start: Bridge
clear=>condition: Marker visible?
wait=>operation: Wait for the mist to clear
end=>end: Enter the grove
st->clear
clear(yes)->end
clear(no)->wait->clear
```

### | Message

```sequence
Crow->Tanjiro: At the gate yet?
Tanjiro-->Crow: One more lantern to go
```

````markdown title="PlantUML"
```plantuml
@startuml
Crow->Tanjiro: At the gate yet?
Tanjiro-->Crow: One more lantern to go
@enduml
```
````

<!-- /tabs -->

Corrections in the margin　~~Ford the stream~~　[-South-] {+North+}

<!-- fold open -->

**The outline of the gate**

<!-- drawing-layout: width="280" -->

![Torii at the head of the steps](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3sidHlwZSI6ImxpbmUiLCJ4IjowLCJ5IjowLCJ3aWR0aCI6MjY2LCJoZWlnaHQiOjgsInBvaW50cyI6W1swLDBdLFs1NCw4XSxbMjEyLDhdLFsyNjYsMF1dLCJzdHJva2VDb2xvciI6IiNjODRiMzYiLCJzdHJva2VXaWR0aCI6NSwic2VlZCI6NDIwLCJpZCI6ImdhdGUwIn0seyJ0eXBlIjoibGluZSIsIngiOjIzLCJ5IjoyOCwid2lkdGgiOjIyMSwiaGVpZ2h0IjowLCJwb2ludHMiOltbMCwwXSxbMjIxLDBdXSwic3Ryb2tlQ29sb3IiOiIjYzg0YjM2Iiwic3Ryb2tlV2lkdGgiOjMsInNlZWQiOjQyMSwiaWQiOiJnYXRlMSJ9LHsidHlwZSI6ImxpbmUiLCJ4Ijo3NiwieSI6Nywid2lkdGgiOjYsImhlaWdodCI6ODksInBvaW50cyI6W1swLDBdLFstNiw4OV1dLCJzdHJva2VDb2xvciI6IiNjODRiMzYiLCJzdHJva2VXaWR0aCI6Mywic2VlZCI6NDIyLCJpZCI6ImdhdGUyIn0seyJ0eXBlIjoibGluZSIsIngiOjE5MCwieSI6Nywid2lkdGgiOjYsImhlaWdodCI6ODksInBvaW50cyI6W1swLDBdLFs2LDg5XV0sInN0cm9rZUNvbG9yIjoiI2M4NGIzNiIsInN0cm9rZVdpZHRoIjozLCJzZWVkIjo0MjMsImlkIjoiZ2F0ZTMifSx7InR5cGUiOiJsaW5lIiwieCI6NDEsInkiOjk2LCJ3aWR0aCI6MTg0LCJoZWlnaHQiOjAsInBvaW50cyI6W1swLDBdLFsxODQsMF1dLCJzdHJva2VDb2xvciI6IiMzODg4OGEiLCJzdHJva2VXaWR0aCI6Mywic2VlZCI6NDI0LCJpZCI6ImdhdGU0In1dLCJhcHBTdGF0ZSI6eyJuYW1lIjoiZnVqaWhhbmEifSwiZmlsZXMiOnt9fQ==)

1. Draw two posts leaning slightly inward.
2. Add the two crossbeams.

> [!CAUTION]
> The red streak on the edge is sealing wax. The trail does not fork there.

<!-- /fold -->

<u>Where are the most lanterns?</u> <u data-blank="Grove">＿＿＿＿</u>

```input
Grove
```

> [!IMPORTANT]
> Give the scraps back to the crow when you reach the gate.

<details>
<summary>Colophon</summary>
<p><ruby>藤襲山<rt>Fujikasane</rt></ruby> · Press <kbd>Esc</kbd> to leave the preview.</p>
</details>

[^map]: This trail is fictional. For Markdown syntax, see https://commonmark.org/help/
