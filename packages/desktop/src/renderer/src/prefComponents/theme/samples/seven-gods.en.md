---
Chapter: Seven Gods
Journal: The South Gate Watch
---

# One Against Seven

> Everyone on the wall was looking up. Shi Hao alone turned to look back at the city.

Seven fires
------------------

The third watch had sounded. An old man’s grain cart was stuck between two planks of the drawbridge. Shi Hao shifted his halberd to his left hand and lifted the wheel with his right. **The seventh fire fell into the puddle at his feet.**

### The watch ledger

- [x] Bring the last cart through the gate.
- [x] Draw up the bridge and count the lights.
- [ ] Leave a lantern burning on the village road.

![Lanterns over the gate](./featured/seven-gods.svg "The South Gate Watch")

*Seven fires*　Seven streaks of fire crossed the broken sky. The guards tightened their grip on their spears and waited for a command. Shi Hao asked how many people were still outside.[^lanterns]

#### Out alone

The drawbridge came down once more. No drums, no banners. A white robe slipped through the opening. The tip of a halberd split the reflection of a lantern on the wet planks.

**The imperial dragon**

>>>
Two imperial seals rang at once. The tiles on every roof rattled. A dragon plunged through the red clouds. Shi Hao stood between its horns, his white hair flying and two scarlet sashes snapping in the wind.
>>>

##### White overnight

By the time the sound of the bronze palace breaking reached the city, it was as soft as a single falling tile. Shi Hao brushed the snow off his shoulder. The white strands between his fingers were his own hair.

---

###### Home by the willow

At the last bend there was the willow. Someone came out with a lamp. The voice across the water did not call him Your Majesty. It called him Little Hao.

<!-- fold -->

**A note on the last page**

    Wall  →  Bridge  →  Gate  →  Home

~~Your Majesty~~ → ==Little Hao==

<!-- /fold -->

**Journal** · The watch marked the lamps. The one in Stone Village burned until morning.

- [Lights kept lit](#seven-gods)
- [Sketch][gate]

<a name="seven-gods"></a>

<!-- table-layout: col-widths="1:104" -->

| Place | Lights kept lit | Order |
| :--- | ---: | :---: |
| Wall | 12 | 1 |
| Bridge | 5 | 2 |
| Gate | 2 | 3 |
| Home | 1 | 4 |

> [!NOTE]
> Look under the bridge to see which lantern is still lit.

Total　`lanterns`　$N$

$$
N = 12 + 5 + 2 + 1 = 20
$$

```yaml title="The South Gate Watch" {3-5} max-lines=5
log: gate
lanterns:
  Wall: 12
  Bridge: 5
  Gate: 2
  Home: 1
total: 20
```

> [!WARNING]
> The north battlement is loose.

<!-- tabs -->

### | Route

```mermaid
flowchart LR
  A[Wall] --> B[Bridge] --> C[Gate] --> D[Home]
```

### | Lights kept lit

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      { "x": "Wall", "y": 12 },
      { "x": "Bridge", "y": 5 },
      { "x": "Gate", "y": 2 },
      { "x": "Home", "y": 1 }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#efb760",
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
      "title": "Lights kept lit",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | A choice

```flowchart
st=>start: Wall
fork=>condition: All carts in?
left=>operation: Raise the bridge
right=>operation: Wait
st->fork
fork(yes)->left
fork(no)->right
```

### | Dialogue

```sequence
Guard->Me: How many lamps?
Me-->Guard: One at the village
```

````markdown title="PlantUML"
```plantuml
@startuml
Guard -> Me: How many lamps?
Me --> Guard: One at the village
@enduml
```
````

<!-- /tabs -->

<a name="seven-gods-sketch"></a>

<!-- fold open -->

**Sketch · stone bridge**

<!-- drawing-layout: width="280" -->

![stone bridge](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjksInkiOjcyLCJ3aWR0aCI6MjI0LCJoZWlnaHQiOjIyLCJwb2ludHMiOltbMCwwXSxbMzksLTExXSxbODYsLTIyXSxbMTM2LC0yMl0sWzE4MywtMTJdLFsyMjQsMF1dLCJzdHJva2VDb2xvciI6IiNlZmI3NjAiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MTd9LHsidHlwZSI6ImxpbmUiLCJ4IjoxMCwieSI6OTQsIndpZHRoIjoyMjIsImhlaWdodCI6MzAsInBvaW50cyI6W1swLDBdLFszNCwtOV0sWzY1LC0yM10sWzg0LC0zMF0sWzEzNCwtMzBdLFsxNTQsLTIyXSxbMTkzLC04XSxbMjIyLDBdXSwic3Ryb2tlQ29sb3IiOiIjOGNkZGM3Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjE4fSx7InR5cGUiOiJsaW5lIiwieCI6MzUsInkiOjgzLCJ3aWR0aCI6MTIsImhlaWdodCI6MzAsInBvaW50cyI6W1swLDBdLFswLC0zMF0sWzEyLC0zMF0sWzEyLC0yXV0sInN0cm9rZUNvbG9yIjoiIzhjZGRjNyIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoxOX0seyJ0eXBlIjoibGluZSIsIngiOjE5NCwieSI6ODEsIndpZHRoIjoxMiwiaGVpZ2h0IjozMSwicG9pbnRzIjpbWzAsMF0sWzAsLTI4XSxbMTIsLTI4XSxbMTIsM11dLCJzdHJva2VDb2xvciI6IiM4Y2RkYzciLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjB9LHsidHlwZSI6ImxpbmUiLCJ4Ijo4MiwieSI6NjcsIndpZHRoIjoxMiwiaGVpZ2h0IjoyNSwicG9pbnRzIjpbWzAsMF0sWzAsLTI1XSxbMTIsLTI1XSxbMTIsLTNdXSwic3Ryb2tlQ29sb3IiOiIjOGNkZGM3Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjIxfSx7InR5cGUiOiJsaW5lIiwieCI6MTQ1LCJ5Ijo2NSwid2lkdGgiOjEyLCJoZWlnaHQiOjI3LCJwb2ludHMiOltbMCwwXSxbMCwtMjNdLFsxMiwtMjNdLFsxMiw0XV0sInN0cm9rZUNvbG9yIjoiIzhjZGRjNyIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyMn1dLCJhcHBTdGF0ZSI6eyJuYW1lIjoic2V2ZW4tZ29kcyIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjMWUzMDMwIn19)

1. Trace the outline in pencil.
2. Add color to the stone bridge.

> [!TIP]
> Follow the first line. Save the details for last.

<!-- /fold -->

> [!CAUTION]
> Step over the third plank.

[-Your Majesty-] {+Little Hao+}

<u>How many lights remained at home?</u> <u data-blank="One">＿＿＿＿</u>

```input
One
```

> [!IMPORTANT]
> Leave the road home open.

<details>
<summary>The South Gate Watch</summary>
<p><ruby>荒<rt>huāng</rt></ruby> · Press <kbd>Esc</kbd> to leave the preview.</p>
</details>

[gate]: #seven-gods-sketch "Sketch"

[^lanterns]: Markdown reference https://commonmark.org/help/
