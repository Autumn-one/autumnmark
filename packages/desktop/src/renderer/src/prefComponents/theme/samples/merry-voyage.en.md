---
logbook: A letter from the East Blue
recipient: Merry
---

# Merry at Sea

> Merry, I never told you this. Even on shore I dream about the gentle roll of your deck under my feet.

The first chart
---------------

A tangerine seed rolled out of the crease when I unfolded the chart. Salt had bleached the edges. The red line out of the **East Blue** was as bright as the morning we left the village.

Remember the wind curling up the corners? Nami told me to find a paperweight. I put down the tangerine I was peeling.[^seed]

### Before we sail

- [x] Water the trees and lash the pots to the deck.
- [x] Stow `3` barrels of fresh water. Save one for the galley.
- [ ] Leave room on the back of the chart for every crewmate to sign.

We never checked off the last item. Last night I turned the chart over. Someone had signed it already. A row of nail marks ran along the edge, spaced *exactly* like the nails in your bow.

:anchor:　[The first leaves](#merry-voyage) · [Mailbag][mail]

![An old chart, a sealed letter and a tangerine seedling](./featured/merry-voyage.svg "East Blue · Unsent")

<a name="merry-voyage"></a>

<!-- table-layout: col-widths="1:96" -->

| Week | Mooring | Leaves | Observations |
| :--- | :---: | ---: | :--- |
| One | Old dock | 0 | A bump in the soil |
| Two | White Sands | 2 | A matching pair |
| Three | Windmill Port | 3 | Facing the sea |
| Four | Lighthouse | 5 | A smell of citrus |

> [!NOTE]
> I planted the seed in the enamel cup from under your porthole. The little hole in the bottom is perfect for drainage.

#### The shipwright’s notebook

At the yard they said replacing a plank was easy. But if they took out the one by the stairs, who would make that little ==creak== when somebody slipped into the galley at night?

>>>
“Shall I plane it smooth?”

“Leave it. Somebody has to guard the fridge.”
>>>

Usopp crossed out ~~squeak~~ and wrote **alarm**. The next day Sanji gave that plank a fresh coat of varnish.

> [!TIP]
> Feel along the paper. The third nail mark is the deepest. That was our first repair.

***Water account***　We filled \(3\) barrels of $20$ liters each. The cook took \\(1\\) barrel. We have $`40`$ liters left. The seedling takes only half a cup a day.

$$
V = (3-1)\times 20 = 40\,\mathrm{L}
$$

<!-- fold -->

**A slip between the pages**

    Cabin ── First step ── Creak ── Galley
                             ↑
                        Do not plane

<!-- /fold -->

```yaml title="Mail boat manifest" {3-5,8} max-lines=6
vessel: Merry
cargo:
  plant: tangerine
  leaves: 5
  container: enamel-cup
mail:
  letters: 1
  address: the-whole-sea
  postage: paid
```

> [!WARNING]
> The letter is tied to the handle. Mind the thread when you pick up the cup.

<!-- tabs -->

### | Mail route

```mermaid
flowchart TD
  A[Old chart] --> B[Envelope]
  B --> C[Harbor]
  C --> D[Mail boat]
  C --> E[Lighthouse]
```

### | Seed log

```vega-lite
{
  "width": 248,
  "height": 148,
  "data": {
    "values": [
      { "x": "Week 1", "y": 0 },
      { "x": "Week 2", "y": 2 },
      { "x": "Week 3", "y": 3 },
      { "x": "Week 4", "y": 5 }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#247575",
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
      "title": "New leaves",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | Care

```flowchart
st=>start: Check soil
ready=>condition: Dry on top
a=>operation: Water it
b=>operation: Wait a day
st->ready
ready(yes)->a
ready(no)->b
```

### | Harbor radio

```sequence
Me->Keeper: Did my letter arrive
Keeper-->Me: With a little tree
Me->Keeper: Anything on it
Keeper-->Me: A reply
```

````markdown title="PlantUML"
```plantuml
@startuml
Me -> Keeper: Did my letter arrive
Keeper --> Me: With a little tree
Me -> Keeper: Anything on it
Keeper --> Me: A reply
@enduml
```
````

<!-- /tabs -->

##### Return to sender

The postman turned the envelope over. Even a letter going to sea needed somewhere to land. I gave him three places.

- The little pier outside Syrup Village
- A channel guarded by a whale
- A harbor where ships could dock in the sky

Too far apart, he said. Where exactly did the recipient live? In the address box I crossed out [-Water Seven-] and put {+the whole sea+}.

<!-- fold open -->

**A sail in the margin**

<!-- drawing-layout: width="280" -->

![The sail in the margin](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjEyLCJ5Ijo4MCwid2lkdGgiOjIwNywiaGVpZ2h0IjoyOSwicG9pbnRzIjpbWzAsMF0sWzIwNywwXSxbMTc3LDI5XSxbMzksMjldLFswLDBdXSwic3Ryb2tlQ29sb3IiOiIjODA1MDJhIiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjIxfSx7InR5cGUiOiJsaW5lIiwieCI6MTEwLCJ5Ijo2LCJ3aWR0aCI6MCwiaGVpZ2h0Ijo3NCwicG9pbnRzIjpbWzAsMF0sWzAsNzRdXSwic3Ryb2tlQ29sb3IiOiIjODA1MDJhIiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjIyfSx7InR5cGUiOiJsaW5lIiwieCI6OTksInkiOjE5LCJ3aWR0aCI6NTEsImhlaWdodCI6NTAsInBvaW50cyI6W1swLDBdLFstNTEsNTBdLFswLDUwXSxbMCwwXV0sInN0cm9rZUNvbG9yIjoiIzgwNTAyYSIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyM30seyJ0eXBlIjoibGluZSIsIngiOjEyMSwieSI6MTQsIndpZHRoIjo2NCwiaGVpZ2h0Ijo1NSwicG9pbnRzIjpbWzAsMF0sWzQ4LDE4XSxbNjQsNTVdLFswLDU1XSxbMCwwXV0sInN0cm9rZUNvbG9yIjoiIzgwNTAyYSIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyNH0seyJ0eXBlIjoibGluZSIsIngiOjIsInkiOjExOSwid2lkdGgiOjIzMywiaGVpZ2h0Ijo5LCJwb2ludHMiOltbMCwwXSxbNDYsLTVdLFs4NywzXSxbMTQwLC0zXSxbMTczLDFdLFsyMzMsLTZdXSwic3Ryb2tlQ29sb3IiOiIjMWI3NDc0Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjI1fV0sImFwcFN0YXRlIjp7Im5hbWUiOiJtZXJyeS12b3lhZ2UiLCJ2aWV3QmFja2dyb3VuZENvbG9yIjoiI2Y4ZWJjOSJ9fQ==)

1. Fold the letter into a little sail.
   a. Keep the writing on the inside.
   b. Thread a piece of sail twine through the corner.
2. Tie the sail to the handle and send the cup to the lighthouse.

> [!CAUTION]
> Keep the sail off the seedling. It’s too young for a sea breeze.

<!-- /fold -->

<u>What address did I give?</u> <u data-blank="The whole sea">＿＿＿＿</u>

```input
I wrote down the whole sea.
```

> [!IMPORTANT]
> The keeper promised to mark it delivered once the first boat took a leaf home.

---

###### A reply

The harbor radio woke me this morning. The keeper had found a new leaf on the tree and a letter beside it. A girl learning to build boats at the lighthouse had sent me the plans for her first ship.

Two curling ram’s horns at the bow. A wobbly <ruby>メリー<rt>Merry</rt></ruby> on the back. Underneath, a single question.

> Which step in your house used to sing?

I picked up my pen and drew a tiny musical note on the third step.

<a name="merry-voyage-folio"></a>

<details>
<summary>Mailbag</summary>
<p>One blueprint, a leaf and a copy of the repair log. Press <kbd>Esc</kbd> to close.</p>
</details>

[mail]: #merry-voyage-folio "Mailbag"

[^seed]: Those tangerines were sour. We all said they were sweet in case Nami took them back.\
    <abbr title="East Blue">EB</abbr>~3~ · 4^th^ week · \* Beacon

    **Archive** · https://example.org/merry-voyage · <https://example.org/> · harbor@example.org
