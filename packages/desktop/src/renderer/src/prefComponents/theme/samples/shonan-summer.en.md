;;;
{"season": "Shonan summer practice", "jersey": 10}
;;;

# The Last Star

> Neither of us made the pros. I still turn around when I hear a pair of sneakers squeak on a wooden floor.

Twenty thousand shots
---------------------

On the first morning of summer break, Makoto stood under the hoop and I took the line. We agreed on a paper star for every hundred shots. By the time we got to **20,000**, we’d have a whole galaxy.

His first star went up crooked. You can still see it on the zero above the visitors’ bench.[^star]

### After school

- [x] Mop the damp patch under the backboard.
- [x] Take `50` shots from each of four spots.
- [ ] Get two ice pops before the last train.

I wore *number ten*. Makoto had no number. His name was on the back of the ~~reserve list~~, next to a tiny drawing of a left hand.

:basketball:　[Our last practice](#shonan-summer) · [Back of the tag][key]

![A wooden key tag and a bank shot](./featured/shonan-summer.svg "West door")

<a name="shonan-summer"></a>

<!-- table-layout: col-widths="1:110" -->

| Spot | Shots | Baskets | Rebound |
| :--- | ---: | ---: | :---: |
| Left corner | 50 | 28 | Right |
| Free throw | 50 | 36 | Underneath |
| Right corner | 50 | 31 | Left |
| Inside | 50 | 44 | At our feet |

> [!NOTE]
> We switched places for the last set. That row is in my handwriting.

#### The left hand

In round ninety-nine, Makoto said his wrist hurt from keeping score. My turn to chase the ball. He sank eight in a row with his left hand. The ninth slipped between my legs and rolled under the bleachers.

>>>
“You have to practice rebounding too?”

“What did you think I did down here all summer? Watch the sea?”
>>>

Reaching under the bench, I came up with a key. Two lines were carved into its wooden tag. **The last person out** was clear enough. Sweat had worn away the rest.

> [!TIP]
> Watch the spin. A left-handed bank shot kicks the other way.

***Makoto’s rule***　Misses count. Four sets of $n=50$ give us \(200\) attempts. We’re short \\(2\\) stars. That leaves $`1`$ for each of us tomorrow.

$$
\frac{20000-99\times 200}{100}=2
$$

<!-- fold -->

**Chalk on the back of the scoreboard**

    L  ○○○○○○○○×   Under the bench
    R  └───────→    Found the key here

<!-- /fold -->

```javascript title="Round 99" {2-4,8} max-lines=6
const shots = [
  { spot: 'left', hits: 28 },
  { spot: 'line', hits: 36 },
  { spot: 'right', hits: 31 },
  { spot: 'inside', hits: 44 }
]
const hits = shots.reduce((n, shot) => n + shot.hits, 0)
const attempts = shots.length * 50
console.log(hits, attempts - hits)
```

> [!WARNING]
> The west door locks behind you. Keep a hand on it until you have the key.

<!-- tabs -->

### | The way home

```mermaid
flowchart TD
  A[Gym] --> B[Downhill]
  B --> C[Level crossing]
  C --> D[Station]
  C --> E[Ice pops]
```

### | Four sets

```vega-lite
{
  "width": 248,
  "height": 148,
  "data": {
    "values": [
      { "x": "Left", "y": 28 },
      { "x": "Free throw", "y": 36 },
      { "x": "Right", "y": 31 },
      { "x": "Inside", "y": 44 }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#bc382f",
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
      "title": "Baskets",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | Lockup

```flowchart
st=>start: Pack up
ready=>condition: Anyone left
a=>operation: Pass on the key
b=>operation: Lock the door
st->ready
ready(yes)->a
ready(no)->b
```

### | At the door

```sequence
Rookie->Me: Coming back tomorrow
Me-->Rookie: See you at six
Rookie->Me: In the morning
Me-->Rookie: Before the sun comes up
```

````markdown title="PlantUML"
```plantuml
@startuml
Rookie -> Me: Coming back tomorrow
Me --> Rookie: See you at six
Rookie -> Me: In the morning
Me --> Rookie: Before the sun comes up
@enduml
```
````

<!-- /tabs -->

##### Last one out

A first-year kid appeared at the door. His red schoolbag was wider than his shoulders. His laces were loose. He couldn’t take his eyes off the ball cart.

- One ball left.
- Two tickets home.
  - Both useless once the train had gone.

I crossed out [-Lock up-] and wrote {+Leave the lights on+}.

<!-- fold open -->

**A rubbing of the key tag**

<!-- drawing-layout: width="280" -->

![The court on the key tag](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjksInkiOjcsIndpZHRoIjoyMjIsImhlaWdodCI6MTEwLCJwb2ludHMiOltbMCwwXSxbMjIyLDBdLFsyMjIsMTEwXSxbMCwxMTBdLFswLDBdXSwic3Ryb2tlQ29sb3IiOiIjMjYzOTUwIiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjIxfSx7InR5cGUiOiJsaW5lIiwieCI6MTIwLCJ5Ijo3LCJ3aWR0aCI6MCwiaGVpZ2h0IjoxMTAsInBvaW50cyI6W1swLDBdLFswLDExMF1dLCJzdHJva2VDb2xvciI6IiMyNjM5NTAiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjJ9LHsidHlwZSI6ImxpbmUiLCJ4Ijo5LCJ5Ijo0MSwid2lkdGgiOjM5LCJoZWlnaHQiOjQyLCJwb2ludHMiOltbMCwwXSxbMzksMF0sWzM5LDQyXSxbMCw0Ml1dLCJzdHJva2VDb2xvciI6IiMyNjM5NTAiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjN9LHsidHlwZSI6ImxpbmUiLCJ4IjoyMzEsInkiOjQxLCJ3aWR0aCI6MzksImhlaWdodCI6NDIsInBvaW50cyI6W1swLDBdLFstMzksMF0sWy0zOSw0Ml0sWzAsNDJdXSwic3Ryb2tlQ29sb3IiOiIjMjYzOTUwIiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjI0fSx7InR5cGUiOiJsaW5lIiwieCI6OTMsInkiOjYyLCJ3aWR0aCI6NTQsImhlaWdodCI6NDgsInBvaW50cyI6W1swLDBdLFs3LC0xN10sWzI3LC0yNF0sWzQ3LC0xN10sWzU0LDBdLFs0NywxN10sWzI3LDI0XSxbNywxN10sWzAsMF1dLCJzdHJva2VDb2xvciI6IiMyNjM5NTAiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjV9LHsidHlwZSI6ImxpbmUiLCJ4IjoyNiwieSI6NjAsIndpZHRoIjo5NCwiaGVpZ2h0IjozNSwicG9pbnRzIjpbWzAsMF0sWzMyLC0zM10sWzYzLC0xMl0sWzk0LDJdXSwic3Ryb2tlQ29sb3IiOiIjYzAzNTJjIiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjI2fV0sImFwcFN0YXRlIjp7Im5hbWUiOiJzaG9uYW4tc3VtbWVyIiwidmlld0JhY2tncm91bmRDb2xvciI6IiNmOWVkZGQifX0=)

1. Lay thin paper over the tag.
   a. Rub with the side of a pencil.
   b. Change direction near the hole for the string.
2. Read the words out loud.

> [!CAUTION]
> There’s a splinter along the edge. Mind your thumb.

<!-- /fold -->

<u>What did the second line say?</u> <u data-blank="Opens up for the first one in">＿＿＿＿</u>

```input
Opens up for the first one in.
```

> [!IMPORTANT]
> ==Six tomorrow, west door.== Bring the ball. I have the key.

---

###### Star number two hundred

We took a hundred shots each in the morning. The kid was waiting on the baseline. He caught the first rebound off the left edge. Makoto handed him the last star and pointed at the zero.

The kid stood on tiptoe and put the two stars side by side.

> “Keep the ball. I’ll meet you at the usual spot tomorrow.”

The kid bought us three ice pops that morning. The third was orange. Years later I went back to <ruby>湘南<rt>Shonan</rt></ruby>. The gym had a new lock. The woman at the shop recognized me, slid open the freezer and asked if the third one was still orange.

<a name="shonan-summer-folio"></a>

<details>
<summary>Back of the tag</summary>
<p>The school paper kept the rubbing. Press <kbd>Esc</kbd> to leave the preview.</p>
</details>

[key]: #shonan-summer-folio "Back of the tag"

[^star]: We cut the stars from old tickets. The dates are on the backs.\
    <abbr title="Shonan Basketball Club">SBC</abbr>~10~ · 99^th^ round · \* West door

    **Archive** · https://example.org/shonan-summer · <https://example.org/> · gym@example.org
