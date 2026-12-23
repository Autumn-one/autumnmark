;;;
{"broth": "Ichiraku · Dawn"}
;;;

# Morning in Konoha

Before the sun reaches the stone faces on the hill, the broth at Ichiraku is already awake.

<ruby>麺<rt>noodles</rt></ruby> · *Ichiraku · Dawn* · `BROTH-03`[^dawn]

A dawn order
------------------

Teuchi pinned a wrinkled order under a bowl. Three bowls of ramen, three seats together.

The order was written on the back of a mission report. Teuchi turned it over. Only the last line was legible. Three names crowded together, their strokes overlapping, just as the three of them had tumbled through his door the first time.

The pen had gone right through the word **“together.”** Through the hole he could see Naruto on the corner, pretending to look away.

:ramen:　[Topping](#konoha-dawn)　·　[Ichiraku ledger][broth]

>>>
Please hold mine till everyone gets here.

Last time I tried waiting, I had to order a second bowl.
>>>

<a name="konoha-dawn"></a>

<!-- table-layout: col-widths="1:88" -->

| Seat | Rim | Order |
| :--- | :---: | ---: |
| Left | Blue | Egg |
| Centre | Red | Onion |
| Right | White | Wait |
| Door | Saucer | Water |

> [!NOTE]
> Amounts are per bowl.

### Prep list

- [x] Cut thick slices of fish cake
- [x] Boil an extra egg
- [ ] Wait for the last guest before dropping the noodles

Ayame reached for the ~~noodles~~. Her father lifted the curtain a finger’s width. ==The boy who never sat still was holding three seats.==

![Three steaming bowls under the shop curtain](./featured/konoha-dawn.svg "Ichiraku · Dawn")

> How did you know it was them?
>
> > The ring of broth. Nobody else has bowls that wide.

**Under the chopping board**

> [!TIP]
> Turn the pink curl to face the guest.

***Ayame’s ladle*** · From $1.2$ litres reserve \(300\) ml for the late shift. Divide the rest among \\(3\\) customers. Each gets $`300`$ ml.

$$
V_{\rm bowl}=\frac{1200-300}{3}=300\,\mathrm{mL}
$$

<!-- fold -->

**Portions in three bowls**

    Seats   ◎◎◎◎   ◎◎◎◎   ◎◎◎◎

<!-- /fold -->

```yaml title="Ichiraku booking" {4-6,9-10} max-lines=7
party: 3
counter: east
service:
  seats: together
  serve: together
  wait_for: teacher
extra:
  guest: Pakkun
  dish: saucer
  drink: water
  onions: false
```

I.  First pot for early risers.
II. Second pot for returning teams.

> [!WARNING]
> Cold noodles cling together.

<!-- tabs -->

### | Order

```mermaid
flowchart TD
  A[Curtain] --> B{All here}
  B -- Yes --> C[Noodles]
  B -- No --> D[Warm bowls]
  D --> B
  C --> E[Garnish]
  C --> F[Water]
```

### | Broth ml

```vega-lite
{
  "width": 222,
  "height": 132,
  "data": {
    "values": [
      {
        "x": "L",
        "y": 300
      },
      {
        "x": "C",
        "y": 300
      },
      {
        "x": "R",
        "y": 300
      },
      {
        "x": "Door",
        "y": 0
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#c14e25",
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
      "title": "Broth ml",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

### | Heat

```flowchart
st=>start: Order
ok=>condition: All here
a=>operation: Serve
b=>operation: Warm bowls
st->ok
ok(yes)->a
ok(no)->b
```

### | More

```sequence
Sakura->Cook: Seats
Cook-->Sakura: Three
Sakura->Cook: One more
Note over Cook: Curtain
Cook-->Sakura: Who
Sakura->Cook: Look down
Cook-->Sakura: Water bowl
```

````markdown title="PlantUML"
```plantuml
@startuml
Sakura -> Cook: Seats
Cook --> Sakura: Three
Sakura -> Cook: One more
note over Cook: Curtain
Cook --> Sakura: Who
Sakura -> Cook: Look down
Cook --> Sakura: Water bowl
@enduml
```
````

<!-- /tabs -->

<!-- fold open -->

**Counter sketch**

<!-- drawing-layout: width="280" -->

![Topping](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjAsInkiOjMxLCJ3aWR0aCI6MTIzLCJoZWlnaHQiOjQyLCJwb2ludHMiOltbMCwwXSxbMzYsNDJdLFs5Miw0Ml0sWzEyMywwXSxbMCwwXV0sInN0cm9rZUNvbG9yIjoiIzc0NTEzNSIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoxOX0seyJ0eXBlIjoibGluZSIsIngiOjgyLCJ5IjozMCwid2lkdGgiOjk0LCJoZWlnaHQiOjM2LCJwb2ludHMiOltbMCwwXSxbOTQsLTMwXSxbMiw2XV0sInN0cm9rZUNvbG9yIjoiI2MxNGUyNSIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyMH0seyJ0eXBlIjoiZWxsaXBzZSIsIngiOjE0NSwieSI6NjAsIndpZHRoIjo0OCwiaGVpZ2h0IjoxMSwic3Ryb2tlQ29sb3IiOiIjYzE0ZTI1Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjIxfSx7InR5cGUiOiJsaW5lIiwieCI6NDAsInkiOjc2LCJ3aWR0aCI6NDUsImhlaWdodCI6NSwicG9pbnRzIjpbWzAsMF0sWzEsM10sWzQ0LDNdLFs0NSwtMl1dLCJzdHJva2VDb2xvciI6IiM3NDUxMzUiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjJ9LHsidHlwZSI6ImVsbGlwc2UiLCJ4Ijo0OCwieSI6NDIsIndpZHRoIjoyNSwiaGVpZ2h0IjoxOSwic3Ryb2tlQ29sb3IiOiIjYzE0ZTI1Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjIzfSx7InR5cGUiOiJsaW5lIiwieCI6NTcsInkiOjQ3LCJ3aWR0aCI6MTEsImhlaWdodCI6OCwicG9pbnRzIjpbWzAsMF0sWzksMV0sWzgsOF0sWy0yLDddXSwic3Ryb2tlQ29sb3IiOiIjYzE0ZTI1Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjI0fSx7InR5cGUiOiJsaW5lIiwieCI6MTksInkiOjIyLCJ3aWR0aCI6OCwiaGVpZ2h0Ijo0MywicG9pbnRzIjpbWzAsMF0sWy04LC0xM10sWzAsLTI2XSxbLTcsLTQzXV0sInN0cm9rZUNvbG9yIjoiIzc0NTEzNSIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyNX0seyJ0eXBlIjoibGluZSIsIngiOjQwLCJ5IjoxOSwid2lkdGgiOjgsImhlaWdodCI6NDEsInBvaW50cyI6W1swLDBdLFstNiwtMTJdLFsyLC0yNF0sWy0yLC00MV1dLCJzdHJva2VDb2xvciI6IiM3NDUxMzUiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjZ9LHsidHlwZSI6ImxpbmUiLCJ4IjoxNDQsInkiOjY1LCJ3aWR0aCI6NTAsImhlaWdodCI6MTQsInBvaW50cyI6W1swLDBdLFsxMCwxNF0sWzQxLDE0XSxbNTAsMV1dLCJzdHJva2VDb2xvciI6IiM3NDUxMzUiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6Mjd9LHsidHlwZSI6InRleHQiLCJmb250RmFtaWx5IjoxLCJ0ZXh0IjoiSUNISVJBS1UiLCJ4IjotNywieSI6LTY1LCJmb250U2l6ZSI6MTUsIndpZHRoIjo4Mi44LCJoZWlnaHQiOjE4Ljc1LCJzdHJva2VDb2xvciI6IiM3NDUxMzUiLCJzZWVkIjo1NjB9LHsidHlwZSI6InRleHQiLCJmb250RmFtaWx5IjoxLCJ0ZXh0Ijoid2F0ZXIiLCJ4Ijo3NywieSI6LTQ5LCJmb250U2l6ZSI6MTYsIndpZHRoIjo1NS4xOTk5OTk5OTk5OTk5OTYsImhlaWdodCI6MjAsInN0cm9rZUNvbG9yIjoiI2MxNGUyNSIsInNlZWQiOjU2MH0seyJ0eXBlIjoiYXJyb3ciLCJ4IjoxMjgsInkiOi00MCwid2lkdGgiOjQ2LCJoZWlnaHQiOjk3LCJwb2ludHMiOltbMCwwXSxbMjkuOTAwMDAwMDAwMDAwMDAyLDRdLFs0Niw5N11dLCJzdHJva2VDb2xvciI6IiNjMTRlMjUiLCJlbmRBcnJvd2hlYWQiOiJhcnJvdyIsInN0cm9rZVdpZHRoIjoxLCJzZWVkIjo0M31dLCJhcHBTdGF0ZSI6eyJuYW1lIjoia29ub2hhLWRhd24iLCJ2aWV3QmFja2dyb3VuZENvbG9yIjoiI2ZiZjBkNCJ9fQ==)

1. Listen for footsteps
   a. Splashing means Naruto
   b. Two steps and a pause for Sakura
2. Lift the curtain when you hear claws.

> [!CAUTION]
> No onion in the saucer. Pakkun sneezes.

<!-- /fold -->

#### The late arrival

Naruto had split his chopsticks. Sakura was counting sparrows. Kakashi finally lifted the curtain with a story that would take some explaining.

Before Kakashi finished, a wet nose poked under the curtain.

- A forehead protector round its neck.
- A menu between its teeth.

[-Serve singly-] → {+Together+}

- [x] Set three stools
- [ ] Refresh Pakkun’s water
  - [x] Rinse the saucer

<u>Who reached for chopsticks first?</u> <u data-blank="Naruto">＿＿＿＿</u>

```input
He’d rubbed them warm between his palms before the noodles came.
```

> [!IMPORTANT]
> No broth in the bowl by the door.

##### A fourth bowl

Teuchi slid a small bowl of water to the dog in a forehead protector waiting at the door.

---

Pakkun finished drinking while the three were still arguing over who got an extra slice. Teuchi quietly ate the last one.

###### Opening time

> The **open** sign caught the first ray of sunshine.

<a name="konoha-dawn-folio"></a>

<details>
<summary>Ichiraku ledger</summary>
<p><abbr title="Three steaming bowls under the shop curtain">BROTH</abbr> · Press <kbd>Esc</kbd> to leave the preview.</p>
</details>

[broth]: #konoha-dawn-folio "Ichiraku ledger"

[^dawn]: Team Seven has its own page. A smile takes the place of the balance due.\
    Collection BROTH~7~ · 7^th^ leaf · \* Ichi

    **Index** · https://example.org/konoha-dawn · <https://example.org/> · broth@example.org
