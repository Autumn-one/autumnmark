---
Chapter: Kikyo’s farewell
Journal: Under the Stars
---

# Bellflowers at Dusk

> She had kept watch for so many nights. This time someone else would stay awake until dawn.

Laying down the bow
------------------

The grass stirred. A few bellflowers bent in the breeze. Inuyasha looked down and saw that her hand had relaxed around the bow. **One by one the little lights that had followed her rose into the stars.**

### Left in the grass

- [x] Gather the white-feathered arrows.
- [x] Untie the red thread from the bowstring.
- [ ] Remember her last smile.

![A bow among the bellflowers](./featured/kikyo-starlight.svg "Under the Stars")

*Forest lights*　Kikyo rested by the water. The soul collectors drifted out between the trees, tails brushing the surface. A little light waited on her sleeve.[^lights]

#### The sacred arrow

Kagome drew the string to her cheek. She knew what lay in the path of the arrow. She also knew whom she most wanted to save. Her fingers opened and a violet streak cut into the night.

**Following the light**

>>>
Inuyasha ran. A branch caught his silver hair. He didn’t look back. The lights that used to tell him Kikyo was near were all rising into the sky.
>>>

##### Under the stars

The red robe that had kept off so much wind and snow settled against her white sleeve. She could lay down the jewel and stop guiding lost souls. For a moment she was simply Kikyo.

---

###### Bellflowers again

The grass was wet by daybreak. In later years the children came to watch the stars whenever the flowers opened. One asked him the name of the flower. Softly he spoke her name again.

<!-- fold -->

**A note on the last page**

    Pines  →  Brook  →  Grass  →  Cuff

~~A memory~~ → ==A flower==

<!-- /fold -->

**Journal** · The flower and the priestess share a name.

- [Lights](#kikyo-starlight)
- [Sketch][meadow]

<a name="kikyo-starlight"></a>

<!-- table-layout: col-widths="1:104" -->

| Place | Lights | Order |
| :--- | ---: | :---: |
| Pines | 9 | 1 |
| Brook | 6 | 2 |
| Grass | 3 | 3 |
| Cuff | 1 | 4 |

> [!NOTE]
> Slacken the bowstring to free the thread.

Total　`lights`　$N$

$$
N = 9 + 6 + 3 + 1 = 19
$$

```yaml title="Under the Stars" {3-5} max-lines=5
log: meadow
lights:
  Pines: 9
  Brook: 6
  Grass: 3
  Cuff: 1
total: 19
```

> [!WARNING]
> The stream has risen. Stay on this bank.

<!-- tabs -->

### | Route

```mermaid
flowchart LR
  A[Pines] --> B[Brook] --> C[Grass] --> D[Cuff]
```

### | Lights

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      { "x": "Pines", "y": 9 },
      { "x": "Brook", "y": 6 },
      { "x": "Grass", "y": 3 },
      { "x": "Cuff", "y": 1 }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#d0b4fc",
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
      "title": "Lights",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | A choice

```flowchart
st=>start: Pines
fork=>condition: Dry yet?
left=>operation: Coil the string
right=>operation: Wait
st->fork
fork(yes)->left
fork(no)->right
```

### | Dialogue

```sequence
Child->Inuyasha: What flower is this?
Inuyasha-->Child: Kikyo
```

````markdown title="PlantUML"
```plantuml
@startuml
Child -> Inuyasha: What flower is this?
Inuyasha --> Child: Kikyo
@enduml
```
````

<!-- /tabs -->

<a name="kikyo-starlight-sketch"></a>

<!-- fold open -->

**Sketch · petals**

<!-- drawing-layout: width="280" -->

![petals](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjExMiwieSI6NTIsIndpZHRoIjoyNCwiaGVpZ2h0Ijo0NiwicG9pbnRzIjpbWzAsMF0sWy0xMiwtMjBdLFstOSwtMzNdLFswLC00Nl0sWzksLTMzXSxbMTIsLTIwXSxbMCwwXV0sInN0cm9rZUNvbG9yIjoiI2QwYjRmYyIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoxN30seyJ0eXBlIjoibGluZSIsIngiOjExMiwieSI6NTIsIndpZHRoIjo0NCwiaGVpZ2h0IjoyNCwicG9pbnRzIjpbWzAsMF0sWzE1LC0xOF0sWzI5LC0xOV0sWzQ0LC0xNF0sWzM0LC0yXSxbMjMsNV0sWzAsMF1dLCJzdHJva2VDb2xvciI6IiM4ZmRmZGQiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MTh9LHsidHlwZSI6ImxpbmUiLCJ4IjoxMTIsInkiOjUyLCJ3aWR0aCI6MjcsImhlaWdodCI6MzcsInBvaW50cyI6W1swLDBdLFsyMSw5XSxbMjcsMjFdLFsyNywzN10sWzEyLDMyXSxbMiwyM10sWzAsMF1dLCJzdHJva2VDb2xvciI6IiM4ZmRmZGQiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MTl9LHsidHlwZSI6ImxpbmUiLCJ4IjoxMTIsInkiOjUyLCJ3aWR0aCI6MjcsImhlaWdodCI6MzcsInBvaW50cyI6W1swLDBdLFstMiwyM10sWy0xMiwzMl0sWy0yNywzN10sWy0yNywyMV0sWy0yMSw5XSxbMCwwXV0sInN0cm9rZUNvbG9yIjoiIzhmZGZkZCIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyMH0seyJ0eXBlIjoibGluZSIsIngiOjExMiwieSI6NTIsIndpZHRoIjo0NCwiaGVpZ2h0IjoyNCwicG9pbnRzIjpbWzAsMF0sWy0yMyw1XSxbLTM0LC0yXSxbLTQ0LC0xNF0sWy0yOSwtMTldLFstMTUsLTE4XSxbMCwwXV0sInN0cm9rZUNvbG9yIjoiIzhmZGZkZCIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyMX1dLCJhcHBTdGF0ZSI6eyJuYW1lIjoia2lreW8tc3RhcmxpZ2h0Iiwidmlld0JhY2tncm91bmRDb2xvciI6IiMyNjI4NDQifX0=)

1. Trace the outline in pencil.
2. Add color to the petals.

> [!TIP]
> Follow the first line. Save the details for last.

<!-- /fold -->

> [!CAUTION]
> Handle the damp feathers gently.

[-A memory-] {+A flower+}

<u>Which flower bears her name?</u> <u data-blank="Bellflower">＿＿＿＿</u>

```input
Bellflower
```

> [!IMPORTANT]
> Leave the last flower where it grows.

<details>
<summary>Under the Stars</summary>
<p><ruby>桔梗<rt>ききょう</rt></ruby> · Press <kbd>Esc</kbd> to leave the preview.</p>
</details>

[meadow]: #kikyo-starlight-sketch "Sketch"

[^lights]: Markdown reference https://commonmark.org/help/
