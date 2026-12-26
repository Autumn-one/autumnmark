---
Place: MÄR Heaven
Journal: Dorothy
---

# West Wind

Wind at her fingertips
----------------------

On the seventh chime Dorothy rose from the tower. She nudged her **Zephyr Broom** forward and left a whole street of lights behind her.

An unfamiliar `ÄRM` glowed in the clouds. She tugged her cap down and chased the light.

> The wind has changed. Good. I wanted to take the long way home.

### Before takeoff

- [x] Tighten the blue cord on the broom
- [ ] Find the glowing ring

## Footprints in the rain

One raindrop landed on her cap. The next hung in midair. Dorothy traced a circle through the rain.

==Two golden eyes== opened inside the ring. Toto shook out his wet fur and sniffed out a path through the fog.

<!-- table-layout: col-widths="1:110" -->

| Place | Clue | Direction |
| :--- | :--- | :--- |
| Tower | Cord | West |
| Bridge | Paw print | Below |
| Gate | Glint | Between the stones |

## A door in the dark

Toto pressed his nose against the wall. Dorothy found a cold blue bead and tugged. A river of stars opened in the stone.

#### The scattered rings

- Toto caught two with his tail.
- The others landed in the straw.[^map]

>>>
Where was the last one? Dorothy looked down. It was already on her little finger.
>>>

**Field notes** — Rings recovered on four trips.

> [!NOTE]
> Count each ring once.

$$
2 + 3 + 5 + 7 = 17
$$

> [!TIP]
> Read the engraving by moonlight.

<!-- fold -->

**Trail**

    Tower ── Bridge ── Gate

<!-- /fold -->

```yaml title="Ring inventory" {3-4} max-lines=5
unit: rings
trips:
  - 2
  - 3
  - 5
  - 7
```

> [!WARNING]
> Mind your fingers when closing the zipper.

<!-- tabs -->

### | Route

```mermaid
flowchart LR
  A[Tower] --> B[Bridge] --> C[Gate]
```

### | Count

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": { "values": [{ "trip": 1, "rings": 2 }, { "trip": 2, "rings": 3 }, { "trip": 3, "rings": 5 }, { "trip": 4, "rings": 7 }] },
  "mark": { "type": "bar", "color": "#ea8db8" },
  "encoding": {
    "x": { "field": "trip", "type": "ordinal" },
    "y": { "field": "rings", "type": "quantitative" }
  }
}
```

### | Search

```flowchart
st=>start: Toto
cond=>condition: Scent?
open=>operation: Follow
done=>end: Home
st->cond
cond(yes)->open->done
cond(no)->done
```

### | Dialogue

```sequence
Dorothy->Toto: Found it?
Toto->Dorothy: Woof!
```

````markdown title="PlantUML"
```plantuml
@startuml
Dorothy -> Toto: Ready?
Toto -> Dorothy: Woof!
@enduml
```
````

<!-- /tabs -->

##### Heading back

1. Count the rings.
2. Close the dimensional zipper.

~~Hurry~~ [-Alone-] {+Home together+}

<!-- fold open -->

**Sapphire ring**

<!-- drawing-layout: width="280" -->

![Ring sketch](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJhcHBTdGF0ZSI6eyJuYW1lIjoiZG9yb3RoeSIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjMTAxMjI4In0sImZpbGVzIjp7fSwiZWxlbWVudHMiOlt7ImlkIjoiYmFuZCIsIngiOjQwLCJ5IjozNywid2lkdGgiOjc4LCJoZWlnaHQiOjc4LCJzdHJva2VDb2xvciI6IiNmN2Q1OWEiLCJiYWNrZ3JvdW5kQ29sb3IiOiJ0cmFuc3BhcmVudCIsInR5cGUiOiJlbGxpcHNlIiwiYW5nbGUiOjAsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjMsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjAsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJyb3VuZG5lc3MiOm51bGwsInNlZWQiOjEsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6MSwiaXNEZWxldGVkIjpmYWxzZSwiYm91bmRFbGVtZW50cyI6bnVsbCwidXBkYXRlZCI6MSwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6InN0b25lIiwieCI6NjAsInkiOjEzLCJ3aWR0aCI6MzgsImhlaWdodCI6MzgsInN0cm9rZUNvbG9yIjoiI2ZmZDY5MyIsImJhY2tncm91bmRDb2xvciI6IiM0NTU0YWUiLCJ0eXBlIjoiZWxsaXBzZSIsImFuZ2xlIjowLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjozLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsImdyb3VwSWRzIjpbXSwiZnJhbWVJZCI6bnVsbCwicm91bmRuZXNzIjpudWxsLCJzZWVkIjoyLCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjIsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJnbGludCIsIngiOjY4LCJ5IjoyMCwid2lkdGgiOjEwLCJoZWlnaHQiOjEwLCJzdHJva2VDb2xvciI6IiNmZmZmZmYiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjZmZmZmZmIiwidHlwZSI6ImVsbGlwc2UiLCJhbmdsZSI6MCwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Mywic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MCwib3BhY2l0eSI6MTAwLCJncm91cElkcyI6W10sImZyYW1lSWQiOm51bGwsInJvdW5kbmVzcyI6bnVsbCwic2VlZCI6MywidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjozLCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJ1cGRhdGVkIjoxLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfV19)

> [!CAUTION]
> Keep the blue stone separate from the beads in her hair.

<!-- /fold -->

<u>How many rings did they find?</u> <u data-blank="17">＿＿</u>

```input
17
```

> [!IMPORTANT]
> Bring a treat home for Toto.

---

## Moonlit return

The moon still hung above the tower as the last streetlamp went out. Dorothy put away her broom and walked the rest of the way with Toto.

![The moonlit ring](./featured/dorothy.svg "Dorothy")

###### Wind for tomorrow

She tucked a little wind into the ring to open her window in the morning.

<details>
<summary>Bookmark</summary>
<p><ruby>桃乐丝<rt>ドロシー</rt></ruby> · Press <kbd>Esc</kbd> to leave the preview.</p>
</details>

[^map]: Original story for the theme preview. Markdown guide https://commonmark.org/help/
