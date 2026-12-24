---
Chapter: Namek
Journal: Five Minutes on Namek
---

# Golden Awakening

> Gohan had never heard that voice from his father before. It told him to run.

The sky changes color
------------------

Water lifted off the lake. Pebbles, dust and broken blades of grass hung at Goku’s shoulder. Nobody looked at a scouter. **A little ring of dust blew apart where Krillin had stood.**

### The last evacuation

- [x] Make sure Piccolo is breathing.
- [x] Carry him away without looking back.
- [ ] Keep a place for Dad on the way home.

![The skyline of Namek](./featured/namek-awakening.svg "Five Minutes on Namek")

*Porunga appears*　Seven Dragon Balls turned the grass orange. Daylight went out like a lamp. Porunga rose above the lake. Dende looked up and took care to pronounce every word of the wish.[^signals]

#### Final form

Frieza touched down without raising a speck of dust. The huge shapes had vanished. This small, quiet opponent was the one who made it hard to breathe.

**Hands to the sky**

>>>
Goku raised his arms. A point of blue light rose from the water, then another. Even the little trees whose names he didn’t know lent him a bit of strength.
>>>

##### The first transformation

Krillin’s last cry still hung in the air. Thunder rolled in from the horizon. Black hair turned gold in waves. For the first time, the legend had a friend’s face.

---

###### Countdown

The ground opened. Two figures faced each other across a burning ravine. For the people leaving Namek, every second lasted long enough to say a name over and over.

<!-- fold -->

**A note on the last page**

    Lake  →  Trees  →  Cliff  →  Island

~~Five minutes~~ → ==Until Dad gets back==

<!-- /fold -->

**Journal** · Gohan remembered the last color the lake reflected.

- [Sparks spotted](#namek-awakening)
- [Sketch][Namek]

<a name="namek-awakening"></a>

<!-- table-layout: col-widths="1:104" -->

| Place | Sparks spotted | Order |
| :--- | ---: | :---: |
| Lake | 3 | 1 |
| Trees | 5 | 2 |
| Cliff | 8 | 3 |
| Island | 13 | 4 |

> [!NOTE]
> The sparks are easier to count in the lake.

Total　`signals`　$N$

$$
N = 3 + 5 + 8 + 13 = 29
$$

```yaml title="Five Minutes on Namek" {3-5} max-lines=5
log: Namek
signals:
  Lake: 3
  Trees: 5
  Cliff: 8
  Island: 13
total: 29
```

> [!WARNING]
> The ground is about to split.

<!-- tabs -->

### | Route

```mermaid
flowchart LR
  A[Lake] --> B[Trees] --> C[Cliff] --> D[Island]
```

### | Sparks spotted

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      { "x": "Lake", "y": 3 },
      { "x": "Trees", "y": 5 },
      { "x": "Cliff", "y": 8 },
      { "x": "Island", "y": 13 }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#b53c12",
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
      "title": "Sparks spotted",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | A choice

```flowchart
st=>start: Lake
fork=>condition: Breathing?
left=>operation: Carry Piccolo
right=>operation: Listen again
st->fork
fork(yes)->left
fork(no)->right
```

### | Dialogue

```sequence
Gohan->Piccolo: Can you hear me?
Piccolo-->Gohan: Go now
```

````markdown title="PlantUML"
```plantuml
@startuml
Gohan -> Piccolo: Can you hear me?
Piccolo --> Gohan: Go now
@enduml
```
````

<!-- /tabs -->

<a name="namek-awakening-sketch"></a>

<!-- fold open -->

**Sketch · Dragon Ball**

<!-- drawing-layout: width="280" -->

![Dragon Ball](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjE2NiwieSI6NTMsIndpZHRoIjo5MiwiaGVpZ2h0Ijo5MiwicG9pbnRzIjpbWzAsMF0sWy0yLDEyXSxbLTYsMjNdLFstMTMsMzNdLFstMjMsNDBdLFstMzQsNDRdLFstNDYsNDZdLFstNTgsNDRdLFstNjksNDBdLFstNzksMzNdLFstODYsMjNdLFstOTAsMTJdLFstOTIsMF0sWy05MCwtMTJdLFstODYsLTIzXSxbLTc5LC0zM10sWy02OSwtNDBdLFstNTgsLTQ0XSxbLTQ2LC00Nl0sWy0zNCwtNDRdLFstMjMsLTQwXSxbLTEzLC0zM10sWy02LC0yM10sWy0yLC0xMl0sWzAsMF1dLCJzdHJva2VDb2xvciI6IiNiNTNjMTIiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MTd9LHsidHlwZSI6ImxpbmUiLCJ4IjoxMDgsInkiOjMwLCJ3aWR0aCI6MTksImhlaWdodCI6MTgsInBvaW50cyI6W1swLDBdLFsyLDddLFsxMCw3XSxbNCwxMV0sWzYsMThdLFswLDE0XSxbLTYsMThdLFstNCwxMV0sWy0xMCw3XSxbLTIsN10sWzAsMF1dLCJzdHJva2VDb2xvciI6IiMwOTZlNjQiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MTh9LHsidHlwZSI6ImxpbmUiLCJ4IjoxMzIsInkiOjMwLCJ3aWR0aCI6MTksImhlaWdodCI6MTgsInBvaW50cyI6W1swLDBdLFsyLDddLFsxMCw3XSxbNCwxMV0sWzYsMThdLFswLDE0XSxbLTYsMThdLFstNCwxMV0sWy0xMCw3XSxbLTIsN10sWzAsMF1dLCJzdHJva2VDb2xvciI6IiMwOTZlNjQiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MTl9LHsidHlwZSI6ImxpbmUiLCJ4IjoxMDgsInkiOjU1LCJ3aWR0aCI6MTksImhlaWdodCI6MTgsInBvaW50cyI6W1swLDBdLFsyLDddLFsxMCw3XSxbNCwxMV0sWzYsMThdLFswLDE0XSxbLTYsMThdLFstNCwxMV0sWy0xMCw3XSxbLTIsN10sWzAsMF1dLCJzdHJva2VDb2xvciI6IiMwOTZlNjQiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjB9LHsidHlwZSI6ImxpbmUiLCJ4IjoxMzIsInkiOjU1LCJ3aWR0aCI6MTksImhlaWdodCI6MTgsInBvaW50cyI6W1swLDBdLFsyLDddLFsxMCw3XSxbNCwxMV0sWzYsMThdLFswLDE0XSxbLTYsMThdLFstNCwxMV0sWy0xMCw3XSxbLTIsN10sWzAsMF1dLCJzdHJva2VDb2xvciI6IiMwOTZlNjQiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjF9XSwiYXBwU3RhdGUiOnsibmFtZSI6Im5hbWVrLWF3YWtlbmluZyIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjZWRmNGRiIn19)

1. Trace the outline in pencil.
2. Add color to the Dragon Ball.

> [!TIP]
> Follow the first line. Save the details for last.

<!-- /fold -->

> [!CAUTION]
> Steer clear of the lava.

[-Five minutes-] {+Until Dad gets back+}

<u>What color did his hair turn?</u> <u data-blank="Gold">＿＿＿＿</u>

```input
Gold
```

> [!IMPORTANT]
> There is still a seat for Dad.

<details>
<summary>Five Minutes on Namek</summary>
<p><ruby>気<rt>き</rt></ruby> · Press <kbd>Esc</kbd> to leave the preview.</p>
</details>

[Namek]: #namek-awakening-sketch "Sketch"

[^signals]: Markdown reference https://commonmark.org/help/
