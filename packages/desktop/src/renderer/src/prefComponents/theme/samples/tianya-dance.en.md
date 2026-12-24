---
Chapter: Tianshui
Journal: Moon over Tianshui
---

# A Dance in Moonlight

> If only this street went on a little farther. At the end of it she would have to call him Gui Li again.

Ten years later
------------------

The lights of Tianshui went out one at a time. Lu Xueqi slowed her steps. So did the man beside her. She thought of those nights practicing on Little Bamboo Peak. **After ten years, she could finally say his name to him.**

### Notes by moonlight

- [x] Walk to the last lantern by the river.
- [x] Say what went unsaid for ten years.
- [ ] Sheathe the sword and leave without turning back.

![Tianya and the moon by the bridge](./featured/tianya-dance.svg "Moon over Tianshui")

*Street lanterns*　A lantern swung by the bridge. Lu Xueqi knew those eyes even through the crowd. She had rehearsed the first words of their reunion so often. All she did was move over half a step to let him walk beside her.[^lanterns]

#### A familiar face

They passed shutter after shutter. At the end of the street the river held a full moon. She stopped and spoke the name she had carried for ten years.

**Tianya’s mark**

>>>
The tip of Tianya tilted and cut a deep line between them. One step away, she watched his foot hesitate.
>>>

##### The sword dance

She let go of the patterns she used in combat. Blue light traced a long arc across the moon. Petals caught in her sleeve fell so slowly that the movement might have lasted another ten years.

---

###### After the dance

A petal crossed the line on the breeze. Lu Xueqi closed her eyes and committed the sound of his footsteps to memory. By first light the riverbank held only a glimmer of water.

<!-- fold -->

**A note on the last page**

    Gate  →  Street  →  Bridge  →  Bank

~~Gui Li~~ → ==Zhang Xiaofan==

<!-- /fold -->

**Journal** · The last lantern stood on the far bank.

- [Lanterns still lit](#tianya-dance)
- [Sketch][Tianshui]

<a name="tianya-dance"></a>

<!-- table-layout: col-widths="1:104" -->

| Place | Lanterns still lit | Order |
| :--- | ---: | :---: |
| Gate | 8 | 1 |
| Street | 5 | 2 |
| Bridge | 2 | 3 |
| Bank | 1 | 4 |

> [!NOTE]
> The moon is visible from the middle of the bridge.

Total　`lanterns`　$N$

$$
N = 8 + 5 + 2 + 1 = 16
$$

```yaml title="Moon over Tianshui" {3-5} max-lines=5
log: Tianshui
lanterns:
  Gate: 8
  Street: 5
  Bridge: 2
  Bank: 1
total: 16
```

> [!WARNING]
> The steps are slick with dew.

<!-- tabs -->

### | Route

```mermaid
flowchart LR
  A[Gate] --> B[Street] --> C[Bridge] --> D[Bank]
```

### | Lanterns still lit

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      { "x": "Gate", "y": 8 },
      { "x": "Street", "y": 5 },
      { "x": "Bridge", "y": 2 },
      { "x": "Bank", "y": 1 }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#18558f",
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
      "title": "Lanterns still lit",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | A choice

```flowchart
st=>start: Gate
fork=>condition: Lantern lit?
left=>operation: Walk on
right=>operation: Stop here
st->fork
fork(yes)->left
fork(no)->right
```

### | Dialogue

```sequence
Xueqi->Gui Li: Do you remember the peak?
Gui Li-->Xueqi: I do
```

````markdown title="PlantUML"
```plantuml
@startuml
Xueqi -> Gui Li: Do you remember the peak?
Gui Li --> Xueqi: I do
@enduml
```
````

<!-- /tabs -->

<a name="tianya-dance-sketch"></a>

<!-- fold open -->

**Sketch · a sword mark**

<!-- drawing-layout: width="280" -->

![a sword mark](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjExLCJ5Ijo4NCwid2lkdGgiOjIxMiwiaGVpZ2h0Ijo2OCwicG9pbnRzIjpbWzAsMF0sWzg0LC0yN10sWzE1OSwtNTVdLFsyMTIsLTY4XSxbMTgxLC01Nl0sWzgyLC0yMF0sWzAsMF1dLCJzdHJva2VDb2xvciI6IiMxODU1OGYiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MTd9LHsidHlwZSI6ImxpbmUiLCJ4Ijo1MSwieSI6MjMsIndpZHRoIjozOCwiaGVpZ2h0Ijo2NCwicG9pbnRzIjpbWzAsMF0sWzE0LDMxXSxbOSw1MF0sWzM4LDY0XSxbMjIsMzNdLFsyNSw4XSxbMCwwXV0sInN0cm9rZUNvbG9yIjoiIzE0NmQ3OCIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoxOH0seyJ0eXBlIjoibGluZSIsIngiOjUxLCJ5Ijo3Miwid2lkdGgiOjQyLCJoZWlnaHQiOjI1LCJwb2ludHMiOltbMCwwXSxbLTYsLTExXSxbLTQyLDBdLFstMzgsMTRdLFswLDBdXSwic3Ryb2tlQ29sb3IiOiIjMTQ2ZDc4Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjE5fV0sImFwcFN0YXRlIjp7Im5hbWUiOiJ0aWFueWEtZGFuY2UiLCJ2aWV3QmFja2dyb3VuZENvbG9yIjoiI2U1ZjFmYiJ9fQ==)

1. Trace the outline in pencil.
2. Trace the sword mark in blue.

> [!TIP]
> Follow the first line. Save the details for last.

<!-- /fold -->

> [!CAUTION]
> Keep the blue tassel clear of the scabbard.

[-Gui Li-] {+Zhang Xiaofan+}

<u>Which name did she speak?</u> <u data-blank="Zhang Xiaofan">＿＿＿＿</u>

```input
Zhang Xiaofan
```

> [!IMPORTANT]
> Some names are meant for one person alone.

<details>
<summary>Moon over Tianshui</summary>
<p><ruby>天琊<rt>tiān yá</rt></ruby> · Press <kbd>Esc</kbd> to leave the preview.</p>
</details>

[Tianshui]: #tianya-dance-sketch "Sketch"

[^lanterns]: Markdown reference https://commonmark.org/help/
