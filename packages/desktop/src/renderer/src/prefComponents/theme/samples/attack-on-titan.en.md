---
Location: The outer gate
Keepsake: Pencil
---

# Wings of Freedom

Before the gates opened
----------------

The stables were crowded before dawn. A recruit spread his map on the feed bin and asked how many days it took to cross the blank part.

I handed him a pencil. The first rule of a **survey beyond the walls** is to draw the roads you see for yourself.

> He thought for a moment, then drew a blue line on the far edge of the map.

### Green flare

Daylight slipped under the rising gate. Hooves struck the cobbles. Ahead of us a plume of green smoke bent east.

His fingers closed around the reins. With his other hand he held the map against his chest.

==The wind beyond the wall smelled of crushed grass.==

- From Stable
- Via Gate
- To River[^attack-on-titan]

<!-- table-layout: col-widths="1:102" -->

| Landmark | Minutes elapsed |
| :--- | ---: |
| Stable | 0 |
| Gate | 12 |
| Forest | 28 |
| River | 45 |

> [!NOTE]
> The clock starts at departure.

#### Cables in the trees

My first anchor bit into a tree. A second one struck to my left. Our cables crossed for an instant, then parted.

>>>
He reached the canopy first. Clouds parted below to reveal a river that nobody had mapped.

The pencil behind his ear was half its old length.
>>>

**Field note**  The last leg took seventeen minutes.

> [!TIP]
> Subtract the third reading from the last one.

$$
45 - 28 = 17
$$

<!-- fold -->

**Route notes**

    Stable ── Gate ── Forest ── River

<!-- /fold -->

```yaml title="Route notes" {3-5} max-lines=5
unit: Minutes
from: Stable
route:
  Stable: 0
  Gate: 12
  Forest: 28
  River: 45
```

> [!WARNING]
> There is a fork ahead. Watch for the second landmark.

<!-- tabs -->

### | Route

```mermaid
flowchart LR
  A[Stable] --> B[Gate] --> C[Forest] --> D[River]
```

### | Minutes

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "place": "Stable",
        "minutes": 0
      },
      {
        "place": "Gate",
        "minutes": 12
      },
      {
        "place": "Forest",
        "minutes": 28
      },
      {
        "place": "River",
        "minutes": 45
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#28614e"
  },
  "encoding": {
    "x": {
      "field": "place",
      "type": "ordinal",
      "sort": null,
      "title": null
    },
    "y": {
      "field": "minutes",
      "type": "quantitative",
      "title": "Minutes"
    }
  }
}
```

### | Fork

```flowchart
st=>start: Stable
next=>condition: Gate?
pause=>operation: Forest
end=>end: River
st->next
next(yes)->pause->end
next(no)->end
```

### | Directions

```sequence
A->B: Next stop?
B-->A: Forest
```

````markdown title="PlantUML"
```plantuml
@startuml
A->B: Next stop?
B-->A: Forest
@enduml
```
````

<!-- /tabs -->

##### Before departure

- [x] Check gas pressure and spare blades
- [ ] Copy the river onto the map

Pack　~~Stable~~　[-Gate-] {+Pencil+}

<!-- fold open -->

**Route sketch**

<!-- drawing-layout: width="280" -->

![Route notes](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjAsInkiOjAsIndpZHRoIjoyMTAsImhlaWdodCI6NzIsInBvaW50cyI6W1swLDU1XSxbNDQsNTVdLFs3MCwxNV0sWzEyOSw2NV0sWzIxMCw3XV0sInN0cm9rZUNvbG9yIjoiIzI4NjE0ZSIsInN0cm9rZVdpZHRoIjozLCJzZWVkIjozMiwiaWQiOiJhdHRhY2stb24tdGl0YW4tcGF0aCJ9XSwiYXBwU3RhdGUiOnsibmFtZSI6ImF0dGFjay1vbi10aXRhbiIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjZjhmNWU4In19)

1. Mark the starting point.
2. Draw the final stretch.

> [!CAUTION]
> The sketch is not to scale.

<!-- /fold -->

<u>Where does the route end?</u> <u data-blank="River">＿＿＿＿</u>

```input
River
```

> [!IMPORTANT]
> Put the notebook away before dark.

---

###### At the edge of the map

While we counted our gear that evening, he unfolded the map across his knees. The new river wound all the way to the edge.

Should he erase the blue line from this morning? He shook his head and reached into his pack.

![End of the survey](./featured/attack-on-titan.svg "Wings of Freedom")

Hand me another sheet. The sea must be farther still.

<details>
<summary>End of the survey</summary>
<p><ruby>自由之翼<rt>Wings of Freedom</rt></ruby> · Press <kbd>Esc</kbd> to leave the preview.</p>
</details>

[^attack-on-titan]: More examples at https://commonmark.org/help/
