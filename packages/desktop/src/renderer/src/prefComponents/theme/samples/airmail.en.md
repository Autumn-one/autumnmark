;;;
{"flight": "Flight 27 · Friday"}
;;;

# By Seaplane

`Air mail 27`　South Harbor → Beacon Island

The postman had never handled a letter marked **“Deliver upwards.”** A pencil arrow ran right into the stamp.

<ruby>邮<rt>mail</rt></ruby> · *Flight 27 · Friday* · `FLIGHT-27`[^airmail]

:airplane:　[Tower](#airmail)　·　[Island register][flight]

The long route
------------------

Every Friday a seaplane passed the blue mailbox on the quay. It carried papers, medicine and letters for three islands.

![A floatplane turning out to sea over Beacon Island](./featured/airmail.svg "Flight 27 · Friday")

> [!NOTE]
> The scales barely moved. No photograph inside.

> Return to South Harbor?
>
> > Go around once more. Grandpa always lives at the very top.

### Ninety-three steps

<a name="airmail"></a>

<!-- table-layout: col-widths="1:96" -->

| May | Stop | Stamp |
| :--- | :---: | ---: |
| 3 | Harbor | Blue |
| 4 | Cove | Anchor |
| 5 | Ship | Salt |
| 8 | Tower | Half |

He followed a trail the child would have known.

- A streak of faded paint at the foot of the tower.
- Half a handprint on the glass.

<!-- fold open -->

**Forwarding slip in blue**

[-Tower-] → {+Foothill+}

- [x] Dry the stamp
- [ ] Add the new address
  - [x] Check the door color

> [!TIP]
> The new number is painted on an oar. Wait for low tide to read it.

<!-- /fold -->

#### Forwarding address

The envelope said **Top of the lighthouse**. After ninety-three steps the postman learned the keeper had moved downhill.

A shower caught the postman on his way down. He tucked the envelope inside his coat. The keeper met him at the door with a towel.

His granddaughter had copied the address from an old picture. She remembered only that he lived on the floor ==nearest the stars==.

>>>
May third, blue ink. May fifth, a ring of salt aboard the lightship.

May eighth, half a red stamp. The other half is on my thumb.
>>>

The keeper took out a ~~change of address~~, soft at the corners. He’d written it out a dozen times. He liked to think she could close her eyes and ==see him keeping the light==.

> [!WARNING]
> The sea in the glass door is a reflection. The stairs end here.

**Round trip up the tower**

<!-- fold -->

**Dates on the envelope**

    03 Quay  ──  05 Ship  ──  08 Tower

<!-- /fold -->

***Flight log*** · The island is $180$ km out. Airspeed is \(120\) km per hour, the headwind \\(20\\). The return saves about $`31`$ minutes.

$$
\Delta t=60\left(\frac{180}{120-20}-\frac{180}{120+20}\right)\approx30.86\,\mathrm{min}
$$

I.  Going up, three newspapers.
II. Coming down, one reply.

1. Follow the oar
   a. Blue faces the sea
   b. White faces the hill
2. Knock twice and wait for the radio to go quiet.

```json title="Flight 27" {4-7} max-lines=7
{
  "bay": "South",
  "bags": 3,
  "forward": {
    "from": "Tower",
    "to": "Blue door"
  },
  "signature": true,
  "return": "paper boat",
  "keepFlat": true
}
```

<!-- tabs -->

#### | Address

```flowchart
st=>start: Top floor
ok=>condition: At home
a=>operation: Sign here
b=>operation: Go down
st->ok
ok(yes)->a
ok(no)->b
```

#### | Door

```sequence
Postman->Keeper: Yours
Keeper-->Postman: See the arrow
Postman->Keeper: Hers
Note over Keeper: Rain
Keeper-->Postman: Always
Postman->Keeper: Reply
Keeper-->Postman: Lend me paper
```

````markdown title="PlantUML"
```plantuml
@startuml
Postman -> Keeper: Yours
Keeper --> Postman: See the arrow
Postman -> Keeper: Hers
note over Keeper: Rain
Keeper --> Postman: Always
Postman -> Keeper: Reply
Keeper --> Postman: Lend me paper
@enduml
```
````

#### | Route

```mermaid
flowchart TD
  A[Port] --> B[Cove]
  B --> C[Ship]
  C --> D[Tower]
  D --> E[Blue door]
  E -. Reply .-> A
```

#### | Leg km

```vega-lite
{
  "width": 200,
  "height": 132,
  "data": {
    "values": [
      {
        "x": "Bay",
        "y": 35
      },
      {
        "x": "Ship",
        "y": 45
      },
      {
        "x": "Reef",
        "y": 30
      },
      {
        "x": "Isle",
        "y": 70
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#e25746",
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
      "title": "Leg km",
      "axis": {
        "tickMinStep": 1
      }
    }
  }
}
```

<!-- /tabs -->

> [!CAUTION]
> The bell is cracked. Pull the cord and all you get is feathers.

##### A paper plane

The old man folded the letter along its creases. His granddaughter had drawn a flight path under the wing in blue pencil.

The blue line looped back on itself above the tower like a knotted shoelace. The keeper put his finger on the knot.

<!-- drawing-layout: width="280" -->

![Tower](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJ0eXBlIjoibGluZSIsIngiOjAsInkiOjQ2LCJ3aWR0aCI6MjEwLCJoZWlnaHQiOjcxLCJwb2ludHMiOltbMCwwXSxbMjEwLC00Nl0sWzE3MywyNV0sWzAsMF0sWzEyMCwtM10sWzIxMCwtNDZdXSwic3Ryb2tlQ29sb3IiOiIjMzc1Zjg1Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjE5fSx7InR5cGUiOiJsaW5lIiwieCI6MTIwLCJ5Ijo0Mywid2lkdGgiOjI0LCJoZWlnaHQiOjI5LCJwb2ludHMiOltbMCwwXSxbLTIsMjldLFsyMiw3XV0sInN0cm9rZUNvbG9yIjoiI2UyNTc0NiIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyMH0seyJ0eXBlIjoibGluZSIsIngiOjQsInkiOjg0LCJ3aWR0aCI6ODUsImhlaWdodCI6NiwicG9pbnRzIjpbWzAsMF0sWzEzLC01XSxbMzMsMV0sWzQ5LC01XSxbNjQsMV0sWzg1LC0yXV0sInN0cm9rZUNvbG9yIjoiIzM3NWY4NSIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyMX0seyJ0eXBlIjoibGluZSIsIngiOjE0NiwieSI6OTMsIndpZHRoIjo3NiwiaGVpZ2h0IjoxMCwicG9pbnRzIjpbWzAsMF0sWzM2LC0xMF0sWzY1LC05XSxbNzYsMF1dLCJzdHJva2VDb2xvciI6IiMzNzVmODUiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjJ9LHsidHlwZSI6ImxpbmUiLCJ4IjoxODUsInkiOjgzLCJ3aWR0aCI6MjEsImhlaWdodCI6MzIsInBvaW50cyI6W1swLDBdLFs3LC0zMV0sWzE3LC0zMV0sWzIxLDFdXSwic3Ryb2tlQ29sb3IiOiIjZTI1NzQ2Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjIzfSx7InR5cGUiOiJyZWN0YW5nbGUiLCJ4IjoxOTEsInkiOjQ0LCJ3aWR0aCI6MTQsImhlaWdodCI6OSwic3Ryb2tlQ29sb3IiOiIjZTI1NzQ2Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjI0fSx7InR5cGUiOiJsaW5lIiwieCI6MTc2LCJ5Ijo0NSwid2lkdGgiOjE4LCJoZWlnaHQiOjEwLCJwb2ludHMiOltbMCwwXSxbLTE4LC0xMF1dLCJzdHJva2VDb2xvciI6IiMzNzVmODUiLCJzdHJva2VXaWR0aCI6Miwic2VlZCI6MjV9LHsidHlwZSI6ImxpbmUiLCJ4IjoyMTMsInkiOjQ1LCJ3aWR0aCI6MTUsImhlaWdodCI6OSwicG9pbnRzIjpbWzAsMF0sWzE1LC05XV0sInN0cm9rZUNvbG9yIjoiIzM3NWY4NSIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjoyNn0seyJ0eXBlIjoidGV4dCIsImZvbnRGYW1pbHkiOjEsInRleHQiOiJGTElHSFQgMjciLCJ4IjotNywieSI6LTQzLCJmb250U2l6ZSI6MTUsIndpZHRoIjo5My4xNDk5OTk5OTk5OTk5OSwiaGVpZ2h0IjoxOC43NSwic3Ryb2tlQ29sb3IiOiIjMzc1Zjg1Iiwic2VlZCI6NTYwfSx7InR5cGUiOiJ0ZXh0IiwiZm9udEZhbWlseSI6MSwidGV4dCI6ImlzbGFuZCIsIngiOjc3LCJ5IjotMjcsImZvbnRTaXplIjoxNiwid2lkdGgiOjY2LjI0LCJoZWlnaHQiOjIwLCJzdHJva2VDb2xvciI6IiNlMjU3NDYiLCJzZWVkIjo1NjB9LHsidHlwZSI6ImFycm93IiwieCI6MTM3LCJ5IjotMTgsIndpZHRoIjo2MCwiaGVpZ2h0IjoxNCwicG9pbnRzIjpbWzAsMF0sWzM5LDRdLFs2MCwxNF1dLCJzdHJva2VDb2xvciI6IiNlMjU3NDYiLCJlbmRBcnJvd2hlYWQiOiJhcnJvdyIsInN0cm9rZVdpZHRoIjoxLCJzZWVkIjo0M31dLCJhcHBTdGF0ZSI6eyJuYW1lIjoiYWlybWFpbCIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjZTFmMmY2In19)

> [!IMPORTANT]
> A paper boat is coming back. Please keep it flat.

<u>Where is the flight path?</u> <u data-blank="Under a wing">＿＿＿＿</u>

```input
I drew a line under my boat too. Turn it over and the two routes meet.
```

---

###### Return trip

> The wind will be with us tomorrow. I’ll fold my answer into a boat.

<a name="airmail-folio"></a>

<details>
<summary>Island register</summary>
<p><abbr title="A floatplane turning out to sea over Beacon Island">FLIGHT</abbr> · Press <kbd>Esc</kbd> to leave the preview.</p>
</details>

[flight]: #airmail-folio "Island register"

[^airmail]: The mailbag has two buckles, one for the letters and one to keep out the wind.\
    Collection FLIGHT~3~ · 3^rd^ leaf · \* Sent

    **Index** · https://example.org/airmail · <https://example.org/> · flight@example.org
