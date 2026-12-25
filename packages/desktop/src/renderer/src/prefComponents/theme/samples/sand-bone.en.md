---
Duel: Gaara and Kimimaro
Place: The grasslands
---

# Sand and Bone

Giant Sand Burial
----------------

Gaara crouched and pressed both palms into the sand. First a small circle of earth gave way. Then the whole plain sank, taking the distant treetops down a notch.

Wave after wave rolled over the grass until even Kimimaro’s white hair vanished. With the last shock of the **Giant Sand Burial**, the wind fell silent.

> A white speck appeared on the sand.<br>It was growing taller.

---

## Shield of Shukaku

Kimimaro’s spine whipped out and wound around Gaara. On his other arm, layers of bone locked into a spiral lance. **Dance of the Clematis, Flower** would bring all that force to bear on a single point.

A round-bellied figure rose between them. The lance met the ==Shield of Shukaku==. Hairline cracks ran across the sand, but the first fragments to fly were white.

---

## Dance of the Seedling Fern

A sharp crack sounded underground. One spike pierced the earth at Gaara’s feet. Two more followed. As he rode the sand into the sky, a white forest spread out beneath him.

This was **Shikotsumyaku**, the bloodline gift of the Kaguya clan. In that forest, Kimimaro could emerge from any one of the spires.

---

> The wind returned. Grains of sand whispered against the tips of the bones.

### Storyboard notes

**Framing** begins at ground level and lifts toward the horizon.[^timing]

- The wave lowers the treetops.
- The lance meets the shield.
- The forest pierces the sand.

<!-- table-layout: col-widths="1:122" -->

| Shot | First frame |
| :--- | ---: |
| Wave | 0 |
| Shield | 24 |
| Lance | 36 |
| Forest | 72 |

> [!NOTE]
> Frame numbers belong to this storyboard exercise.

#### Point of contact

>>>
Which side cracked first?

Stop on the first white splinter.
>>>

> [!TIP]
> At 24 frames per second the lance arrives half a second after the shield.

$$
(36 - 24) / 24 = 0.5
$$

<!-- fold -->

**Shot list**

    Wave → Shield → Lance → Forest

<!-- /fold -->

```yaml title="Timing sheet" {3-5} max-lines=5
fps: 24
shots:
  wave: 0
  shield: 24
  lance: 36
  forest: 72
  sunset: 96
```

> [!WARNING]
> Keep flying fragments clear of the eyes.

<!-- tabs -->

### | Clash

```mermaid
flowchart LR
  A[Wave] --> B[Shield] --> C[Lance] --> D[Forest]
```

### | Timing

```vega-lite
{
  "width": 245,
  "height": 140,
  "data": {
    "values": [
      {
        "shot": "Wave",
        "frame": 0
      },
      {
        "shot": "Shield",
        "frame": 24
      },
      {
        "shot": "Lance",
        "frame": 36
      },
      {
        "shot": "Forest",
        "frame": 72
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#b44523"
  },
  "encoding": {
    "x": {
      "field": "shot",
      "type": "ordinal",
      "sort": null,
      "title": null
    },
    "y": {
      "field": "frame",
      "type": "quantitative",
      "title": "Frame"
    }
  }
}
```

### | Defense

```flowchart
st=>start: Wave
defense=>operation: Shield
strike=>operation: Lance
forest=>end: Forest
st->defense->strike->forest
```

### | Echo

```sequence
Gaara->Sand: Raise the shield
Bone->Sand: Strike its center
Sand-->Gaara: Cracks appear
```

````markdown title="PlantUML"
```plantuml
@startuml
Gaara->Sand: Raise the shield
Bone->Sand: Strike its center
Sand-->Gaara: Cracks appear
@enduml
```
````

<!-- /tabs -->

##### Sketching the dunes

- [x] Place the horizon
- [x] Trace the dunes
- [ ] Shade the far side of the spires

Palette　~~Pure white~~　[-Grey-] {+Ivory+}

<!-- fold open -->

**Rough sketch**

<!-- drawing-layout: width="280" -->

