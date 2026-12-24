---
Chapter: Marineford
Journal: Half a Chart
---

# Embers of Marineford

> For a moment the brothers stood back to back. If I could stop time anywhere in that war, I would stop it there.

Fire Fist and Straw Hat
------------------

There were footprints everywhere on the ice. Luffy let go of the broken chain and found himself a step ahead of his brother. A laugh came from behind, followed by a familiar wave of heat. **He had finally caught up with Ace.**

### Where the wind went

- [x] Collect the red beads from the cracks in the ice.
- [x] Keep one hand free to catch the straw hat.
- [ ] Finish the chart the next time we set sail.

![A straw hat and a string of beads](./featured/marineford-embers.svg "Half a Chart")

*On the scaffold*　Ace could hear every link of his chains. He kept his head down. He was afraid he would recognize one of the pinprick masts in the fog.[^beads]

#### The white whale

A white bow broke the surface. The bay parted, and an old man set the butt of his blade on the deck. He had come to take his son home.

**Shoulder to shoulder**

>>>
The chains fell away. This was how the two of them had stood whenever they got into trouble in the hills. Luffy knew without looking that fire would clear the way on his left.
>>>

##### The last ember

A chart of the war would show the fleets as arrows. In the margin I drew an orange hat and left a small square of paper beside it.

---

###### Red Hair arrives

Someone bent to pick up a dusty straw hat. The man who had entrusted it to a child did not walk over to the boy. This reunion could wait.

<!-- fold -->

**A note on the last page**

    Stand  →  Bay  →  Plaza  →  Shore

~~War report~~ → ==Chart==

<!-- /fold -->

**Journal** · The square on my chart is exactly the size of a Vivre Card.

- [Beads recovered](#marineford-embers)
- [Sketch][beach]

<a name="marineford-embers"></a>

<!-- table-layout: col-widths="1:104" -->

| Place | Beads recovered | Order |
| :--- | ---: | :---: |
| Stand | 1 | 1 |
| Bay | 2 | 2 |
| Plaza | 4 | 3 |
| Shore | 3 | 4 |

> [!NOTE]
> Hold the paper up to the light to see the charred edge.

Total　`beads`　$N$

$$
N = 1 + 2 + 4 + 3 = 10
$$

```yaml title="Half a Chart" {3-5} max-lines=5
log: beach
beads:
  Stand: 1
  Bay: 2
  Plaza: 4
  Shore: 3
total: 10
```

> [!WARNING]
> The ice has split. Stay on the shore.

<!-- tabs -->

### | Route

```mermaid
flowchart LR
  A[Stand] --> B[Bay] --> C[Plaza] --> D[Shore]
```

### | Beads recovered

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      { "x": "Stand", "y": 1 },
      { "x": "Bay", "y": 2 },
      { "x": "Plaza", "y": 4 },
      { "x": "Shore", "y": 3 }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#b8371e",
    "cornerRadiusTopLeft": 3,
    "cornerRadiusTopRight": 3
  },
  "encoding": {
    "x": {
      "field": "x",
      "type": "ordinal",
      "sort": null,
      "title": null,
      "axis": {
        "labelAngle": 0
      }
    },
    "y": {
      "field": "y",
      "type": "quantitative",
      "title": "Beads recovered",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | A choice

```flowchart
st=>start: Stand
fork=>condition: Windy?
left=>operation: Hold the corners
right=>operation: Unfold the chart
st->fork
fork(yes)->left
fork(no)->right
```

### | Dialogue

```sequence
Me->Sailor: Any more?
Sailor-->Me: Three on the shore
```

````markdown title="PlantUML"
```plantuml
@startuml
Me -> Sailor: Any more?
Sailor --> Me: Three on the shore
@enduml
```
````

<!-- /tabs -->

<a name="marineford-embers-sketch"></a>

<!-- fold open -->

**Sketch · straw hat**

<!-- drawing-layout: width="280" -->

![straw hat](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjE0LCJ5Ijo2Niwid2lkdGgiOjIxNSwiaGVpZ2h0Ijo3MSwicG9pbnRzIjpbWzAsMF0sWzIyLC03XSxbNDQsLTE0XSxbNTIsLTM0XSxbNzMsLTQ5XSxbMTE2LC01Ml0sWzEzOSwtNDFdLFsxNTcsLTEzXSxbMTk3LC02XSxbMjE1LDVdLFsxODQsMTRdLFsxMTYsMTldLFsyOCwxMl0sWzAsMF1dLCJzdHJva2VDb2xvciI6IiNiODM3MWUiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MTd9LHsidHlwZSI6ImxpbmUiLCJ4Ijo1OCwieSI6NTIsIndpZHRoIjoxMTMsImhlaWdodCI6OCwicG9pbnRzIjpbWzAsMF0sWzQyLDhdLFs5Niw2XSxbMTEzLDFdXSwic3Ryb2tlQ29sb3IiOiIjMTc2ODg2Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjE4fSx7InR5cGUiOiJsaW5lIiwieCI6NjMsInkiOjQxLCJ3aWR0aCI6MTAzLCJoZWlnaHQiOjcsInBvaW50cyI6W1swLDBdLFs0Nyw3XSxbMTAzLDJdXSwic3Ryb2tlQ29sb3IiOiIjMTc2ODg2Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjE5fV0sImFwcFN0YXRlIjp7Im5hbWUiOiJtYXJpbmVmb3JkLWVtYmVycyIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjZmNmMGRmIn19)

1. Trace the outline in pencil.
2. Add color to the straw hat.

> [!TIP]
> Follow the first line. Save the details for last.

<!-- /fold -->

> [!CAUTION]
> Leave a little slack between the beads.

[-War report-] {+Chart+}

<u>What color was on his left?</u> <u data-blank="Flame orange">＿＿＿＿</u>

```input
Flame orange
```

> [!IMPORTANT]
> The hat must find its owner.

<details>
<summary>Half a Chart</summary>
<p><ruby>焰<rt>yàn</rt></ruby> · Press <kbd>Esc</kbd> to leave the preview.</p>
</details>

[beach]: #marineford-embers-sketch "Sketch"

[^beads]: Markdown reference https://commonmark.org/help/
