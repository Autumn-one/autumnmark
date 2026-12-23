---
frame: "Outer arm · Year 19"
---

# Spiral Mail

To whoever opens this letter two hundred years from now.

The first picture is labelled **“Spoiled.”** Promise you’ll come back to it when you reach the end.

>>>
By the time you read this I may look older than my father in the photographs.

I put a picture of my back in front, just to save you the trouble.
>>>

Past the beacon
------------------

From the stern window I could finally see our neighborhood. All those stars with names looked like a pinch of sand on the outer arm.

![A small window beyond the spiral](./featured/spiral-galaxy.svg "Outer arm · Year 19")

<ruby>霜<rt>frost</rt></ruby> · *Outer arm · Year 19* · `FRAME-19`[^galaxy]

:camera:　[Film](#spiral-galaxy)　·　[Window album][frame]

My first year away I put my palm against the glass. Seven years later ==my hand finally filled his print==.

> How do you know it’s the same window?
>
> > Your tooth marks are in the bottom corner.

### Frame numbers

Father took a picture from the same window every year. The first print said `A-001`. The last said **Your turn**.

He gave every print a title. _Moving Day_, before we had curtains. Then _Your First Steps_ and _First Snow_. One badly tilted photograph was called _You Grabbed the Camera_.

Half of it was a galaxy. The other half was Father’s grin.

> [!NOTE]
> The case holds two hundred.

<a name="spiral-galaxy"></a>

<!-- table-layout: col-widths="1:90" -->

| Frame | View | Caption |
| :--- | :---: | ---: |
| 001 | Sill | Move |
| 004 | Feet | Steps |
| 009 | Snow | Winter |
| 012 | Smile | Your turn |
| 019 | Print | Home |

<!-- fold open -->

**The day I got the camera**

- [x] Number the first twelve
- [ ] Reserve next year’s slot
  - [x] Date the lid

> [!TIP]
> Set the blue star on the crossbar.

<u>What belongs on the first blank frame?</u> <u data-blank="The person by the window">＿＿＿＿</u>

```input
Turn the lens a little. I want to see whether you shut one eye too.
```

<!-- /fold -->

I photographed the word ~~discard~~ too. You’ll get to know our hands.

- Father’s lines climb uphill.
- Mine slope down whenever I write home.

**Inventory for the future**

```ts title="album.ts" {4-6,10} max-lines=7
const capacity = 200
const taken = 12 + 7

function left(years: number) {
  const free = capacity - taken
  return Math.max(0, free - years)
}

for (const y of [0, 100, 181]) {
  console.log(y, left(y))
}
```

<!-- fold -->

**Negative sleeves**

    001—012    Father
    013—019    Me
    020—200    Unexposed

<!-- /fold -->

***Your place*** · Of $200$ frames Dad used \(12\). I’ve used \\(7\\). At one a year we have $`181`$ years to think.

$$
N(t)=\begin{cases}
181-t&0\le t\le181\\
0&t>181
\end{cases}
$$

> [!WARNING]
> Mist on the glass erases distant stars.

<!-- tabs -->

### | Years

```mermaid
flowchart TD
  A[Father] --> B[Child]
  B --> C[Crooked]
  C --> D[Swap]
  D --> E[Frame 19]
  E --> F[Mail]
  F -. Reply .-> A
```

### | Free

```vega-lite
{
  "width": 200,
  "height": 112,
  "data": {
    "values": [
      {
        "x": "Start",
        "y": 200
      },
      {
        "x": "Dad",
        "y": 188
      },
      {
        "x": "Now",
        "y": 181
      },
      {
        "x": "100y",
        "y": 81
      },
      {
        "x": "End",
        "y": 0
      }
    ]
  },
  "mark": {
    "type": "line",
    "color": "#bcb1ed",
    "point": true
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
      "title": "Free",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | Frost

```flowchart
st=>start: Window
ok=>condition: Frost
a=>operation: Keep it
b=>operation: Breathe
st->ok
ok(yes)->a
ok(no)->b
```

### | Dad

```sequence
Dad->Child: Ready
Child-->Dad: Yes
Dad->Child: Tilted
Note over Child: Timer
Child-->Dad: I see it
Dad->Child: What
Child-->Dad: Your face
```

````markdown title="PlantUML"
```plantuml
@startuml
Dad -> Child: Ready
Child --> Dad: Yes
Dad -> Child: Tilted
note over Child: Timer
Child --> Dad: I see it
Dad -> Child: What
Child --> Dad: Your face
@enduml
```
````

<!-- /tabs -->

> [!CAUTION]
> Leave the frost. Dad used it to line up each shot.

1. Match two frames
   a. Start with the sill
   b. Find the ice line
2. Leave half of Dad’s smile out of frame.

#### A gap in the chart

A narrow seam ran between the stars in every winter photograph. Father never wiped the frost off that window.

Close your left eye. The line of ice slides across the frame. Every year he stood just far enough to one side to leave room for me.

<!-- drawing-layout: width="280" -->

![Film](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoicmVjdGFuZ2xlIiwieCI6MCwieSI6NCwid2lkdGgiOjE1NiwiaGVpZ2h0Ijo4Niwic3Ryb2tlQ29sb3IiOiIjYmNiMWVkIiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjE5fSx7InR5cGUiOiJsaW5lIiwieCI6NzYsInkiOjMsIndpZHRoIjowLCJoZWlnaHQiOjg2LCJwb2ludHMiOltbMCwwXSxbMCw4Nl1dLCJzdHJva2VDb2xvciI6IiNiY2IxZWQiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjB9LHsidHlwZSI6ImxpbmUiLCJ4IjoxMCwieSI6NjIsIndpZHRoIjo5NiwiaGVpZ2h0IjozMCwicG9pbnRzIjpbWzAsMF0sWzI0LC0xN10sWzUxLC0zMF0sWzg3LC0yOF0sWzk2LC0xN10sWzc5LC00XSxbNTIsLTRdLFs0NCwtMTZdLFs1NiwtMjJdLFs3MCwtMjBdXSwic3Ryb2tlQ29sb3IiOiIjZmZjZDg3Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjIxfSx7InR5cGUiOiJsaW5lIiwieCI6MTAsInkiOjgwLCJ3aWR0aCI6MTQwLCJoZWlnaHQiOjE4LCJwb2ludHMiOltbMCwwXSxbNDcsLTE4XSxbOTMsLTJdLFsxMjAsLTE1XSxbMTQwLC01XV0sInN0cm9rZUNvbG9yIjoiI2JjYjFlZCIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyMn0seyJ0eXBlIjoiZWxsaXBzZSIsIngiOjQwLCJ5IjoyNywid2lkdGgiOjYsImhlaWdodCI6Niwic3Ryb2tlQ29sb3IiOiIjZmZjZDg3Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjIzfSx7InR5cGUiOiJlbGxpcHNlIiwieCI6MTI2LCJ5IjozNywid2lkdGgiOjcsImhlaWdodCI6Nywic3Ryb2tlQ29sb3IiOiIjZmZjZDg3Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjI0fSx7InR5cGUiOiJsaW5lIiwieCI6NzAsInkiOjYsIndpZHRoIjoxNCwiaGVpZ2h0Ijo4MywicG9pbnRzIjpbWzAsMF0sWzYsMTFdLFstMywyNV0sWzcsNTFdLFsyLDY4XSxbMTEsODNdXSwic3Ryb2tlQ29sb3IiOiIjYmNiMWVkIiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjI1fSx7InR5cGUiOiJyZWN0YW5nbGUiLCJ4IjoxNjgsInkiOjE4LCJ3aWR0aCI6NDQsImhlaWdodCI6NjEsInN0cm9rZUNvbG9yIjoiI2JjYjFlZCIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyNn0seyJ0eXBlIjoibGluZSIsIngiOjE2OSwieSI6MjAsIndpZHRoIjo0MiwiaGVpZ2h0IjoyOCwicG9pbnRzIjpbWzAsMF0sWzE3LDI4XSxbNDIsMV1dLCJzdHJva2VDb2xvciI6IiNmZmNkODciLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6Mjd9LHsidHlwZSI6InRleHQiLCJmb250RmFtaWx5IjoxLCJ0ZXh0IjoiQS0wMTkiLCJ4IjotNywieSI6LTQwLCJmb250U2l6ZSI6MTUsIndpZHRoIjo1MS43NDk5OTk5OTk5OTk5OSwiaGVpZ2h0IjoxOC43NSwic3Ryb2tlQ29sb3IiOiIjYmNiMWVkIiwic2VlZCI6NTYwfSx7InR5cGUiOiJ0ZXh0IiwiZm9udEZhbWlseSI6MSwidGV4dCI6ImZyb3N0IiwieCI6MTYzLCJ5IjotMjQsImZvbnRTaXplIjoxNiwid2lkdGgiOjU1LjE5OTk5OTk5OTk5OTk5NiwiaGVpZ2h0IjoyMCwic3Ryb2tlQ29sb3IiOiIjZmZjZDg3Iiwic2VlZCI6NTYwfSx7InR5cGUiOiJhcnJvdyIsIngiOjE1OCwieSI6LTE1LCJ3aWR0aCI6ODcsImhlaWdodCI6NDksInBvaW50cyI6W1swLDBdLFstNTYuNTUwMDAwMDAwMDAwMDA0LDRdLFstODcsNDldXSwic3Ryb2tlQ29sb3IiOiIjZmZjZDg3IiwiZW5kQXJyb3doZWFkIjoiYXJyb3ciLCJzdHJva2VXaWR0aCI6MSwic2VlZCI6NDN9XSwiYXBwU3RhdGUiOnsibmFtZSI6InNwaXJhbC1nYWxheHkiLCJ2aWV3QmFja2dyb3VuZENvbG9yIjoiIzIyMTkzNCJ9fQ==)

I.  Home on the left.
II. The voyage on the right.

[-Spoiled-] → {+Dad laughing+}

> [!IMPORTANT]
> Keep one edge of the window in every frame.

---

##### Today’s exposure

I breathed on the glass. The shutter clicked just as the mist crossed the seam.

###### Return address

> Follow the outer blue arm until you reach a lighted window.

<a name="spiral-galaxy-folio"></a>

<details>
<summary>Window album</summary>
<p><abbr title="A small window beyond the spiral">FRAME</abbr> · Press <kbd>Esc</kbd> to leave the preview.</p>
</details>

[frame]: #spiral-galaxy-folio "Window album"

[^galaxy]: Dad drew the arrow on the envelope. He never could tell which way up to hold a chart.\
    Collection FRAME~13~ · 13^th^ leaf · \* Keep

    **Index** · https://example.org/spiral-galaxy · <https://example.org/> · frame@example.org
