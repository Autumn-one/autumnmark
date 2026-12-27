---
Collection: Tailed Beasts
Place: The sealed gate
---

# Kurama

The sealed gate
----------------

A vermilion gate shimmered in the water. Behind it, **nine great tails** unfolded. Naruto waded in, raised a fist, and called the fox by name.

> The gate opened. Two fists, one small and one enormous, finally met.

### Tailed Beast Ball

Black and white chakra gathered in a ratio of **eight to two**, compressing into a sphere. Kurama raised his head. Daylight flooded the far end of the canyon.

---

#### Sand and fire

Shukaku grinned from a dune. Matatabi crossed the ridge, leaving three blue claw marks in the stone.

##### The sound of the tide

Isobu slipped beneath the waves. Coral grew underfoot. Son Gokū split the rock, and Kokuō charged through the steam.

###### Before dawn

Bubbles near Saiken caught the scales drifting from Chōmei’s wings. Gyūki left enough ink to write ==all nine names==.

![Nine streams of chakra](./featured/bijuu.svg)

---

**Storyboard notes** · Twelve frames to tell the story of an opening seal.[^bijuu]

- Black ink for iron bars.
- Amber for the tails.
- Violet around the sphere.

<!-- table-layout: col-widths="1:120" -->

| Shot | Frames |
| :--- | ---: |
| Gate | 2 |
| Gaze | 3 |
| Fists | 3 |
| Beast Ball | 4 |

> [!NOTE]
> Hold the final shot the longest.

>>>
What opens the sequence?

A reflection in the water.
>>>

$$
2+3+3+4=12
$$

> [!TIP]
> Draw the reflection before the bars.

<!-- fold -->

**Shot order**

    Gate ── Gaze ── Fists ── Beast Ball

<!-- /fold -->

```yaml title="Shot list" {2-5} max-lines=5
frames:
  Gate: 2
  Gaze: 3
  Fists: 3
  Beast Ball: 4
ink: amber
```

> [!WARNING]
> Keep the fists clear of the bars.

<!-- tabs -->

### | Order

```mermaid
flowchart LR
  S0[Gate] --> S1[Gaze] --> S2[Fists] --> S3[Beast Ball]
```

