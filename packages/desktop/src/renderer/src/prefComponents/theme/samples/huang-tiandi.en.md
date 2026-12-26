---
Chronicle: Perfect World
Place: The Boundary Sea
---

# Emperor Huang

The Lamps of Stone Village
----------------

The wind died down. **Shi Hao** laid his sword across his knees and found a grain of sand lodged in his armor. As he brushed it away, an oil lamp flickered into view. By its light, the old chief was easing a splinter out of a restless boy’s palm.

> Back then, he thought the world ended just beyond the willow tree.

### Golden Wings

A great fish rolled in the deep, carrying half the night sky on its back. The crests of the waves turned to gold and rose as feathers. He held out his hand to catch one.

- [x] Finish the chapter on the Northern Sea
- [ ] Sketch the golden feather

#### Ten Caverns

![Ten caverns](./featured/huang-tiandi.svg "Ten heavens as one")

>>>
A lamp burned inside each cavern. At every table, someone had saved him a place.
>>>

##### Shore Notes

**Third night.** The tip of the blade touched the water. The tide drew back three feet.[^tide]

---

###### The Road Home

He tucked the feather between the pages of his book, right where he had written the name of his village. Then he walked toward the lights.

<!-- fold -->

Northern passage

    Village → North Sea → Boundary Sea → Village

~~Outward~~ → ==Homeward==

<!-- /fold -->

