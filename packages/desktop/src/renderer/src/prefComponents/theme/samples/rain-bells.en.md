---
Chapter: Silence
Journal: The Last Page of the Case File
---

# Bells in the Rain

> The recording held only rain. Even with the volume turned all the way up, I couldn’t hear the bells he spoke of.

Day thirteen
------------------

The monitors cast cold light over the files. The investigator marked the thirteen-day rule with a question mark. If one rule happened to clear two suspects, **who most wanted us to believe it?**

### Evidence to check

- [x] Seal the helicopter radio log.
- [x] Compare the handwriting in the notebook.
- [ ] When he returns, ask where the bells came from.

![A tape and a silver spoon](./featured/rain-bells.svg "The Last Page of the Case File")

*Memory returns*　Light Yagami touched the black notebook. The helicopter was still climbing. A face appeared in the glass. Seconds earlier those eyes had been looking for the killer.[^tape]

#### Thirteen days

The last rule was so precise it seemed almost considerate. L left both names on the list and turned to a clean page to design a test.

**On the roof**

>>>
Rain ran from the cuffs of a white shirt. Two people stood close together. Only one heard bells. Downstairs the sugar in a cup of coffee had dissolved.
>>>

##### Rem’s choice

Rem watched Misa. She understood the choice now, and why the man who had set it looked so certain. She picked up the pen. Fine white ash drifted past the window.

---

###### The empty chair

The monitors stayed on. A silver spoon slipped to the floor and tapped the foot of a chair. No one crouched there anymore to put one more cube of sugar in the bitter coffee.

<!-- fold -->

**A note on the last page**

    Lift  →  Door  →  Roof  →  Chair

~~Closed~~ → ==Unresolved==

<!-- /fold -->

**Journal** · The last clear note on the tape came from a silver spoon.

- [Audio clips](#rain-bells)
- [Sketch][rooftop]

<a name="rain-bells"></a>

<!-- table-layout: col-widths="1:104" -->

| Place | Audio clips | Order |
| :--- | ---: | :---: |
| Lift | 2 | 1 |
| Door | 3 | 2 |
| Roof | 7 | 3 |
| Chair | 1 | 4 |

> [!NOTE]
> Play the gaps in the rain at half speed.

Total　`tape`　$N$

$$
N = 2 + 3 + 7 + 1 = 13
$$

```yaml title="The Last Page of the Case File" {3-5} max-lines=5
log: rooftop
tape:
  Lift: 2
  Door: 3
  Roof: 7
  Chair: 1
total: 13
```

> [!WARNING]
> Keep both names until the test is complete.

<!-- tabs -->

### | Route

```mermaid
flowchart LR
  A[Lift] --> B[Door] --> C[Roof] --> D[Chair]
```

### | Audio clips

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      { "x": "Lift", "y": 2 },
      { "x": "Door", "y": 3 },
      { "x": "Roof", "y": 7 },
      { "x": "Chair", "y": 1 }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#f07479",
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
      "title": "Audio clips",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | A choice

```flowchart
st=>start: Lift
fork=>condition: Noise?
left=>operation: Mark the time
right=>operation: Keep playing
st->fork
fork(yes)->left
fork(no)->right
```

### | Dialogue

```sequence
Detective->Clerk: Any bells?
Clerk-->Detective: Only rain
```

````markdown title="PlantUML"
```plantuml
@startuml
Detective -> Clerk: Any bells?
Clerk --> Detective: Only rain
@enduml
```
````

<!-- /tabs -->

<a name="rain-bells-sketch"></a>

<!-- fold open -->

**Sketch · waveform**

<!-- drawing-layout: width="280" -->

![waveform](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjgsInkiOjYwLCJ3aWR0aCI6MjI0LCJoZWlnaHQiOjkwLCJwb2ludHMiOltbMCwwXSxbMjcsMF0sWzM2LC0xNV0sWzQ2LDddLFs1NywtMzFdLFs2OSwyM10sWzgwLC01NF0sWzk1LDM2XSxbMTA5LC05XSxbMTIyLDBdLFsxNDgsMF0sWzE1NiwtMTddLFsxNjIsMTZdLFsxNzIsLTMyXSxbMTgyLDE1XSxbMTkzLDBdLFsyMjQsMF1dLCJzdHJva2VDb2xvciI6IiNmMDc0NzkiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MTd9XSwiYXBwU3RhdGUiOnsibmFtZSI6InJhaW4tYmVsbHMiLCJ2aWV3QmFja2dyb3VuZENvbG9yIjoiIzI0MjIyNSJ9fQ==)

1. Trace the outline in pencil.
2. Add color to the waveform.

> [!TIP]
> Follow the first line. Save the details for last.

<!-- /fold -->

> [!CAUTION]
> Do not overwrite the original tape.

[-Closed-] {+Unresolved+}

<u>Who heard the bells?</u> <u data-blank="L">＿＿＿＿</u>

```input
L
```

> [!IMPORTANT]
> Keep a copy for the last listener.

<details>
<summary>The Last Page of the Case File</summary>
<p><ruby>鐘<rt>かね</rt></ruby> · Press <kbd>Esc</kbd> to leave the preview.</p>
</details>

[rooftop]: #rain-bells-sketch "Sketch"

[^tape]: Markdown reference https://commonmark.org/help/
