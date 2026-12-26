---
Character: Hinata Hyuga
Location: Hidden Leaf Village
---

# Moonlit Lions

Through the Byakugan
--------------------

One by one the windows went dark. On the ridge of the roof, Hinata heard a maple leaf scrape the tiles. It sounded like a footstep cut short.

She closed her eyes. When she opened them again, she could see the fine lines of **chakra** running down her arms to her fingertips.

> This time, let me protect you.

### Gentle Step Twin Lion Fists

Hinata lowered her stance and stepped forward. Blue flames curled around her wrists and took the shape of two lions.

---

#### A hand’s breadth

The wind lifted the leaf toward her. Just before its tip brushed the nose of the nearest lion, she opened her hands.

##### A single leaf

==It settled on her palm.== As a girl she had tried this a hundred times. The wind used to leave her holding just the stem.

###### Before sunrise

She heard footsteps behind her. Without turning around, she held out her hand. A smaller hand took the leaf, still whole.

![Chakra pathways around the Eight Trigrams](./featured/moon-lions.svg "Palm")

---

**Storyboard notes.** Draw the moment she opens her hands in four panels. Start with her eyes and end with two hands and a single leaf.[^moon-lions]

- Save the red for the maple leaf.
- Use indigo for the long hair caught in the wind.
- Put the brightest highlights in the eyes of the lions.

<!-- table-layout: col-widths="1:120" -->

| Panel | Shot | Columns |
| :--- | :--- | ---: |
| Gaze | Detail | 2 |
| Flames | Wide | 4 |
| Leaf | Close | 3 |
| Hands | Detail | 3 |

> [!NOTE]
> The wide shot takes four of the twelve columns. Leave a gap between the lion and the leaf.

>>>
Where is the brightest spot on the page?

In her eyes, and on her knuckles.
>>>

$$
2 + 4 + 3 + 3 = 12
$$

> [!TIP]
> Place the leaf and the hands before sketching the manes.

<!-- fold -->

**Pencil study**

    Roof ── Lion ── Wind ── Leaf

<!-- /fold -->

```yaml title="Four panels" {3-6} max-lines=5
paper: ivory
columns:
  gaze: 2
  flames: 4
  leaf: 3
  hands: 3
margin: left
```

> [!WARNING]
> Lower the roofline a little so it clears the eyes.

<!-- tabs -->

### | Order

```mermaid
flowchart LR
  A[Gaze] --> B[Flames] --> C[Leaf] --> D[Hands]
```

### | Width

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "panel": "Gaze",
        "columns": 2
      },
      {
        "panel": "Flames",
        "columns": 4
      },
      {
        "panel": "Leaf",
        "columns": 3
      },
      {
        "panel": "Hands",
        "columns": 3
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#8975e1",
    "cornerRadiusTopLeft": 3,
    "cornerRadiusTopRight": 3
  },
  "encoding": {
    "x": {
      "field": "panel",
      "type": "ordinal",
      "title": null,
      "sort": null,
      "axis": {
        "labelAngle": 0
      }
    },
    "y": {
      "field": "columns",
      "type": "quantitative",
      "title": "Columns"
    }
  }
}
```

### | Framing

```flowchart
st=>start: Sketch
clear=>condition: Are both hands visible?
move=>operation: Move closer
end=>end: Add color
st->clear
clear(yes)->end
clear(no)->move->clear
```

### | Dialogue

```sequence
Himawari->Hinata: Where is the leaf?
Hinata-->Himawari: Here
```

````markdown title="PlantUML"
```plantuml
@startuml
Himawari->Hinata: Where is the leaf?
Hinata-->Himawari: Here
@enduml
```
````

<!-- /tabs -->

- [x] Lay down a pale lavender wash
- [x] Darken the folds of the jacket
- [ ] Let the paper dry before erasing the pencil lines

Margin edit　~~leave~~　[-hold on-] {+let go+}

<!-- fold open -->

**Moonlight**

<!-- drawing-layout: width="280" -->

![Sunrise over the ridge](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjAsInkiOjQ1LCJ3aWR0aCI6MjY2LCJoZWlnaHQiOjQwLCJwb2ludHMiOltbMCwwXSxbMzUsOV0sWzk0LDMxXSxbMTI1LDI2XSxbMTc0LDE1XSxbMjMxLC01XSxbMjY2LC05XV0sInN0cm9rZUNvbG9yIjoiIzc0NTc4NCIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoxMTEsImlkIjoiZGF3bjExMSJ9LHsidHlwZSI6ImxpbmUiLCJ4Ijo1LCJ5Ijo2OCwid2lkdGgiOjI1OCwiaGVpZ2h0IjozMiwicG9pbnRzIjpbWzAsMF0sWzQwLDEyXSxbNzgsMjJdLFsxNzAsMTldLFsyMjAsLTJdLFsyNTgsLTEwXV0sInN0cm9rZUNvbG9yIjoiI2E5OTBiNyIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoxMTIsImlkIjoiZGF3bjExMiJ9LHsidHlwZSI6ImxpbmUiLCJ4IjoxMDYsInkiOjI5LCJ3aWR0aCI6NDQsImhlaWdodCI6NDQsInBvaW50cyI6W1swLDBdLFsxLDZdLFszLDExXSxbNiwxNl0sWzExLDE5XSxbMTYsMjFdLFsyMiwyMl0sWzI4LDIxXSxbMzMsMTldLFszOCwxNl0sWzQxLDExXSxbNDMsNl0sWzQ0LDBdLFs0MywtNl0sWzQxLC0xMV0sWzM4LC0xNl0sWzMzLC0xOV0sWzI4LC0yMV0sWzIyLC0yMl0sWzE2LC0yMV0sWzExLC0xOV0sWzYsLTE2XSxbMywtMTFdLFsxLC02XSxbMCwwXV0sInN0cm9rZUNvbG9yIjoiI2E1OTlmZiIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoxMTMsImlkIjoiZGF3bjExMyJ9XSwiYXBwU3RhdGUiOnsibmFtZSI6Im1vb24tbGlvbnMifSwiZmlsZXMiOnt9fQ==)

1. Trace the roof with two arcs.
2. Leave a white circle above the ridge.

> [!CAUTION]
> A second wash can bleed into the white while the paper is wet.

<!-- /fold -->

<u>Which panel is widest?</u> <u data-blank="Flames">＿＿＿＿</u>

```input
Flames
```

> [!IMPORTANT]
> Step back from the page. Can you still pick out the red at a glance?

<details>
<summary>End note</summary>
<p><ruby>日向雏田<rt>Hinata Hyuga</rt></ruby> · Press <kbd>Esc</kbd> to leave the preview.</p>
</details>

[^moon-lions]: An original vignette for this theme. Visit https://naruto-official.com/en for the series.
