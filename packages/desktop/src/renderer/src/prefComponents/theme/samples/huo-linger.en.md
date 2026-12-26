---
Chapter: Perfect World · Huo Ling’er
Place: Fire mulberry grove
---

# Fire Mulberry

Spring in the grove
-------------------

Huo Ling’er was airing the quilts when the first blossom opened. She stood on tiptoe to raise the line and a petal slipped down her collar.

Reaching for it, she remembered how someone used to tuck **fire mulberry blossoms** into her hair when she wasn’t looking.

> If he comes home today, he’ll catch the whole tree in bloom.

### A letter to Shi Hao

The sapling you planted is taller than the eaves now. I tied a swing to the thickest branch. At the top of each swing I can see the mountain pass.

![A flowering branch](./featured/huo-linger.svg "Fire Mulberry")

- [x] Replace the frayed rope
- [x] Pick up the first blossom
- [ ] Give him the letter

#### A crease in the paper

>>>
She folded the letter, then opened it again. There was room at the bottom for one more line.
>>>

##### One more line

When you come back, let’s find a longer rope.[^spring]

---

###### A light at the pass

After dark she hung a lantern outside the window. From the pass it looked like one more flower on the branch.

<!-- fold -->

**Window notes**

    Dawn → Noon → Dusk → Night

~~Dawn~~ → ==Night==

<!-- /fold -->

- Count the flowers outside the window today.
- Leave the branch by the swing for tomorrow.

<!-- table-layout: col-widths="1:125" -->

| Time | Open blossoms |
| :--- | ---: |
| Dawn | 1 |
| Noon | 3 |
| Dusk | 5 |
| Night | 8 |

> [!NOTE]
> Count only the branch outside the window.

$$
1 + 2 + 2 + 3 = 8
$$

```yaml title="Bloom log" {2-4} max-lines=4
branch:
  dawn: 1
  noon: 3
  dusk: 5
  night: 8
```

> [!WARNING]
> Latch the window before the night wind rises.

<!-- tabs -->

### | Hours

```mermaid
flowchart LR
  A[Dawn] --> B[Noon] --> C[Dusk] --> D[Night]
```