- [Tide table](#tides)
- [The ten caverns][gates]

<a name="tides"></a>

<!-- table-layout: col-widths="1:125" -->

| Time | Tide |
| :--- | ---: |
| Dusk | 4 |
| Midnight | 9 |

> [!NOTE]
> Heights are in feet.

$$
\Delta h = 9 - 4 = 5
$$

```yaml title="tides.yml" {2-4} max-lines=4
crossing:
  dusk: 4
  midnight: 9
  dawn: 6
  noon: 2
  wind: west
```

> [!WARNING]
> Haul in the ropes at high tide.

<!-- tabs -->

### | Journey

```mermaid
flowchart LR
  A[Village] --> B[North Sea] --> C[Boundary Sea]
```

### | Tide

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": { "values": [
    { "hour": "18", "h": 4 },
    { "hour": "00", "h": 9 },
    { "hour": "06", "h": 6 },
    { "hour": "12", "h": 2 }
  ] },
  "mark": { "type": "bar", "color": "#efc781" },
  "encoding": {
    "x": { "field": "hour", "type": "ordinal", "sort": null },
    "y": { "field": "h", "type": "quantitative" }
  }
}
```

### | Ferry

```flowchart
st=>start: Shore
end=>end: Village
st->end
```

### | Nightfall

```sequence
Shi Hao->Chief: Is the lamp still lit?
Chief-->Shi Hao: We are waiting for you.
```

````markdown title="PlantUML"
```plantuml
@startuml
ShiHao -> Chief: Home
Chief --> ShiHao: Welcome
@enduml
```
````

<!-- /tabs -->

<a name="gates"></a>

<!-- fold open -->

**The Ten Caverns**

<!-- drawing-layout: width="280" -->

![Ten caverns sketch](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJnYXRlLTAiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjIwMiwieSI6NjYsIndpZHRoIjoyMCwiaGVpZ2h0IjoyMCwic3Ryb2tlQ29sb3IiOiIjZWZjNzgxIiwiYmFja2dyb3VuZENvbG9yIjoiIzQzNGY3NSIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MjM1LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjM5MSwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiZnJhbWVJZCI6bnVsbCwiYm91bmRFbGVtZW50cyI6bnVsbCwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6ImdhdGUtMSIsInR5cGUiOiJlbGxpcHNlIiwieCI6MTg0LCJ5Ijo5OCwid2lkdGgiOjIwLCJoZWlnaHQiOjIwLCJzdHJva2VDb2xvciI6IiNlZmM3ODEiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjNzRjY2ZmIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoyMzYsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6MzkyLCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiZ2F0ZS0yIiwidHlwZSI6ImVsbGlwc2UiLCJ4IjoxMzcsInkiOjExNywid2lkdGgiOjIwLCJoZWlnaHQiOjIwLCJzdHJva2VDb2xvciI6IiNlZmM3ODEiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjNDM0Zjc1IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoyMzcsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6MzkzLCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiZ2F0ZS0zIiwidHlwZSI6ImVsbGlwc2UiLCJ4Ijo3OSwieSI6MTE3LCJ3aWR0aCI6MjAsImhlaWdodCI6MjAsInN0cm9rZUNvbG9yIjoiI2VmYzc4MSIsImJhY2tncm91bmRDb2xvciI6IiM3NGNjZmYiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjIzOCwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjozOTQsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImZyYW1lSWQiOm51bGwsImJvdW5kRWxlbWVudHMiOm51bGwsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJnYXRlLTQiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjMyLCJ5Ijo5OCwid2lkdGgiOjIwLCJoZWlnaHQiOjIwLCJzdHJva2VDb2xvciI6IiNlZmM3ODEiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjNDM0Zjc1IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoyMzksInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6Mzk1LCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiZ2F0ZS01IiwidHlwZSI6ImVsbGlwc2UiLCJ4IjoxNCwieSI6NjYsIndpZHRoIjoyMCwiaGVpZ2h0IjoyMCwic3Ryb2tlQ29sb3IiOiIjZWZjNzgxIiwiYmFja2dyb3VuZENvbG9yIjoiIzc0Y2NmZiIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MjQwLCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjM5NiwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiZnJhbWVJZCI6bnVsbCwiYm91bmRFbGVtZW50cyI6bnVsbCwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6ImdhdGUtNiIsInR5cGUiOiJlbGxpcHNlIiwieCI6MzIsInkiOjM0LCJ3aWR0aCI6MjAsImhlaWdodCI6MjAsInN0cm9rZUNvbG9yIjoiI2VmYzc4MSIsImJhY2tncm91bmRDb2xvciI6IiM0MzRmNzUiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjI0MSwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjozOTcsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImZyYW1lSWQiOm51bGwsImJvdW5kRWxlbWVudHMiOm51bGwsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJnYXRlLTciLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjc5LCJ5IjoxNSwid2lkdGgiOjIwLCJoZWlnaHQiOjIwLCJzdHJva2VDb2xvciI6IiNlZmM3ODEiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjNzRjY2ZmIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoyNDIsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6Mzk4LCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiZ2F0ZS04IiwidHlwZSI6ImVsbGlwc2UiLCJ4IjoxMzcsInkiOjE1LCJ3aWR0aCI6MjAsImhlaWdodCI6MjAsInN0cm9rZUNvbG9yIjoiI2VmYzc4MSIsImJhY2tncm91bmRDb2xvciI6IiM0MzRmNzUiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjI0MywidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjozOTksImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImZyYW1lSWQiOm51bGwsImJvdW5kRWxlbWVudHMiOm51bGwsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJnYXRlLTkiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjE4NCwieSI6MzQsIndpZHRoIjoyMCwiaGVpZ2h0IjoyMCwic3Ryb2tlQ29sb3IiOiIjZWZjNzgxIiwiYmFja2dyb3VuZENvbG9yIjoiIzc0Y2NmZiIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MjQ0LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjQwMCwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiZnJhbWVJZCI6bnVsbCwiYm91bmRFbGVtZW50cyI6bnVsbCwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZX1dLCJhcHBTdGF0ZSI6eyJuYW1lIjoiaHVhbmctdGlhbmRpIiwidmlld0JhY2tncm91bmRDb2xvciI6IiMwZDE1MWYifSwiZmlsZXMiOnt9fQ==)

1. Mark ten points along an ellipse.
2. Starting at the top, outline each one in gold.

> [!TIP]
> Trace a circle over the page to summon Kunpeng.

<!-- /fold -->

> [!CAUTION]
> A storm is coming. Stay ashore.

[-A lone boat-] {+A sail returning home+}

<u>Where are the lights?</u> <u data-blank="Stone Village">＿＿＿＿</u>

```input
Stone Village
```

> [!IMPORTANT]
> Leave a lamp burning for late arrivals.

<details>
<summary>Notes</summary>
<p><ruby>荒<rt>huāng</rt></ruby> · Press <kbd>Esc</kbd> to close the preview.</p>
</details>

[gates]: #gates

[^tide]: Markdown reference https://commonmark.org/help/