### | Frames

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "panel": "Gate",
        "frames": 2
      },
      {
        "panel": "Gaze",
        "frames": 3
      },
      {
        "panel": "Fists",
        "frames": 3
      },
      {
        "panel": "Beast Ball",
        "frames": 4
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#ef8038"
  },
  "encoding": {
    "x": {
      "field": "panel",
      "type": "ordinal",
      "sort": null
    },
    "y": {
      "field": "frames",
      "type": "quantitative"
    }
  }
}
```

### | Layout

```flowchart
st=>start: Gate
end=>end: Beast Ball
st->end
```

### | Dialogue

```sequence
Naruto->Kurama: Can you hear me?
Kurama-->Naruto: I always could.
```

````markdown title="PlantUML"
```plantuml
@startuml
Naruto->Kurama: Can you hear me?
Kurama-->Naruto: I always could.
@enduml
```
````

<!-- /tabs -->

- [x] Outline the tails
- [x] Leave room for water
- [ ] Add sparks

~~Wide shot~~ [-Gate-] {+Water+}

<!-- fold open -->

**Tail study**

<!-- drawing-layout: width="280" -->

![Nine tails](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsImVsZW1lbnRzIjpbeyJpZCI6InRhaWwwIiwidHlwZSI6ImxpbmUiLCJ4IjoxNDQsInkiOjExMSwid2lkdGgiOjEyMCwiaGVpZ2h0IjoyNywicG9pbnRzIjpbWzAsMF0sWy04MiwtMTQuODUwMDAwMDAwMDAwMDAxXSxbLTEyMCwtMjddXSwic3Ryb2tlQ29sb3IiOiIjZWQ5YTIyIiwic3Ryb2tlV2lkdGgiOjMsInNlZWQiOjkyN30seyJpZCI6InRhaWwxIiwidHlwZSI6ImxpbmUiLCJ4IjoxNDQsInkiOjExMSwid2lkdGgiOjkwLCJoZWlnaHQiOjQ1LCJwb2ludHMiOltbMCwwXSxbLTYyLjUsLTI0Ljc1MDAwMDAwMDAwMDAwNF0sWy05MCwtNDVdXSwic3Ryb2tlQ29sb3IiOiIjZTU1MjIxIiwic3Ryb2tlV2lkdGgiOjMsInNlZWQiOjkyOH0seyJpZCI6InRhaWwyIiwidHlwZSI6ImxpbmUiLCJ4IjoxNDQsInkiOjExMSwid2lkdGgiOjYwLCJoZWlnaHQiOjYzLCJwb2ludHMiOltbMCwwXSxbLTQzLC0zNC42NTAwMDAwMDAwMDAwMDZdLFstNjAsLTYzXV0sInN0cm9rZUNvbG9yIjoiI2VkOWEyMiIsInN0cm9rZVdpZHRoIjozLCJzZWVkIjo5Mjl9LHsiaWQiOiJ0YWlsMyIsInR5cGUiOiJsaW5lIiwieCI6MTQ0LCJ5IjoxMTEsIndpZHRoIjozMCwiaGVpZ2h0Ijo4MSwicG9pbnRzIjpbWzAsMF0sWy0yMy41LC00NC41NTAwMDAwMDAwMDAwMDRdLFstMzAsLTgxXV0sInN0cm9rZUNvbG9yIjoiI2U1NTIyMSIsInN0cm9rZVdpZHRoIjozLCJzZWVkIjo5MzB9LHsiaWQiOiJ0YWlsNCIsInR5cGUiOiJsaW5lIiwieCI6MTQ0LCJ5IjoxMTEsIndpZHRoIjowLCJoZWlnaHQiOjk5LCJwb2ludHMiOltbMCwwXSxbLTQsLTU0LjQ1XSxbMCwtOTldXSwic3Ryb2tlQ29sb3IiOiIjZWQ5YTIyIiwic3Ryb2tlV2lkdGgiOjMsInNlZWQiOjkzMX0seyJpZCI6InRhaWw1IiwidHlwZSI6ImxpbmUiLCJ4IjoxNDQsInkiOjExMSwid2lkdGgiOjMwLCJoZWlnaHQiOjgxLCJwb2ludHMiOltbMCwwXSxbMTUuNSwtNDQuNTUwMDAwMDAwMDAwMDA0XSxbMzAsLTgxXV0sInN0cm9rZUNvbG9yIjoiI2U1NTIyMSIsInN0cm9rZVdpZHRoIjozLCJzZWVkIjo5MzJ9LHsiaWQiOiJ0YWlsNiIsInR5cGUiOiJsaW5lIiwieCI6MTQ0LCJ5IjoxMTEsIndpZHRoIjo2MCwiaGVpZ2h0Ijo2MywicG9pbnRzIjpbWzAsMF0sWzM1LC0zNC42NTAwMDAwMDAwMDAwMDZdLFs2MCwtNjNdXSwic3Ryb2tlQ29sb3IiOiIjZWQ5YTIyIiwic3Ryb2tlV2lkdGgiOjMsInNlZWQiOjkzM30seyJpZCI6InRhaWw3IiwidHlwZSI6ImxpbmUiLCJ4IjoxNDQsInkiOjExMSwid2lkdGgiOjkwLCJoZWlnaHQiOjQ1LCJwb2ludHMiOltbMCwwXSxbNTQuNSwtMjQuNzUwMDAwMDAwMDAwMDA0XSxbOTAsLTQ1XV0sInN0cm9rZUNvbG9yIjoiI2U1NTIyMSIsInN0cm9rZVdpZHRoIjozLCJzZWVkIjo5MzR9LHsiaWQiOiJ0YWlsOCIsInR5cGUiOiJsaW5lIiwieCI6MTQ0LCJ5IjoxMTEsIndpZHRoIjoxMjAsImhlaWdodCI6MjcsInBvaW50cyI6W1swLDBdLFs3NCwtMTQuODUwMDAwMDAwMDAwMDAxXSxbMTIwLC0yN11dLCJzdHJva2VDb2xvciI6IiNlZDlhMjIiLCJzdHJva2VXaWR0aCI6Mywic2VlZCI6OTM1fV0sImFwcFN0YXRlIjp7Im5hbWUiOiJiaWp1dSJ9LCJmaWxlcyI6e319)

1. Draw the middle tail.
2. Fan the others out.

> [!CAUTION]
> Leave a sliver of moonlight between the tails.

<!-- /fold -->

<u>What is the last shot?</u> <u data-blank="Beast Ball">＿＿＿＿</u>

```input
Beast Ball
```

> [!IMPORTANT]
> Write down the names of all nine beasts.

<details>
<summary>Notes</summary>
<p><ruby>九喇嘛<rt>クラマ</rt></ruby> · Press <kbd>Esc</kbd> to leave the preview.</p>
</details>

[^bijuu]: An original theme vignette. Series information at https://naruto-official.com/
