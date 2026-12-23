---
Series: Renegade Immortal
Volume: 3
---

# Moonfall

> When her fingers touched his cheek, Wang Lin forgot the heavens were at his back.

Return to the moon
----------------

A seam opened over the moon. Wang Lin reached through it and dragged **Heaven’s envoy** out of the void. A pair of eyes opened among the floating rocks. Four stars lit up on the envoy’s brow.

So even Heaven could wear the body of an Ancient God.

### The sword of rain

With one sweep of the blade, rain fell on the silent moon. Each drop held a moon of its own. Thousands of them followed his sword toward the towering figure.

A voice behind him called his name. ==Li Muwan.==

![Moon journal](./featured/xianni-moon.svg "Moon journal")

- One drop struck the ridge of his sword.
- Another fell on the back of her hand.
- The third sank into the moon on the water.[^xianni-moon]

<!-- table-layout: col-widths="1:96" -->

| Location | Star count | Field notes |
| :--- | ---: | :--- |
| Far side | 2 | Dim stars |
| Cliff | 4 | Floating rocks |
| Water | 3 | Sword rain |
| Palm | 1 | Last light |

> [!NOTE]
> Let the water settle to see the reflection.

#### The Heaven-Defying Bead

Li Muwan touched his cheek. When he reached for her hand there were only flecks of light. He cupped them between his palms and eased them into the bead.

>>>
What are you looking at?

The moon in the water.
>>>

**Field notes** Moon journal · ~~Fragments~~ → Moonlight

> [!TIP]
> Four times the reflection shattered. Each time the moon grew whole again.

He counted the points of light from all four places.

$$
N = 2 + 4 + 3 + 1 = 10
$$

<!-- fold -->

**Moon journal**

    Far side ── Cliff ── Water ── Palm

<!-- /fold -->

```yaml title="Moon journal" {3-5} max-lines=5
volume: 3
unit: stars
observations:
  Far side: 2
  Cliff: 4
  Water: 3
  Palm: 1
```

> [!WARNING]
> The fissure on the far side is widening.

<!-- tabs -->

### | Route

```mermaid
flowchart LR
  A[Far side] --> B[Cliff] --> C[Water] --> D[Palm]
```

### | Star count

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "x": "Far side",
        "y": 2
      },
      {
        "x": "Cliff",
        "y": 4
      },
      {
        "x": "Water",
        "y": 3
      },
      {
        "x": "Palm",
        "y": 1
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#91defd",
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
      "title": "Star count",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | Crossroads

```flowchart
st=>start: Far side
ready=>condition: Cliff?
a=>operation: Water
b=>end: Palm
st->ready
ready(yes)->a->b
ready(no)->b
```

### | Echo

```sequence
A->B: What are you looking at?
B-->A: The moon in the water.
```

````markdown title="PlantUML"
```plantuml
@startuml
A->B: What are you looking at?
B-->A: The moon in the water.
@enduml
```
````

<!-- /tabs -->

##### Light in his palm

The bead lay still in his palm. He waited a long time. She did not call his name again.

A grain of sand shone white in his palm. He put it back on the bank.

- [x] Sketch the view at far side
- [x] Check the old notes
- [ ] Return to the last stop

In the margin　[-Fragments-] {+Moonlight+}

<!-- fold open -->

**Blade · Water**

<!-- drawing-layout: width="280" -->

![Blade](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjEwLCJ5Ijo5MSwid2lkdGgiOjIyNiwiaGVpZ2h0Ijo3LCJwb2ludHMiOltbMCwwXSxbNzIsMF0sWzEwNiw3XSxbMTQ4LDBdLFsyMjYsMF1dLCJzdHJva2VDb2xvciI6IiNlZGFiZGYiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjV9LHsidHlwZSI6ImxpbmUiLCJ4IjoxMTMsInkiOjUsIndpZHRoIjoxNCwiaGVpZ2h0Ijo4NiwicG9pbnRzIjpbWzAsMF0sWzAsMjFdLFstNywyOV0sWzAsODZdLFs3LDI5XSxbMCwyMV1dLCJzdHJva2VDb2xvciI6IiM5MWRlZmQiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjZ9LHsidHlwZSI6ImxpbmUiLCJ4Ijo5MywieSI6MjYsIndpZHRoIjozOSwiaGVpZ2h0IjowLCJwb2ludHMiOltbMCwwXSxbMzksMF1dLCJzdHJva2VDb2xvciI6IiNlZGFiZGYiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6Mjd9LHsidHlwZSI6ImxpbmUiLCJ4Ijo3OSwieSI6ODEsIndpZHRoIjoxMTEsImhlaWdodCI6OCwicG9pbnRzIjpbWzAsMF0sWy0yNSw1XSxbMTIsN10sWzQ4LDddLFs4NiwyXSxbNTQsLTFdXSwic3Ryb2tlQ29sb3IiOiIjOTFkZWZkIiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjI4fV0sImFwcFN0YXRlIjp7Im5hbWUiOiJ4aWFubmktbW9vbiIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjMTIxYTM2In19)

1. Draw a sword with its point above the water.
2. Start the first ripple at the tip of the blade.

> [!CAUTION]
> Do not step onto the floating rocks.

<!-- /fold -->

<u>Who called his name??</u> <u data-blank="Li Muwan">＿＿＿＿</u>

```input
Li Muwan
```

> [!IMPORTANT]
> Gather every last glimmer into the bead.

---

###### The wheel turns

In time, Wang Lin opened his hand. His parents walked away together. At the very last moment his mother looked back and smiled.

<details>
<summary>Moon journal</summary>
<p><ruby>仙逆<rt>Xiān Nì</rt></ruby> · Press <kbd>Esc</kbd> to leave the preview.</p>
</details>

[^xianni-moon]: More on Markdown at https://commonmark.org/help/
