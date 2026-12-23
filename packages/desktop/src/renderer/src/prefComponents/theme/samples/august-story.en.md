---
date: 1999-08-01
weather: Snow, sun, northern lights
---

# August Story

> The bus pulled away. I was waving through the back window when I remembered I’d never taught it to write my name.

August 1, clear skies
---------------------

On our second day at camp it snowed. Everyone looked up. I heard two little beeps from the grass. Under a leaf, a pocket-sized screen lit up. **Looking for a partner.**

A yellow head poked out from under my arm and gave an enormous sneeze. What did snow taste like?[^snow]

### Packing list

- [x] Put the whistle and flashlight on top.
- [x] Fit a new `CR2032` battery in my watch.
- [ ] Save half the bread for the other passenger.

“My name’s He. *Like a stalk of grain.*” I wrote it in the snow with a twig. The sun came out just as I finished the last stroke. My new friend clapped both paws over the little puddle.

:butterfly:　[Receiver log](#august-story) · [Lost and found][lost]

![A tower by the lake and the character 禾 on a little screen](./featured/august-story.svg "August 1 · Lakeside")

<a name="august-story"></a>

<!-- table-layout: col-widths="1:96" -->

| Time | Place | New strokes | Total |
| :--- | :---: | :--- | ---: |
| 08:01 | Camp | Slant | 1 |
| 11:17 | Lake | Across | 2 |
| 13:05 | Woods | Down | 3 |
| 16:32 | Tower | Left and right | 5 |

> [!NOTE]
> A vertical line appeared in the woods. I kept turning the screen, thinking it was a compass needle.

#### A signal in the woods

No signs at the forks. The yellow head bobbed on ahead and turned at every corner to check on me. Once I hid behind a tree. By the time I came out, its eyes were wet.

>>>
“Why didn’t you call my name?”

“I was afraid if I opened my mouth I’d drop what I just learned.”
>>>

It opened a paw. There was the twig.

> [!TIP]
> Blow twice, softly. Wait for the second note to fade before you listen for the reply.

***Decoding***　Each message carried a single stroke. We got $1$ each at camp and the lake, then \(1\) in the woods. The last \\(2\\) arrived together. All $`5`$ bars lit up.

$$
S = 1+1+1+2 = 5
$$

<!-- fold -->

**Three guesses in the margin**

    丿   A bent antenna
    千   A thousand meters to the bus
    禾   …

<!-- /fold -->

```javascript title="The August receiver" {2-4,8} max-lines=6
const packets = [
  ['camp', 1],
  ['lake', 1],
  ['woods', 1],
  ['tower', 2]
]
let strokes = 0
for (const [, count] of packets) strokes += count
if (strokes === 5) console.log('禾')
```

> [!WARNING]
> Leave the reset button alone. We only have one copy of today.

<!-- tabs -->

### | Relay

```mermaid
flowchart TD
  A[Whistle] --> B[Tower]
  B --> C[Receiver]
  C --> D[Earphones]
  C --> E[Screen]
```

### | Signal

```vega-lite
{
  "width": 248,
  "height": 148,
  "data": {
    "values": [
      { "x": "Camp", "y": 1 },
      { "x": "Lake", "y": 2 },
      { "x": "Woods", "y": 3 },
      { "x": "Tower", "y": 5 }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#1768b9",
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
      "title": "Strokes received",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | Decoder

```flowchart
st=>start: Listen
ready=>condition: All five strokes
a=>operation: Save the name
b=>operation: Keep listening
st->ready
ready(yes)->a
ready(no)->b
```

### | Open channel

```sequence
He->Friend: Can you hear me
Friend-->He: Loud and clear
He->Friend: What are you writing
Friend-->He: Wait till you get on the bus
```

````markdown title="PlantUML"
```plantuml
@startuml
He -> Friend: Can you hear me
Friend --> He: Loud and clear
He -> Friend: What are you writing
Friend --> He: Wait till you get on the bus
@enduml
```
````

<!-- /tabs -->

##### An extra ticket

The driver finished counting heads. Was I still saving the seat beside me? I nodded and rolled the ticket up tighter.

- Window seat, one hat rescued from the wind.
- Aisle seat, half a roll.
  - Two very small tooth marks in the crust.

In my diary I changed [-Got lost-] to {+Walked me to the bus+}.

<!-- fold open -->

**Five strokes by the tower**

<!-- drawing-layout: width="280" -->

![Five strokes by the tower](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjMxLCJ5Ijo0LCJ3aWR0aCI6NjYsImhlaWdodCI6MTA4LCJwb2ludHMiOltbMCwwXSxbLTI5LDEwOF0sWzM3LDEwOF0sWzAsMF1dLCJzdHJva2VDb2xvciI6IiMxMTRlODciLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjF9LHsidHlwZSI6ImxpbmUiLCJ4IjoxNSwieSI6NjUsIndpZHRoIjo1OCwiaGVpZ2h0Ijo2MCwicG9pbnRzIjpbWzAsMF0sWzQzLDBdLFstOCwzMV0sWzMzLC0yOV0sWzQsLTI5XSxbNTAsMzFdXSwic3Ryb2tlQ29sb3IiOiIjMTE0ZTg3Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjIyfSx7InR5cGUiOiJsaW5lIiwieCI6OTgsInkiOjYsIndpZHRoIjoxNDAsImhlaWdodCI6MTEwLCJwb2ludHMiOltbMCwwXSxbMCwxMTBdLFsxNDAsMTEwXSxbMTQwLDBdLFswLDBdXSwic3Ryb2tlQ29sb3IiOiIjMTE0ZTg3Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjIzfSx7InR5cGUiOiJsaW5lIiwieCI6MTk4LCJ5IjoyNCwid2lkdGgiOjYwLCJoZWlnaHQiOjE1LCJwb2ludHMiOltbMCwwXSxbLTYwLDE1XV0sInN0cm9rZUNvbG9yIjoiI2U1OGEyNyIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyNH0seyJ0eXBlIjoibGluZSIsIngiOjEyNSwieSI6NTQsIndpZHRoIjo5MiwiaGVpZ2h0IjowLCJwb2ludHMiOltbMCwwXSxbOTIsMF1dLCJzdHJva2VDb2xvciI6IiNlNThhMjciLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjV9LHsidHlwZSI6ImxpbmUiLCJ4IjoxNjgsInkiOjMyLCJ3aWR0aCI6MCwiaGVpZ2h0Ijo3MiwicG9pbnRzIjpbWzAsMF0sWzAsNzJdXSwic3Ryb2tlQ29sb3IiOiIjZTU4YTI3Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjI2fSx7InR5cGUiOiJsaW5lIiwieCI6MTY2LCJ5Ijo1NSwid2lkdGgiOjQ2LCJoZWlnaHQiOjM4LCJwb2ludHMiOltbMCwwXSxbLTE3LDIyXSxbLTQ2LDM4XV0sInN0cm9rZUNvbG9yIjoiI2U1OGEyNyIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyN30seyJ0eXBlIjoibGluZSIsIngiOjE2OCwieSI6NTUsIndpZHRoIjo0NywiaGVpZ2h0IjozNywicG9pbnRzIjpbWzAsMF0sWzI0LDI0XSxbNDcsMzddXSwic3Ryb2tlQ29sb3IiOiIjZTU4YTI3Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjI4fV0sImFwcFN0YXRlIjp7Im5hbWUiOiJhdWd1c3Qtc3RvcnkiLCJ2aWV3QmFja2dyb3VuZENvbG9yIjoiI2UxZjVmZCJ9fQ==)

1. Hold the screen at eye level.
   a. Let the light from the hill shine through.
   b. Lay the five strokes over one another.
2. Read the word the twig wrote in the snow.

> [!CAUTION]
> The old screen is fragile. Take it out from under your water bottle.

<!-- /fold -->

<u>Which character was it practicing?</u> <u data-blank="禾">＿＿</u>

```input
It knew how to write it all along. That was my name.
```

> [!IMPORTANT]
> The last packet had been sent two minutes before we left the tower.

---

###### The second whistle

The tower was a thin wire in the distance. A ribbon of green light unfurled above the ridge before dark. I pressed play. Five strokes appeared on the glass, one by one. The last one trailed off like a little tail that couldn’t quite let go.

On the first day of school my teacher asked why I’d put down ~~one~~ three kinds of weather for August 1. Before I could explain, a short whistle came from my schoolbag.

> I reached into my pocket and ==answered with the second note==.

A golden butterfly landed on the ticket beside my name, <ruby>禾<rt>Hé</rt></ruby>. When it folded its wings, they covered the words “one way.”

<a name="august-story-folio"></a>

<details>
<summary>Lost and found</summary>
<p>One pink hat ribbon and a whistle. Press <kbd>Esc</kbd> to close the book.</p>
</details>

[lost]: #august-story-folio "Lost and found"

[^snow]: I said it was shaved ice without syrup. Could I bring some syrup next year?\
    <abbr title="Digital World">DW</abbr>~8~ · 1^st^ page · \* Hilltop camp

    **Archive** · https://example.org/august-story · <https://example.org/> · camp@example.org