![Dunes and spires](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJhcHBTdGF0ZSI6eyJuYW1lIjoic2FuZC1ib25lIiwidmlld0JhY2tncm91bmRDb2xvciI6IiNmYmY4ZWYifSwiZmlsZXMiOnt9LCJlbGVtZW50cyI6W3siaWQiOiJkdW5lMCIsInR5cGUiOiJsaW5lIiwieCI6NiwieSI6MjIsIndpZHRoIjoyNjYsImhlaWdodCI6ODYsImFuZ2xlIjowLCJwb2ludHMiOltbMCw4OF0sWzYwLDU2XSxbMTMyLDg0XSxbMjIzLDYxXSxbMjY2LDg2XV0sInN0cm9rZUNvbG9yIjoiI2I5NWIyMCIsImJhY2tncm91bmRDb2xvciI6InRyYW5zcGFyZW50IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Mywic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJncm91cElkcyI6W10sImZyYW1lSWQiOm51bGwsInJvdW5kbmVzcyI6bnVsbCwic2VlZCI6NDIsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NDMsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2UsInN0YXJ0QmluZGluZyI6bnVsbCwiZW5kQmluZGluZyI6bnVsbCwic3RhcnRBcnJvd2hlYWQiOm51bGwsImVuZEFycm93aGVhZCI6bnVsbCwibGFzdENvbW1pdHRlZFBvaW50IjpudWxsfSx7ImlkIjoiZHVuZTEiLCJ0eXBlIjoibGluZSIsIngiOjc2LCJ5IjoxOCwid2lkdGgiOjE3LCJoZWlnaHQiOjg2LCJhbmdsZSI6MCwicG9pbnRzIjpbWzAsNzVdLFs5LDVdLFsxNyw3MV1dLCJzdHJva2VDb2xvciI6IiMyNTYyNWIiLCJiYWNrZ3JvdW5kQ29sb3IiOiJ0cmFuc3BhcmVudCIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjMsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJyb3VuZG5lc3MiOm51bGwsInNlZWQiOjQzLCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjQ0LCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJ1cGRhdGVkIjoxLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlLCJzdGFydEJpbmRpbmciOm51bGwsImVuZEJpbmRpbmciOm51bGwsInN0YXJ0QXJyb3doZWFkIjpudWxsLCJlbmRBcnJvd2hlYWQiOm51bGwsImxhc3RDb21taXR0ZWRQb2ludCI6bnVsbH0seyJpZCI6ImR1bmUyIiwidHlwZSI6ImxpbmUiLCJ4IjoxMzAsInkiOjE4LCJ3aWR0aCI6MjIsImhlaWdodCI6ODYsImFuZ2xlIjowLCJwb2ludHMiOltbMCw4N10sWzIyLDFdLFsyMSw3NV1dLCJzdHJva2VDb2xvciI6IiMyNTYyNWIiLCJiYWNrZ3JvdW5kQ29sb3IiOiJ0cmFuc3BhcmVudCIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjMsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJyb3VuZG5lc3MiOm51bGwsInNlZWQiOjQ0LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjQ1LCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJ1cGRhdGVkIjoxLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlLCJzdGFydEJpbmRpbmciOm51bGwsImVuZEJpbmRpbmciOm51bGwsInN0YXJ0QXJyb3doZWFkIjpudWxsLCJlbmRBcnJvd2hlYWQiOm51bGwsImxhc3RDb21taXR0ZWRQb2ludCI6bnVsbH0seyJpZCI6ImR1bmUzIiwidHlwZSI6ImxpbmUiLCJ4IjoxOTIsInkiOjE4LCJ3aWR0aCI6MTgsImhlaWdodCI6ODYsImFuZ2xlIjowLCJwb2ludHMiOltbMCw2Nl0sWzEzLDEwXSxbMTgsNjNdXSwic3Ryb2tlQ29sb3IiOiIjMjU2MjViIiwiYmFja2dyb3VuZENvbG9yIjoidHJhbnNwYXJlbnQiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjozLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsImdyb3VwSWRzIjpbXSwiZnJhbWVJZCI6bnVsbCwicm91bmRuZXNzIjpudWxsLCJzZWVkIjo0NSwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo0NiwiaXNEZWxldGVkIjpmYWxzZSwiYm91bmRFbGVtZW50cyI6bnVsbCwidXBkYXRlZCI6MSwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZSwic3RhcnRCaW5kaW5nIjpudWxsLCJlbmRCaW5kaW5nIjpudWxsLCJzdGFydEFycm93aGVhZCI6bnVsbCwiZW5kQXJyb3doZWFkIjpudWxsLCJsYXN0Q29tbWl0dGVkUG9pbnQiOm51bGx9XX0=)

1. Begin with the foreground.
2. Thin the spires toward the horizon.

> [!CAUTION]
> Leave a gap for the light.

<!-- /fold -->

<u>What color were the fragments?</u> <u data-blank="White">＿＿＿＿</u>

```input
White
```

> [!IMPORTANT]
> Keep the hairline cracks in the shield.

###### Sunset Dunes

![Bone forest at dusk](./featured/sand-bone.svg "Afterglow")

<details>
<summary>End notes</summary>
<p><ruby>我愛羅<rt>Gaara</rt></ruby> · Press <kbd>Esc</kbd> to leave the preview.</p>
</details>

[^timing]: Markdown reference https://commonmark.org/help/
