---
series: Renegade Immortal
chapter: Sea of Devils
---

# A Gift in the Mist

The alchemy furnace
----------------

Mist crept into the cave. Wang Lin asked what else she needed to make the **Tianli pills**. Li Muwan cupped her hands to show him the shape of a furnace.

He brought one back. The mist came and went. Inside, a small fire burned steadily. She turned a page in her book of recipes and looked up just as he opened his eyes.

> They had agreed that once he formed his core, he would take her home.

### Three into one

Deep below the sea, the last thread of cold gathered among the bones. Three icy orbs fused into the seed of a single core. One step remained.

Cracks in the ward reached her feet. As Muwan pressed her hand to its centre, a ==golden light== flared behind her.

![Sea of Devils](./featured/xianni-danxin.svg)

- A recipe singed at the edge.
- A sliver of jade left after carving.
- A notebook for the trip home.[^xianni-danxin]

> [!NOTE]
> The ashes were still warm.

#### Breaking the dragon array

Blades lit up the mountain one by one. Wang Lin gathered his *divine sense* into a crimson sword. As it struck the heart of the array, every blade went dark.

>>>
Do you remember the way back?

I know the way once I see the sea.
>>>

**Notebook** — On the way home, I counted the last flecks of ~~ash~~ fire.

<!-- table-layout: col-widths="1:96" -->

| Place | Embers | Memory |
| :--- | ---: | :--- |
| Cave | 6 | Lighting the fire |
| Ward | 3 | Standing guard |
| Gate | 2 | Drawing the sword |
| Shore | 1 | Giving the jade |

> [!TIP]
> Read the entries backwards to find the path to the cave.

$$
6 - 3 - 2 = 1
$$

<!-- fold -->

**The route**

    Cave ── Ward ── Gate ── Shore

<!-- /fold -->

```yaml title="Embers" {3-5} max-lines=5
journal: A Gift in the Mist
embers:
  Cave: 6
  Ward: 3
  Gate: 2
  Shore: 1
```

> [!WARNING]
> Gather the flags before the mist closes in.

<!-- tabs -->

### | Route

```mermaid
flowchart LR
  A[Cave] --> B[Ward] --> C[Gate] --> D[Shore]
```

### | Embers

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "x": "Cave",
        "y": 6
      },
      {
        "x": "Ward",
        "y": 3
      },
      {
        "x": "Gate",
        "y": 2
      },
      {
        "x": "Shore",
        "y": 1
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#75cbbc",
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
      "title": "Embers",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | Clearing mist

```flowchart
st=>start: Cave
ready=>condition: Clear?
hold=>operation: Wait
end=>end: Shore
st->ready
ready(no)->hold->ready
ready(yes)->end
```

### | Echo

```sequence
A->B: Do you remember the way back?
B-->A: I know the way once I see the sea.
```

````markdown title="PlantUML"
```plantuml
@startuml
A->B: Do you remember the way back?
B-->A: I know the way once I see the sea.
@enduml
```
````

<!-- /tabs -->

##### Gifts at parting

At the shore Muwan held out a **jade slip**. She had carved into it every variation she could recall of the dragon array.

Wang Lin opened his hand. A drop of soul blood, wrapped in a crimson thread of his divine sense, settled between her brows.

- [x] Seal the last bottle of pills
- [x] Pack the flags
- [ ] Look back one last time

In the margin　[-Farewell-] {+Until we meet again+}

<!-- fold open -->

**Sun over the sea**

<!-- drawing-layout: width="280" -->

![Mist](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3sidHlwZSI6ImxpbmUiLCJ4IjoxMiwieSI6MTE4LCJ3aWR0aCI6MjY4LCJoZWlnaHQiOjc1LCJwb2ludHMiOltbMCwwXSxbMzQsLTMwXSxbNTQsLTE1XSxbODIsLTY3XSxbMTEwLC0xOV0sWzE0MSwtMzFdLFsxNzYsLTE1XSxbMjAzLC03NV0sWzIzOSwtMThdLFsyNjgsMF1dLCJzdHJva2VDb2xvciI6IiM4Y2RkZDEiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6NDF9LHsidHlwZSI6ImVsbGlwc2UiLCJ4IjoxMjgsInkiOjMxLCJ3aWR0aCI6MzUsImhlaWdodCI6MzUsInN0cm9rZUNvbG9yIjoiI2ZmZDQ5MyIsImJhY2tncm91bmRDb2xvciI6IiNlNTlhNGIiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInNlZWQiOjQyfSx7InR5cGUiOiJsaW5lIiwieCI6ODIsInkiOjExOSwid2lkdGgiOjE1MiwiaGVpZ2h0IjoxNCwicG9pbnRzIjpbWzAsMF0sWzgzLDBdLFs0Niw3XSxbMTUyLDE0XV0sInN0cm9rZUNvbG9yIjoiI2Q1YWM3MyIsInNlZWQiOjQzfV0sImFwcFN0YXRlIjp7Im5hbWUiOiJ4aWFubmktZGFueGluIiwidmlld0JhY2tncm91bmRDb2xvciI6IiMwNzFhMjQifX0=)

1. Trace the distant ridges.
2. Draw the last light between the peaks.

> [!CAUTION]
> The ink on the last line is still wet.

<!-- /fold -->

<u>What is carved into the jade?</u> <u data-blank="A dragon">＿＿</u>

```input
A dragon
```

> [!IMPORTANT]
> The ward travels with the jade.

---

###### After the mist

Far down the road Wang Lin realised he was still gripping the jade. He opened his hand. The scales of a dragon were pressed into his palm.

<details>
<summary>A Gift in the Mist</summary>
<p><ruby>仙逆<rt>Xiān Nì</rt></ruby> · Press <kbd>Esc</kbd> to close the preview.</p>
</details>

[^xianni-danxin]: More examples at https://commonmark.org/help/
