---
Character: Kimimaro
Bloodline: Shikotsumyaku
---

# Where Bones Bloom

> A willow brushed the water. By the second ripple he was on the far bank.

Dance of the Willow
----------------

Rain fell all afternoon. Kimimaro heard footsteps behind the willow. Without looking back, he drew his wrist in half an inch. **A willow leaf** slid down the bone blade and spun on his fingertip.

As a boy he had waited for a leaf like this. His window was too high for him to see the tree. Whenever the wind rose, a thin green shadow ==wrote the same letter over and over on the stone wall==.

### Dance of the Camellia

At the bend, he thrust the blade between two branches. The camellia stayed on its stem. Only much later did he notice a grain of pollen on his white sleeve.

- At the ford, the water barely covered his feet.
- An arrow was carved into a stone at the pass.
- Beyond the last pine he could see the whole valley.[^kimimaro]

<!-- table-layout: col-widths="1:102" -->

| Place | Steps so far | Landmark |
| :--- | ---: | :--- |
| Ford | 0 | Willow |
| Pass | 24 | Camellia |
| Pines | 65 | Larch |
| Valley | 100 | Fern |

> [!NOTE]
> Start at the willow. The stone marks the twenty-fourth step.

#### Dance of the Larch

First the left shoulder, then the right, the elbows, the ribs. Ivory spikes opened one by one. Through his little white forest, Kimimaro could see a larch in the distance.

>>>
Which way is the wind blowing?

Listen to it whistle between the spines.
>>>

**Field note.** A tree adds a ring each year. He looked down. This one had taken a blink.

> [!TIP]
> To measure the walk through the pines, subtract the steps to the edge of the woods.

$$
100 - 65 = 35
$$

<!-- fold -->

**Rain trail**

    Ford ── Pass ── Pines ── Valley

<!-- /fold -->

```yaml title="Trail notebook" {3-5} max-lines=5
unit: steps
weather: drizzle
route:
  Ford: 0
  Pass: 24
  Pines: 65
  Valley: 100
```

> [!WARNING]
> The water has risen over the stone. The arrow is almost invisible.

<!-- tabs -->

### | Route

```mermaid
flowchart LR
  A[Ford] --> B[Pass] --> C[Pines] --> D[Valley]
```

