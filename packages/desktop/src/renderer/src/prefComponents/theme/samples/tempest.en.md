---
place: The coast
time: Before the storm
---

# Blast of Tempest

A letter from the island
------------------------

The tide left a bottle on the sand. Salt water had blurred one corner of the letter inside, but the signature was clear. **Hakaze Kusaribe** was writing from a deserted island.

> Across this stretch of ocean, the tide we hear might belong to different hours.

Mahiro held the wooden doll to his ear. First came a rustle, like a page turning somewhere far away. Then a girl's voice came through the wind.

### Tide notes

- [x] Lay the letter out to dry.
- [ ] Mark the next low tide.

## Black iron wings

A butterfly landed on Yoshino's sleeve as he left the cemetery. It beat its wings twice and grew unexpectedly heavy. When he looked up, the street had fallen silent.

A thousand wings caught the last of the sun on the power lines. Tiny black fragments struck the pavement with the bright sound of metal.

## Two trees

If the world was a stage, who had written their lines? Yoshino drew two trees in a notebook and turned one upside down.

<!-- table-layout: col-widths="1:140" -->

| Tree | Power | In the margins |
| :--- | :--- | :--- |
| Genesis | Protection and order | Offerings, buds, barriers |
| Exodus | Destruction | Fruit, broken chains, blades |

#### Echoes at sea

- The bells on shore
- The tide on the island
- An answer from the doll[^tide]

>>>
The roots of the two trees met when he closed the book.
>>>

Hakaze asked us to measure ==the gaps between waves==.

> [!NOTE]
> Start timing at the first wave.

$$
(6 + 8 + 7 + 11) / 4 = 8
$$

> [!TIP]
> Compare the logs from both shores.

<!-- fold -->

**Drift route**

    Island ── Current ── Coast

<!-- /fold -->

```yaml title="Tides" {3-4} max-lines=5
unit: seconds
intervals:
  - 6
  - 8
  - 7
  - 11
```

> [!WARNING]
> The wind is changing. Put the journal away.

<!-- tabs -->

### | Route

```mermaid
flowchart LR
  A[Island] --> B[Current]
  B --> C[Coast]
```

### | Tide

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {"wave": 1, "seconds": 6},
      {"wave": 2, "seconds": 8},
      {"wave": 3, "seconds": 7},
      {"wave": 4, "seconds": 11}
    ]
  },
  "mark": {"type": "bar", "color": "#e47860"},
  "encoding": {
    "x": {"field": "wave", "type": "ordinal"},
    "y": {"field": "seconds", "type": "quantitative"}
  }
}
```

### | Signal

```flowchart
st=>start: Doll
cond=>condition: Signal?
open=>operation: Walk to shore
done=>end: Answer
st->cond
cond(no)->open->done
cond(yes)->done
```

### | Voices

```sequence
Hakaze->Mahiro: Can you hear me?
Mahiro->Hakaze: Yes.
```

````markdown title="PlantUML"
```plantuml
@startuml
Hakaze -> Mahiro: Can you hear me?
Mahiro -> Hakaze: Yes.
@enduml
```
````

<!-- /tabs -->

##### Reply

1. Roll up the letter.
2. Fit the cork.

~~Recipient~~ [-Island-] {+Hakaze+}

<!-- fold open -->

**Waves**

<!-- drawing-layout: width="280" -->

![Waves](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJ3YXZlLTAiLCJ0eXBlIjoibGluZSIsIngiOjEyLCJ5IjozNSwid2lkdGgiOjIxMiwiaGVpZ2h0IjoyMywiYW5nbGUiOjAsInN0cm9rZUNvbG9yIjoiI2VmODE1ZiIsImJhY2tncm91bmRDb2xvciI6InRyYW5zcGFyZW50IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJncm91cElkcyI6W10sInNlZWQiOjI1NSwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjoxLCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJ1cGRhdGVkIjoxLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlLCJwb2ludHMiOltbMCwwXSxbMjgsLTEwXSxbNjAsMTNdLFs5NCwtN10sWzEyOCwxMV0sWzE3MSwtMTBdLFsyMTIsMF1dLCJsYXN0Q29tbWl0dGVkUG9pbnQiOm51bGwsInN0YXJ0QmluZGluZyI6bnVsbCwiZW5kQmluZGluZyI6bnVsbCwic3RhcnRBcnJvd2hlYWQiOm51bGwsImVuZEFycm93aGVhZCI6bnVsbH0seyJpZCI6IndhdmUtMSIsInR5cGUiOiJsaW5lIiwieCI6MTgsInkiOjU1LCJ3aWR0aCI6MjEyLCJoZWlnaHQiOjIzLCJhbmdsZSI6MCwic3Ryb2tlQ29sb3IiOiIjNTg5Y2FhIiwiYmFja2dyb3VuZENvbG9yIjoidHJhbnNwYXJlbnQiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsImdyb3VwSWRzIjpbXSwic2VlZCI6MjU1LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjEsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2UsInBvaW50cyI6W1swLDBdLFsyOCwtMTBdLFs2MCwxM10sWzk0LC03XSxbMTI4LDExXSxbMTcxLC0xMF0sWzIxMiwwXV0sImxhc3RDb21taXR0ZWRQb2ludCI6bnVsbCwic3RhcnRCaW5kaW5nIjpudWxsLCJlbmRCaW5kaW5nIjpudWxsLCJzdGFydEFycm93aGVhZCI6bnVsbCwiZW5kQXJyb3doZWFkIjpudWxsfSx7ImlkIjoid2F2ZS0yIiwidHlwZSI6ImxpbmUiLCJ4IjoyNCwieSI6NzUsIndpZHRoIjoyMTIsImhlaWdodCI6MjMsImFuZ2xlIjowLCJzdHJva2VDb2xvciI6IiMzOTg1YTUiLCJiYWNrZ3JvdW5kQ29sb3IiOiJ0cmFuc3BhcmVudCIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJzZWVkIjoyNTUsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6MSwiaXNEZWxldGVkIjpmYWxzZSwiYm91bmRFbGVtZW50cyI6bnVsbCwidXBkYXRlZCI6MSwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZSwicG9pbnRzIjpbWzAsMF0sWzI4LC0xMF0sWzYwLDEzXSxbOTQsLTddLFsxMjgsMTFdLFsxNzEsLTEwXSxbMjEyLDBdXSwibGFzdENvbW1pdHRlZFBvaW50IjpudWxsLCJzdGFydEJpbmRpbmciOm51bGwsImVuZEJpbmRpbmciOm51bGwsInN0YXJ0QXJyb3doZWFkIjpudWxsLCJlbmRBcnJvd2hlYWQiOm51bGx9XSwiYXBwU3RhdGUiOnsidmlld0JhY2tncm91bmRDb2xvciI6IiNmYWY4ZjIiLCJuYW1lIjoidGVtcGVzdCJ9fQ==)

> [!CAUTION]
> The last wave was drawn from memory.

<!-- /fold -->

<u>Mean interval in seconds?</u> <u data-blank="8">＿＿</u>

```input
8
```

> [!IMPORTANT]
> Remember to write back.

---

## After the storm

> If the wind dies down, leave the last page for tomorrow.

![Dusk](./featured/tempest.svg "Butterflies")

###### A leaf on the sill

A red leaf settled in the margin of the open book. Yoshino took up his pen and crossed out the first line on the list.

<details>
<summary>Bookmark</summary>
<p><ruby>風<rt>かぜ</rt></ruby> · Press <kbd>Esc</kbd> to exit preview.</p>
</details>

[^tide]: Original theme vignette. Markdown reference at https://commonmark.org/help/
