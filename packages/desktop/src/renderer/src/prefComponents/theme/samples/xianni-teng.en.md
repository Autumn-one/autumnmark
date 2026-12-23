---
Series: Renegade Immortal
Volume: 1
---

# Teng Fortress

> He left home as Tiezhu. He came back to Zhao with hair as white as snow.

The road back to Zhao
----------------

Wang Lin knew this road. As a boy, he had helped his father carry wooden bowls to market. At the crest of the hill they would sit on a flat rock and count the roofs below. Now that he had formed his **Nascent Soul**, he could reach the gate in a single step.

That one step took him four hundred years.

### A blood moon outside the walls

Torn banners snapped in the wind. From the mound of skulls, Wang Lin looked down at the gates and called out the name he had repeated in silence all those years.

==Teng Huayuan.==

![Road home](./featured/xianni-teng.svg "Road home")

- His father’s knife, the handle worn smooth.
- A cartwheel with three old cracks along the rim.
- Half a travel permit, the last line faded.[^xianni-teng]

<!-- table-layout: col-widths="1:96" -->

| Location | Distance | Field notes |
| :--- | ---: | :--- |
| Hill | 2 | Bent grass |
| Well | 5 | Stone trough |
| Gate | 11 | Torn flag |
| Home | 18 | Silent lane |

> [!NOTE]
> Only someone who had pushed a cart could see the path by the well.

#### The fall of the Teng clan

A face appeared above the wall and ducked out of sight. Wang Lin waited. On that day in his own courtyard, no one had time to run inside.

>>>
Do you remember the way back?

Follow the tracks by the well.
>>>

**Field notes** Road home · ~~Wood chips~~ → Knife marks

> [!TIP]
> Turn the map over. There is a pencil line on the back.

The old road runs eighteen li. Two li from the start, it crests the hill.

$$
d = 18 - 2 = 16
$$

<!-- fold -->

**Road home**

    Hill ── Well ── Gate ── Home

<!-- /fold -->

```yaml title="Road home" {3-5} max-lines=5
volume: 1
unit: li
observations:
  Hill: 2
  Well: 5
  Gate: 11
  Home: 18
```

> [!WARNING]
> The footbridge at the south gate is gone.

<!-- tabs -->

### | Route

```mermaid
flowchart LR
  A[Hill] --> B[Well] --> C[Gate] --> D[Home]
```

### | Distance

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "x": "Hill",
        "y": 2
      },
      {
        "x": "Well",
        "y": 5
      },
      {
        "x": "Gate",
        "y": 11
      },
      {
        "x": "Home",
        "y": 18
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#fa7964",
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
      "title": "Distance",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | Crossroads

```flowchart
st=>start: Hill
ready=>condition: Well?
a=>operation: Gate
b=>end: Home
st->ready
ready(yes)->a->b
ready(no)->b
```

### | Echo

```sequence
A->B: Do you remember the way back?
B-->A: Follow the tracks by the well.
```

````markdown title="PlantUML"
```plantuml
@startuml
A->B: Do you remember the way back?
B-->A: Follow the tracks by the well.
@enduml
```
````

<!-- /tabs -->

##### His father’s knife

He remembered his father sharpening a carving knife by the well. One dipper of water over the stone, and milky rivulets ran between the bricks.

When his father split a block of wood, he always saved the half without knots for his son.

- [x] Sketch the view at hill
- [x] Check the old notes
- [ ] Return to the last stop

In the margin　[-Wood chips-] {+Knife marks+}

<!-- fold open -->

**Ramparts · Village**

<!-- drawing-layout: width="280" -->

![Ramparts](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjYsInkiOjk1LCJ3aWR0aCI6MjM1LCJoZWlnaHQiOjUzLCJwb2ludHMiOltbMCwwXSxbMTgsLTIwXSxbNDAsLTIwXSxbNzUsLTUzXSxbOTgsLTI0XSxbMTUwLC0yNF0sWzE3NiwtMV0sWzIzNSwtMV1dLCJzdHJva2VDb2xvciI6IiNmZmNkOTciLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjN9LHsidHlwZSI6ImxpbmUiLCJ4IjoxODMsInkiOjkwLCJ3aWR0aCI6NDIsImhlaWdodCI6NDUsInBvaW50cyI6W1swLDBdLFswLC00NV0sWzQyLC00NV0sWzQyLDBdXSwic3Ryb2tlQ29sb3IiOiIjZmE3OTY0Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjI0fSx7InR5cGUiOiJsaW5lIiwieCI6MTcxLCJ5Ijo0Nywid2lkdGgiOjY1LCJoZWlnaHQiOjIyLCJwb2ludHMiOltbMCwwXSxbMzMsLTIyXSxbNjUsMF1dLCJzdHJva2VDb2xvciI6IiNmZmNkOTciLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjV9XSwiYXBwU3RhdGUiOnsibmFtZSI6InhpYW5uaS10ZW5nIiwidmlld0JhY2tncm91bmRDb2xvciI6IiMyMTE2MTkifX0=)

1. Trace the road from the well to the gate.
2. Draw a tree beside it. Leave room for two in the shade.

> [!CAUTION]
> Avoid the abandoned trail at night.

<!-- /fold -->

<u>What did he most want to see??</u> <u data-blank="The tree by the door">＿＿＿＿</u>

```input
The tree by the door
```

> [!IMPORTANT]
> Wait for the fires to die before entering the village.

---

###### Home ground

When the last fire on the wall went out, Wang Lin turned toward the village. A tree had stood in front of their house. He wanted to see if it was still there.

<details>
<summary>Road home</summary>
<p><ruby>仙逆<rt>Xiān Nì</rt></ruby> · Press <kbd>Esc</kbd> to leave the preview.</p>
</details>

[^xianni-teng]: More on Markdown at https://commonmark.org/help/
