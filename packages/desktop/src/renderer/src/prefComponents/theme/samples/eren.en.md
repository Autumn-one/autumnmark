---
place: Paradis
object: Brass key
---

# Forward

The basement key
----------------

I always wore the **key** my father left me around my neck. When I ran too fast, it tapped against my ribs through my shirt. I thought that once I was tall enough to open the door, I would know what lay beyond the walls.

> After all that walking, here I am in front of the same door.

### Outside the walls

Armin’s book showed a [sea without end](#the-tree-on-the-hill). I spread the pages on the table and drew the rest of the route along the spine.

==The first cold wave made me take a step back.==

- Pack the old map
- Follow the river out of town
- Look for the sea from the hill[^eren]

<!-- table-layout: col-widths="1:102" -->

| Stop | Minutes |
| :--- | ---: |
| Home | 0 |
| Gate | 12 |
| Hill | 28 |
| Shore | 45 |

> [!NOTE]
> Times are measured from the front door.

#### Beyond the sea

>>>
Armin picked up a white shell.

He asked me to listen. All I could hear was my own breathing.
>>>

**Field note** We walked seventeen minutes from the hill to the shore.

> [!TIP]
> Subtract the last two times to find the length of the descent.

$$
45 - 28 = 17
$$

<!-- fold -->

**Coastal notes**

    Home ── Gate ── Hill ── Shore

<!-- /fold -->

```yaml title="Coastal notes" {3-5} max-lines=5
unit: Minutes
from: Home
route:
  Home: 0
  Gate: 12
  Hill: 28
  Shore: 45
```

> [!WARNING]
> Fold the map away before the tide comes in.

<!-- tabs -->

### | Route

```mermaid
flowchart LR
  A[Home] --> B[Gate] --> C[Hill] --> D[Shore]
```

### | Minutes

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "place": "Home",
        "minutes": 0
      },
      {
        "place": "Gate",
        "minutes": 12
      },
      {
        "place": "Hill",
        "minutes": 28
      },
      {
        "place": "Shore",
        "minutes": 45
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#dca775"
  },
  "encoding": {
    "x": {
      "field": "place",
      "type": "ordinal",
      "sort": null,
      "title": null
    },
    "y": {
      "field": "minutes",
      "type": "quantitative",
      "title": "Minutes"
    }
  }
}
```

### | Return

```flowchart
st=>start: Shore
next=>condition: High tide?
pause=>operation: Hill
end=>end: Home
st->next
next(yes)->pause->end
next(no)->end
```

### | Promise

```sequence
A->B: Where shall we meet?
B-->A: Hill
```

````markdown title="PlantUML"
```plantuml
@startuml
A->B: Where shall we meet?
B-->A: Hill
@enduml
```
````

<!-- /tabs -->

##### Before we leave

- [x] Wrap the three books from the basement
- [ ] Mark the route to the coast

In my pocket　~~sand~~　[-stone-] {+shell+}

<!-- fold open -->

**Sketch of the wall**

<!-- drawing-layout: width="280" -->

![Coastal notes](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJhcHBTdGF0ZSI6eyJuYW1lIjoiZXJlbiIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjMTExOTFjIn0sImZpbGVzIjp7fSwiZWxlbWVudHMiOlt7InR5cGUiOiJlbGxpcHNlIiwieCI6MTk4LCJ5IjoxNiwid2lkdGgiOjU4LCJoZWlnaHQiOjU4LCJzdHJva2VDb2xvciI6IiNmZmNhNzEiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjZmZjYTcxIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJhbmdsZSI6MCwiaWQiOiJlcmVuLTAiLCJzZWVkIjozMywidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjoyMjQsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6W10sImlzRGVsZXRlZCI6ZmFsc2UsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2UsInVwZGF0ZWQiOjF9LHsidHlwZSI6InJlY3RhbmdsZSIsIngiOjMwLCJ5Ijo1OSwid2lkdGgiOjI0MiwiaGVpZ2h0IjoyOSwic3Ryb2tlQ29sb3IiOiIjNjQ3ZjgwIiwiYmFja2dyb3VuZENvbG9yIjoidHJhbnNwYXJlbnQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsImZpbGxTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsImFuZ2xlIjowLCJpZCI6ImVyZW4tMSIsInNlZWQiOjM0LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjIyNSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpbXSwiaXNEZWxldGVkIjpmYWxzZSwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZSwidXBkYXRlZCI6MX0seyJ0eXBlIjoicmVjdGFuZ2xlIiwieCI6MTQwLCJ5Ijo1Miwid2lkdGgiOjI0LCJoZWlnaHQiOjM2LCJzdHJva2VDb2xvciI6IiM5MWFkYjAiLCJiYWNrZ3JvdW5kQ29sb3IiOiJ0cmFuc3BhcmVudCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwiZmlsbFN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwiYW5nbGUiOjAsImlkIjoiZXJlbi0yIiwic2VlZCI6MzUsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6MjI2LCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOltdLCJpc0RlbGV0ZWQiOmZhbHNlLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlLCJ1cGRhdGVkIjoxfSx7InR5cGUiOiJlbGxpcHNlIiwieCI6NDUsInkiOjEwMSwid2lkdGgiOjE2LCJoZWlnaHQiOjE2LCJzdHJva2VDb2xvciI6IiNlOWJjODQiLCJiYWNrZ3JvdW5kQ29sb3IiOiJ0cmFuc3BhcmVudCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwiZmlsbFN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwiYW5nbGUiOjAsImlkIjoiZXJlbi0zIiwic2VlZCI6MzYsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6MjI3LCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOltdLCJpc0RlbGV0ZWQiOmZhbHNlLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlLCJ1cGRhdGVkIjoxfSx7InR5cGUiOiJyZWN0YW5nbGUiLCJ4Ijo2MCwieSI6MTA4LCJ3aWR0aCI6NTMsImhlaWdodCI6Mywic3Ryb2tlQ29sb3IiOiIjZTliYzg0IiwiYmFja2dyb3VuZENvbG9yIjoidHJhbnNwYXJlbnQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsImZpbGxTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsImFuZ2xlIjowLCJpZCI6ImVyZW4tNCIsInNlZWQiOjM3LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjIyOCwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpbXSwiaXNEZWxldGVkIjpmYWxzZSwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZSwidXBkYXRlZCI6MX0seyJ0eXBlIjoicmVjdGFuZ2xlIiwieCI6MTAzLCJ5IjoxMTAsIndpZHRoIjo2LCJoZWlnaHQiOjgsInN0cm9rZUNvbG9yIjoiI2U5YmM4NCIsImJhY2tncm91bmRDb2xvciI6InRyYW5zcGFyZW50Iiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJhbmdsZSI6MCwiaWQiOiJlcmVuLTUiLCJzZWVkIjozOCwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjoyMjksImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6W10sImlzRGVsZXRlZCI6ZmFsc2UsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2UsInVwZGF0ZWQiOjF9XX0=)

1. Sketch the gate first.
2. Add the setting sun on the right.

> [!CAUTION]
> Keep the paper out of the surf.

<!-- /fold -->

<u>Where shall we meet?</u> <u data-blank="Hill">＿＿＿＿</u>

```input
Hill
```

> [!IMPORTANT]
> Be there before dark.

---

###### The tree on the hill

Grass brushed my cheek. Even with my eyes closed I could tell which way the wind was blowing.

![Birds above the wall](./featured/eren.svg "Forward")

A bird flew low enough for its shadow to cross the back of my hand.

<details>
<summary>Coastal notes</summary>
<p><ruby>向前<rt>Forward</rt></ruby> · Press <kbd>Esc</kbd> to leave the preview.</p>
</details>

[^eren]: More formatting examples at https://commonmark.org/help/
