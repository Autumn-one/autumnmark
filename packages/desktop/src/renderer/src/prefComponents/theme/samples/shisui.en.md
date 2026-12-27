---
Character: Shisui Uchiha
Place: Naka River
---

# Shisui

Wind on the Naka
----------------

I set a leaf on the river. Itachi and I agreed to stay still **until it passed the third stone**.

One ripple, and his kunai was at my back.

> “Half a step faster this time.” I waved from the opposite bank.

### Practice by the river

- [x] Leave three afterimages on the water
- [ ] Beat the leaf to the far bank

#### The first stone

Itachi put his kunai away. Last night's rain had moved the first stone a handspan downstream, he said.

##### The second stone

I nudged it back with my toe. ==He smiled.==

###### The third stone

We spent the afternoon looking for it. At dusk, he pulled a dripping stone out of his pouch.

![A leaf on the Naka](./featured/shisui.svg "Ripples")

---

**Field notes**\
Watch the reflection, then listen for the splash.[^river]

- The leaf follows the current.
- The blade turns into the wind.

<!-- table-layout: col-widths="1:148" -->

| Marker | Steps |
| :--- | ---: |
| Bank | 0 |
| First | 2 |
| Second | 5 |
| Third | 9 |

> [!NOTE]
> Seven steps separate the first and third stones.

>>>
“Same place tomorrow?”

“Your turn to hide it.”
>>>

$$
d = 9 - 2 = 7
$$

> [!TIP]
> Look below the leaf to see the stones.

<!-- fold -->

**Route sketch**

    Bank ── Rock ─── Bend ──── Shore

<!-- /fold -->

```yaml title="Footsteps" {2-5} max-lines=4
Naka:
  Bank: 0
  Rock: 2
  Bend: 5
  Shore: 9
```

> [!WARNING]
> After a storm the landmarks may have shifted.

<!-- tabs -->

### | Route

```mermaid
flowchart LR
  A[Bank] --> B[Rock] --> C[Bend] --> D[Shore]
```

### | Steps

```vega-lite
{
  "width": 235,
  "height": 120,
  "data": { "values": [
    { "place": "Bank", "steps": 0 },
    { "place": "Rock", "steps": 2 },
    { "place": "Bend", "steps": 5 },
    { "place": "Shore", "steps": 9 }
  ] },
  "mark": { "type": "bar", "color": "#71cdb0" },
  "encoding": {
    "x": { "field": "place", "type": "ordinal", "sort": null, "title": null },
    "y": { "field": "steps", "type": "quantitative", "title": null }
  }
}
```

### | Start

```flowchart
st=>start: Wait
still=>condition: Is the water still
step=>operation: Step
end=>end: Cross
st->still
still(yes)->step->end
still(no)->st
```

### | Dialogue

```sequence
Itachi->Shisui: Where is the third stone
Shisui-->Itachi: Try your pocket
```

````markdown title="PlantUML"
```plantuml
@startuml
Itachi->Shisui: Where is the third stone
Shisui-->Itachi: Try your pocket
@enduml
```
````

<!-- /tabs -->

Revision ~~Dash~~ [-Pursue-] {+Wait+}

<!-- fold open -->

**Ripples**

<!-- drawing-layout: width="280" -->

![Three ripples](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJ3YXZlLTEiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjEwMSwieSI6MzMsIndpZHRoIjo4NiwiaGVpZ2h0IjoyNiwiYW5nbGUiOjAsInN0cm9rZUNvbG9yIjoiIzhiZTJjNiIsImJhY2tncm91bmRDb2xvciI6InRyYW5zcGFyZW50IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJncm91cElkcyI6W10sImZyYW1lSWQiOm51bGwsInJvdW5kbmVzcyI6bnVsbCwic2VlZCI6MTAyMCwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjoyMjEsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJ3YXZlLTIiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjU4LCJ5IjoyMCwid2lkdGgiOjE3MiwiaGVpZ2h0Ijo1MiwiYW5nbGUiOjAsInN0cm9rZUNvbG9yIjoiIzU0OWY5MSIsImJhY2tncm91bmRDb2xvciI6InRyYW5zcGFyZW50IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJncm91cElkcyI6W10sImZyYW1lSWQiOm51bGwsInJvdW5kbmVzcyI6bnVsbCwic2VlZCI6MTAyMSwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjoyMjIsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJ3YXZlLTMiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjE1LCJ5Ijo3LCJ3aWR0aCI6MjU4LCJoZWlnaHQiOjc4LCJhbmdsZSI6MCwic3Ryb2tlQ29sb3IiOiIjNDI4MTdlIiwiYmFja2dyb3VuZENvbG9yIjoidHJhbnNwYXJlbnQiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsImdyb3VwSWRzIjpbXSwiZnJhbWVJZCI6bnVsbCwicm91bmRuZXNzIjpudWxsLCJzZWVkIjoxMDIyLCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjIyMywiaXNEZWxldGVkIjpmYWxzZSwiYm91bmRFbGVtZW50cyI6bnVsbCwidXBkYXRlZCI6MSwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZX1dLCJhcHBTdGF0ZSI6eyJuYW1lIjoic2hpc3VpIiwidmlld0JhY2tncm91bmRDb2xvciI6IiMwNzE0MTcifSwiZmlsZXMiOnt9fQ==)

1. Start where the foot touches the water.
2. Use a lighter line for the outer ripple.

> [!CAUTION]
> Leave a gap between the rings.

<!-- /fold -->

<u>Who hid the stone?</u> <u data-blank="Itachi">＿＿＿</u>

```input
Itachi
```

> [!IMPORTANT]
> Pack an extra rice ball tomorrow.

<details>
<summary>Colophon</summary>
<p><ruby>Shisui Uchiha<rt>うちはシスイ</rt></ruby> · Press <kbd>Esc</kbd> to leave the preview.</p>
</details>

[^river]: An original theme vignette. Series information at https://naruto-official.com/