### | Steps

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "place": "Ford",
        "steps": 0
      },
      {
        "place": "Pass",
        "steps": 24
      },
      {
        "place": "Pines",
        "steps": 65
      },
      {
        "place": "Valley",
        "steps": 100
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#256758",
    "cornerRadiusTopLeft": 3,
    "cornerRadiusTopRight": 3
  },
  "encoding": {
    "x": {
      "field": "place",
      "type": "ordinal",
      "title": null,
      "sort": null,
      "axis": {
        "labelAngle": 0
      }
    },
    "y": {
      "field": "steps",
      "type": "quantitative",
      "title": "Steps"
    }
  }
}
```

### | Fork

```flowchart
st=>start: Ford
ready=>condition: Pass?
tree=>operation: Pines
valley=>end: Valley
st->ready
ready(yes)->tree->valley
ready(no)->valley
```

### | Echo

```sequence
A->B: Has the wind picked up?
B-->A: Listen to the treetops.
```

````markdown title="PlantUML"
```plantuml
@startuml
A->B: Has the wind picked up?
B-->A: Listen to the treetops.
@enduml
```
````

<!-- /tabs -->

##### Dance of the Clematis

The whip curled around a boulder and came back trailing a vine. A purple flower trembled on the last vertebra.

- [x] Open the hand
- [x] Ease the last loop back over the vine
- [ ] Wait for the flower to lift its head

In the margin　~~Pick~~　[-Untangle-] {+Put it back+}

<!-- fold open -->

**A sketch of the bone forest**

<!-- drawing-layout: width="280" -->

![Birds above the spires](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjAsInkiOjEwNywid2lkdGgiOjIzOSwiaGVpZ2h0IjoxMiwicG9pbnRzIjpbWzAsMF0sWzQyLC0xMF0sWzkwLC00XSxbMTM1LC0xMV0sWzE4MCwtNl0sWzIzOSwtMTJdXSwic3Ryb2tlQ29sb3IiOiIjMjY1NzQ5Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjkwLCJpZCI6ImZlcm4wIn0seyJ0eXBlIjoibGluZSIsIngiOjIxLCJ5IjoxMDAsIndpZHRoIjoyMCwiaGVpZ2h0Ijo3MiwicG9pbnRzIjpbWzAsMF0sWzYsLTM2XSxbLTEsLTcyXSxbMTYsLTQzXSxbMTksLTJdXSwic3Ryb2tlQ29sb3IiOiIjMjY1NzQ5Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjkxLCJpZCI6ImZlcm4xIn0seyJ0eXBlIjoibGluZSIsIngiOjU4LCJ5Ijo5OCwid2lkdGgiOjM2LCJoZWlnaHQiOjUyLCJwb2ludHMiOltbMCwwXSxbMTMsLTMzXSxbMzYsLTUxXSxbMjEsLTE4XSxbMTgsMV1dLCJzdHJva2VDb2xvciI6IiMyNjU3NDkiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6OTIsImlkIjoiZmVybjIifSx7InR5cGUiOiJsaW5lIiwieCI6OTgsInkiOjk5LCJ3aWR0aCI6MjQsImhlaWdodCI6OTksInBvaW50cyI6W1swLDBdLFs5LC00OV0sWzIsLTk5XSxbMjQsLTU4XSxbMTksLTJdXSwic3Ryb2tlQ29sb3IiOiIjMjY1NzQ5Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjkzLCJpZCI6ImZlcm4zIn0seyJ0eXBlIjoibGluZSIsIngiOjE0MSwieSI6OTgsIndpZHRoIjo0MiwiaGVpZ2h0Ijo3MiwicG9pbnRzIjpbWzAsMF0sWzE1LC00MV0sWzQyLC03Ml0sWzI3LC0zMF0sWzIwLDBdXSwic3Ryb2tlQ29sb3IiOiIjMjY1NzQ5Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjk0LCJpZCI6ImZlcm40In0seyJ0eXBlIjoibGluZSIsIngiOjE4NywieSI6OTksIndpZHRoIjozNCwiaGVpZ2h0Ijo0NiwicG9pbnRzIjpbWzAsMF0sWzE0LC0zMV0sWzM0LC00Nl0sWzIyLC0xN10sWzE1LC0yXV0sInN0cm9rZUNvbG9yIjoiIzI2NTc0OSIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjo5NSwiaWQiOiJmZXJuNSJ9LHsidHlwZSI6ImxpbmUiLCJ4IjoxNTEsInkiOjE1LCJ3aWR0aCI6MjEsImhlaWdodCI6OSwicG9pbnRzIjpbWzAsMF0sWzEwLDZdLFsyMSwtM11dLCJzdHJva2VDb2xvciI6IiNhZDM4MmUiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6OTYsImlkIjoiZmVybjYifSx7InR5cGUiOiJsaW5lIiwieCI6MTg4LCJ5IjozMCwid2lkdGgiOjIxLCJoZWlnaHQiOjksInBvaW50cyI6W1swLDBdLFs5LDddLFsyMSwtMl1dLCJzdHJva2VDb2xvciI6IiNhZDM4MmUiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6OTcsImlkIjoiZmVybjcifV0sImFwcFN0YXRlIjp7Im5hbWUiOiJraW1pbWFybyIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjZmNmYWY0In19)

1. Draw a row of curves along the ridge.
2. Add two birds beside the tallest spire.

> [!CAUTION]
> Leave the paper bare where the mist rolls in.

<!-- /fold -->

<u>What did the tip of the whip bring back?</u> <u data-blank="A vine">＿＿＿＿</u>

```input
A vine
```

> [!IMPORTANT]
> The vine is finer than a hair. Let go slowly.

---

###### Dance of the Seedling Fern

Overnight, the spires rose past the treetops and pierced the mist. At the end of Kimimaro’s shadow a real fern was unfurling, its tip still curled like a hand half closed.

![A white forest at sunrise](./featured/kimimaro.svg "First light")

A bird settled on the sturdiest white branch and folded its wings. A moment later the first song of the morning rang through the forest.

<details>
<summary>Endnote</summary>
<p><ruby>君麻呂<rt>Kimimaro</rt></ruby> · Press <kbd>Esc</kbd> to close the preview.</p>
</details>

[^kimimaro]: More Markdown examples at https://commonmark.org/help/
