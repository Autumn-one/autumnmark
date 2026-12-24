---
Location: Karakura
Keepsake: Black butterfly
---

# Getsuga Tensho

Before the rain stopped
----------------

Three nights of rain in Karakura. By the river tonight there was a new light under the bridge.

A child stood beneath it with one shoelace undone, his hand closed tight around a **substitute badge**.

> He said his brother would come this way when the rain stopped.

### The name of the blade

I knelt to tie his shoe. Heavy footsteps shook the deck of the bridge and the streetlights went out, one by one.

The white cloth across my back pulled taut. Through the rain I heard someone tell me to draw my sword.

==Zangetsu. A second moon appeared in the river.==

- From Levee
- Via Bridge
- To Bank[^bleach]

<!-- table-layout: col-widths="1:102" -->

| Landmark | Minutes elapsed |
| :--- | ---: |
| Levee | 0 |
| Bridge | 12 |
| Lamp | 28 |
| Bank | 45 |

> [!NOTE]
> The clock starts at departure.

#### A black moon over the levee

When the shadow leapt from the bridge, I took one step forward. A red arc skimmed the water and split the river in two.

>>>
The boy had his hands over his eyes. His fingers were spread as wide as they would go.

Would the moon grow back tomorrow, he asked.
>>>

**Field note**  The last leg took seventeen minutes.

> [!TIP]
> Subtract the third reading from the last one.

$$
45 - 28 = 17
$$

<!-- fold -->

**Route notes**

    Levee ── Bridge ── Lamp ── Bank

<!-- /fold -->

```yaml title="Route notes" {3-5} max-lines=5
unit: Minutes
from: Levee
route:
  Levee: 0
  Bridge: 12
  Lamp: 28
  Bank: 45
```

> [!WARNING]
> There is a fork ahead. Watch for the second landmark.

<!-- tabs -->

### | Route

```mermaid
flowchart LR
  A[Levee] --> B[Bridge] --> C[Lamp] --> D[Bank]
```

### | Minutes

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "place": "Levee",
        "minutes": 0
      },
      {
        "place": "Bridge",
        "minutes": 12
      },
      {
        "place": "Lamp",
        "minutes": 28
      },
      {
        "place": "Bank",
        "minutes": 45
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#dd584b"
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
st=>start: Levee
next=>condition: Bridge?
pause=>operation: Lamp
end=>end: Bank
st->next
next(yes)->pause->end
next(no)->end
```

### | Directions

```sequence
A->B: Next stop?
B-->A: Lamp
```

````markdown title="PlantUML"
```plantuml
@startuml
A->B: Next stop?
B-->A: Lamp
@enduml
```
````

<!-- /tabs -->

##### Before dawn

- [x] Return the badge
- [ ] Take the umbrella back

Pack　~~Levee~~　[-Bridge-] {+Black butterfly+}

<!-- fold open -->

**Route sketch**

<!-- drawing-layout: width="280" -->

![Route notes](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjAsInkiOjAsIndpZHRoIjoyMTAsImhlaWdodCI6NzIsInBvaW50cyI6W1swLDcyXSxbNTIsMjRdLFs5MiwzN10sWzE0MCw0XSxbMjAwLDI0XV0sInN0cm9rZUNvbG9yIjoiI2RkNTg0YiIsInN0cm9rZVdpZHRoIjozLCJzZWVkIjozMiwiaWQiOiJibGVhY2gtcGF0aCJ9XSwiYXBwU3RhdGUiOnsibmFtZSI6ImJsZWFjaCIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjMTcxODFiIn19)

1. Mark the starting point.
2. Draw the final stretch.

> [!CAUTION]
> The sketch is not to scale.

<!-- /fold -->

<u>Where does the route end?</u> <u data-blank="Bank">＿＿＿＿</u>

```input
Bank
```

> [!IMPORTANT]
> Put the notebook away before dark.

---

###### A butterfly going home

Just before daybreak a black butterfly settled on the railing. The boy pressed the badge into my hand and ran past me.

A figure under an umbrella crouched down on the far bank and carefully tied the boy’s shoe again.

![End of watch](./featured/bleach.svg "Getsuga Tensho")

I put away my sword. That day the rain in Karakura finally stopped.

<details>
<summary>End of watch</summary>
<p><ruby>月牙天冲<rt>Getsuga Tensho</rt></ruby> · Press <kbd>Esc</kbd> to leave the preview.</p>
</details>

[^bleach]: More examples at https://commonmark.org/help/
