---
Location: The sacred tree
Keepsake: Maple leaf
---

# Affections Touching Across Time

Autumn across the well
----------------

I found a red maple leaf in my shoe locker after school. The maples in Tokyo are still green. I knew exactly where it came from.

Five hundred years ago, the branch of the **sacred tree** nearest the well always turned first.

> So it’s autumn over there already. Did you remember to mend the paper windows?

### What to pack

I packed three times. The schoolbooks stayed on the desk. Two cups of your favorite noodles went on top of my clothes.

Mom ran out of the kitchen to put two hot rice balls in my hands.

==She winked. This time, save one for him.==

- From Shrine
- Via Well
- To Village[^inuyasha]

<!-- table-layout: col-widths="1:102" -->

| Landmark | Minutes elapsed |
| :--- | ---: |
| Shrine | 0 |
| Well | 12 |
| Tree | 28 |
| Village | 45 |

> [!NOTE]
> The clock starts at departure.

#### Light in my hands

The earth at the bottom of the well was cool. The blue sky deepened overhead and violet light rose between my fingers.

>>>
Leaves rustled. A red sleeve slipped over the rim of the well.

What took you so long? You always ask me that.
>>>

**Field note**  The last leg took seventeen minutes.

> [!TIP]
> Subtract the third reading from the last one.

$$
45 - 28 = 17
$$

<!-- fold -->

**Route notes**

    Shrine ── Well ── Tree ── Village

<!-- /fold -->

```yaml title="Route notes" {3-5} max-lines=5
unit: Minutes
from: Shrine
route:
  Shrine: 0
  Well: 12
  Tree: 28
  Village: 45
```

> [!WARNING]
> There is a fork ahead. Watch for the second landmark.

<!-- tabs -->

### | Route

```mermaid
flowchart LR
  A[Shrine] --> B[Well] --> C[Tree] --> D[Village]
```

### | Minutes

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "place": "Shrine",
        "minutes": 0
      },
      {
        "place": "Well",
        "minutes": 12
      },
      {
        "place": "Tree",
        "minutes": 28
      },
      {
        "place": "Village",
        "minutes": 45
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#ac3923"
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
st=>start: Shrine
next=>condition: Well?
pause=>operation: Tree
end=>end: Village
st->next
next(yes)->pause->end
next(no)->end
```

### | Directions

```sequence
A->B: Next stop?
B-->A: Tree
```

````markdown title="PlantUML"
```plantuml
@startuml
A->B: Next stop?
B-->A: Tree
@enduml
```
````

<!-- /tabs -->

##### Packing list

- [x] Pack the medicine kit and bowstring
- [ ] Save some sweets for Shippo

Pack　~~Shrine~~　[-Well-] {+Maple leaf+}

<!-- fold open -->

**Route sketch**

<!-- drawing-layout: width="280" -->

![Route notes](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjAsInkiOjAsIndpZHRoIjoyMTAsImhlaWdodCI6NzIsInBvaW50cyI6W1swLDU3XSxbNTgsMjBdLFs3MSw2Nl0sWzExNCwxMF0sWzE3Niw0XV0sInN0cm9rZUNvbG9yIjoiI2FjMzkyMyIsInN0cm9rZVdpZHRoIjozLCJzZWVkIjozMiwiaWQiOiJpbnV5YXNoYS1wYXRoIn1dLCJhcHBTdGF0ZSI6eyJuYW1lIjoiaW51eWFzaGEiLCJ2aWV3QmFja2dyb3VuZENvbG9yIjoiI2ZmZmFmMSJ9fQ==)

1. Mark the starting point.
2. Draw the final stretch.

> [!CAUTION]
> The sketch is not to scale.

<!-- /fold -->

<u>Where does the route end?</u> <u data-blank="Village">＿＿＿＿</u>

```input
Village
```

> [!IMPORTANT]
> Put the notebook away before dark.

---

###### Home together

I led the way back to the village. You carried my bag. The rice balls were cold by then and you ate them both.

We crossed the last ridge just as the lamps came on in every window.

![The maples turn again](./featured/inuyasha.svg "Affections Touching Across Time")

I pressed the leaf in my diary and gave today two dates.

<details>
<summary>The maples turn again</summary>
<p><ruby>穿越时空的思念<rt>Affections Touching Across Time</rt></ruby> · Press <kbd>Esc</kbd> to leave the preview.</p>
</details>

[^inuyasha]: More examples at https://commonmark.org/help/
