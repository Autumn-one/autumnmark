---
Place: MÄR Heaven
Journal: Ginta Toramizu
---

# MÄR Heaven

The door to a fairy tale
--------------------------

By now Ginta could count every window of the castle in his dreams. That morning a door appeared beside the blackboard. Chalk dust spun in the sunlight. He could smell grass and hear bells in the distance.

> He stepped through before the school bell rang. The wind was stronger than he remembered.

### In his pockets

- [x] A pencil worn down to a stub
- [ ] A half-finished map

## The talking ÄRM

Someone coughed in the cave. A silver ball with a fine moustache glared up at him. Ginta picked up the chain. **Babbo** protested that a gentleman deserved better treatment. After a long pause Ginta bowed and apologized to the ball.

Each stone gave shape to a thought. The first became a hammer and a dagger. The second produced a string of ==pink bubbles==.

<!-- table-layout: col-widths="1:110" -->

| Stone | Form | Field notes |
| :--- | :--- | :--- |
| First | Hammer and dagger | Get close before striking |
| Second | Bubble launcher | Go around the shield |
| Third | Gargoyle | Ask for cover during the summons |

## Across the chessboard

The black knight advanced. Ginta drew a board in the sand and marked the team’s positions with pebbles. Babbo complained that his stone was too small and rolled forward two squares.

#### Where the bubbles landed

- The first volley hit the shield.
- The second went around it.[^map]

>>>
And the third? Babbo pointed up. Ginta’s cap was hanging from a treetop.
>>>

**Field note** — We counted the bubbles from all four rounds.

> [!NOTE]
> Two bubbles bursting at once still count as two.

$$
2 + 3 + 5 + 7 = 17
$$

> [!TIP]
> Send them downwind to turn a corner.

<!-- fold -->

**Training route**

    Camp ── Woods ── Bridge ── Board

<!-- /fold -->

```yaml title="Practice notes" {3-4} max-lines=5
unit: bubbles
rounds:
  - 2
  - 3
  - 5
  - 7
```

> [!WARNING]
> Put your cap away before firing.

<!-- tabs -->

### | Route

```mermaid
flowchart LR
  A[Camp] --> B[Bridge] --> C[Board]
```

### | Count

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "round": 1,
        "bubbles": 2
      },
      {
        "round": 2,
        "bubbles": 3
      },
      {
        "round": 3,
        "bubbles": 5
      },
      {
        "round": 4,
        "bubbles": 7
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#28508a"
  },
  "encoding": {
    "x": {
      "field": "round",
      "type": "ordinal"
    },
    "y": {
      "field": "bubbles",
      "type": "quantitative"
    }
  }
}
```

### | Strategy

```flowchart
st=>start: Babbo
cond=>condition: Shield ahead?
open=>operation: Launch bubbles
done=>end: Advance
st->cond
cond(yes)->open->done
cond(no)->done
```

### | Dialogue

```sequence
Ginta->Babbo: Where is my cap?
Babbo->Ginta: Look up.
```

````markdown title="PlantUML"
```plantuml
@startuml
Ginta -> Babbo: Ready?
Babbo -> Ginta: Always!
@enduml
```
````

<!-- /tabs -->

##### Packing up

1. Retrieve the cap.
2. Put the stones in their pouch.

~~Solo~~　[-Alone-] {+Together+}

<!-- fold open -->

**Three magic stones**

<!-- drawing-layout: width="280" -->

![Sketch of the stones](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJzdG9uZS0wIiwidHlwZSI6ImRpYW1vbmQiLCJ4IjowLCJ5IjoxNSwid2lkdGgiOjUwLCJoZWlnaHQiOjY4LCJhbmdsZSI6MCwic3Ryb2tlQ29sb3IiOiIjMTczOTZiIiwiYmFja2dyb3VuZENvbG9yIjoiI2UyNGIzNSIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjAsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJyb3VuZG5lc3MiOm51bGwsInNlZWQiOjIxLCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjQzLCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoic3RvbmUtMSIsInR5cGUiOiJkaWFtb25kIiwieCI6NjQsInkiOjAsIndpZHRoIjo1MCwiaGVpZ2h0Ijo2OCwiYW5nbGUiOjAsInN0cm9rZUNvbG9yIjoiIzE3Mzk2YiIsImJhY2tncm91bmRDb2xvciI6IiNmZmMyNGEiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsImdyb3VwSWRzIjpbXSwicm91bmRuZXNzIjpudWxsLCJzZWVkIjoyMiwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo0NCwiaXNEZWxldGVkIjpmYWxzZSwiYm91bmRFbGVtZW50cyI6bnVsbCwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6InN0b25lLTIiLCJ0eXBlIjoiZGlhbW9uZCIsIngiOjEyOCwieSI6MTUsIndpZHRoIjo1MCwiaGVpZ2h0Ijo2OCwiYW5nbGUiOjAsInN0cm9rZUNvbG9yIjoiIzE3Mzk2YiIsImJhY2tncm91bmRDb2xvciI6IiMxODhhZGUiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsImdyb3VwSWRzIjpbXSwicm91bmRuZXNzIjpudWxsLCJzZWVkIjoyMywidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo0NSwiaXNEZWxldGVkIjpmYWxzZSwiYm91bmRFbGVtZW50cyI6bnVsbCwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZX1dLCJhcHBTdGF0ZSI6eyJuYW1lIjoibWFyLWhlYXZlbiIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjZmZmY2YzIn0sImZpbGVzIjp7fX0=)

> [!CAUTION]
> The smallest one can roll out.

<!-- /fold -->

<u>How many bubbles did we launch?</u> <u data-blank="17">＿＿</u>

```input
17
```

> [!IMPORTANT]
> Thank the team before setting off tomorrow.

---

## Snow on the crown

At dawn, frost flowers had sprung up by the fire. Ginta drew them on the last page of his notebook and left room for his friends to sign.

![Winged crest](./featured/mar-heaven.svg "MÄR Heaven")

###### A page for tomorrow

Babbo rolled across the paper. Ginta took out his pencil and drew a moustache under the circle.

<details>
<summary>Bookmark</summary>
<p><ruby>銀太<rt>ギンタ</rt></ruby> · Press <kbd>Esc</kbd> to leave the preview.</p>
</details>

[^map]: An original journal entry for this theme. Markdown guide at https://commonmark.org/help/