### | Bloom log

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      {
        "hour": "Dawn",
        "count": 1
      },
      {
        "hour": "Noon",
        "count": 3
      },
      {
        "hour": "Dusk",
        "count": 5
      },
      {
        "hour": "Night",
        "count": 8
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#ff9365"
  },
  "encoding": {
    "x": {
      "field": "hour",
      "type": "ordinal",
      "sort": null,
      "title": null,
      "axis": {
        "labelAngle": 0
      }
    },
    "y": {
      "field": "count",
      "type": "quantitative",
      "title": "Flowers"
    }
  }
}
```

### | Letter

```flowchart
st=>start: Pick
dry=>operation: Press
end=>end: Seal
st->dry->end
```

### | Reply

```sequence
Ling->Hao: The tree is in bloom
Hao-->Ling: Wait for me
```

````markdown title="PlantUML"
```plantuml
@startuml
Ling -> Hao: Blossom
Hao --> Ling: Reply
@enduml
```
````

<!-- /tabs -->

<!-- fold open -->

**Five petals**

<!-- drawing-layout: width="280" -->

![Fire mulberry](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJhcHBTdGF0ZSI6eyJuYW1lIjoiaHVvLWxpbmdlciIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjMjExNjFmIn0sImZpbGVzIjp7fSwiZWxlbWVudHMiOlt7ImlkIjoibXVsYmVycnktMCIsInR5cGUiOiJlbGxpcHNlIiwieCI6NjEsInkiOjE2LCJ3aWR0aCI6MzgsImhlaWdodCI6NTgsImFuZ2xlIjowLCJzdHJva2VDb2xvciI6IiNmZmI0NjciLCJiYWNrZ3JvdW5kQ29sb3IiOiIjYjUyMDIzIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJncm91cElkcyI6W10sImZyYW1lSWQiOm51bGwsInJvdW5kbmVzcyI6bnVsbCwic2VlZCI6MTg1LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjMsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJtdWxiZXJyeS0xIiwidHlwZSI6ImVsbGlwc2UiLCJ4Ijo5NC4yODY5NzgwNzAzMzAzOCwieSI6NDAuMTg0NDA1MTk2ODc2ODQsIndpZHRoIjozOCwiaGVpZ2h0Ijo1OCwiYW5nbGUiOjEuMjU2NjM3MDYxNDM1OTE3Miwic3Ryb2tlQ29sb3IiOiIjZmZiNDY3IiwiYmFja2dyb3VuZENvbG9yIjoiI2I1MjAyMyIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJyb3VuZG5lc3MiOm51bGwsInNlZWQiOjE4NiwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo0LCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJ1cGRhdGVkIjoxLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoibXVsYmVycnktMiIsInR5cGUiOiJlbGxpcHNlIiwieCI6ODEuNTcyNDgzODMwMjM2NTYsInkiOjc5LjMxNTU5NDgwMzEyMzE2LCJ3aWR0aCI6MzgsImhlaWdodCI6NTgsImFuZ2xlIjoyLjUxMzI3NDEyMjg3MTgzNDUsInN0cm9rZUNvbG9yIjoiI2ZmYjQ2NyIsImJhY2tncm91bmRDb2xvciI6IiNiNTIwMjMiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsImdyb3VwSWRzIjpbXSwiZnJhbWVJZCI6bnVsbCwicm91bmRuZXNzIjpudWxsLCJzZWVkIjoxODcsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NSwiaXNEZWxldGVkIjpmYWxzZSwiYm91bmRFbGVtZW50cyI6bnVsbCwidXBkYXRlZCI6MSwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6Im11bGJlcnJ5LTMiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjQwLjQyNzUxNjE2OTc2MzQ0LCJ5Ijo3OS4zMTU1OTQ4MDMxMjMxNiwid2lkdGgiOjM4LCJoZWlnaHQiOjU4LCJhbmdsZSI6My43Njk5MTExODQzMDc3NTE3LCJzdHJva2VDb2xvciI6IiNmZmI0NjciLCJiYWNrZ3JvdW5kQ29sb3IiOiIjYjUyMDIzIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJncm91cElkcyI6W10sImZyYW1lSWQiOm51bGwsInJvdW5kbmVzcyI6bnVsbCwic2VlZCI6MTg4LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjYsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJtdWxiZXJyeS00IiwidHlwZSI6ImVsbGlwc2UiLCJ4IjoyNy43MTMwMjE5Mjk2Njk2MjMsInkiOjQwLjE4NDQwNTE5Njg3Njg1LCJ3aWR0aCI6MzgsImhlaWdodCI6NTgsImFuZ2xlIjo1LjAyNjU0ODI0NTc0MzY2OSwic3Ryb2tlQ29sb3IiOiIjZmZiNDY3IiwiYmFja2dyb3VuZENvbG9yIjoiI2I1MjAyMyIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJyb3VuZG5lc3MiOm51bGwsInNlZWQiOjE4OSwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3LCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJ1cGRhdGVkIjoxLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoibXVsYmVycnktNSIsInR5cGUiOiJlbGxpcHNlIiwieCI6NzEsInkiOjcxLCJ3aWR0aCI6MTgsImhlaWdodCI6MTgsImFuZ2xlIjo2LjI4MzE4NTMwNzE3OTU4Niwic3Ryb2tlQ29sb3IiOiIjZmZiNDY3IiwiYmFja2dyb3VuZENvbG9yIjoiI2ZmY2U3MyIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJyb3VuZG5lc3MiOm51bGwsInNlZWQiOjE5MCwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo4LCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJ1cGRhdGVkIjoxLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfV19)

1. Sketch the center.
2. Add five petals.

> [!TIP]
> Trace a circle in the margin to summon the Vermilion Bird.

<!-- /fold -->

> [!CAUTION]
> Press gently to protect the stamens.

[-Bud-] {+Bloom+}

<u>Who is the letter for?</u> <u data-blank="Shi Hao">＿＿＿＿</u>

```input
Shi Hao
```

> [!IMPORTANT]
> Tuck the first flower inside the letter.

<details>
<summary>Pronunciation</summary>
<p><ruby>桑<rt>sāng</rt></ruby> · Press <kbd>Esc</kbd> to close the preview.</p>
</details>

[^spring]: Formatting guide https://commonmark.org/help/
