---
chapter: Perfect World
place: Stone Village
---

# Willow God

Rain over Stone Village
-----------------------

Thunder rolled across the hills all night. In the morning, the children found **a single green shoot** on the charred stump at the village gate. A drop of rain hung from its tip. The entire village fit inside.

> After crossing countless galaxies, he could still see the little lights in every window of that drop.

### Worlds in a Leaf

Shi Hao leaned closer. A **golden vein** wound between hills the size of rice grains. He held his breath and waited for a tiny boat to sail around the tip.

![Dew on the willow](./featured/willow-god.svg "Morning in Stone Village")

- [x] Record the first drop of rain
- [ ] Draw the village as it used to be

#### A Place to Return To

>>>
The elder brought two stools out under the tree. He sat on one. When the wind picked up, a few leaves settled on the other.
>>>

##### A Village Record

One branch in the first year. By the third, the children could sit in its shade.[^rain]

---

###### A Boat Comes Home

He unfolded the old map just as the little boat reached the shore.

<!-- fold -->

The seasons

    Rain → Bud → Branch → Shade

~~Rain~~ → ==Shade==

<!-- /fold -->

- [Gate](#gate)
- [Leaf sketch][tree]

<a name="gate"></a>

<!-- table-layout: col-widths="1:125" -->

| Place | Drops |
| :--- | ---: |
| Crown | 4 |
| Tips | 8 |

> [!NOTE]
> Count the drops before sunrise.

$$
N = 4 + 8 = 12
$$

```yaml title="willow.yml" {2-4} max-lines=4
willow:
  place: gate
  season: spring
  drops: 12
  shoots: 8
  weather: rain
```

> [!WARNING]
> Wait until the storm passes before leaving.

<!-- tabs -->

### | Seasons

```mermaid
flowchart LR
  A[Rain] --> B[Bud] --> C[Branch] --> D[Shade]
```

### | Growth

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      {
        "phase": "Rain",
        "count": 1
      },
      {
        "phase": "Bud",
        "count": 2
      },
      {
        "phase": "Branch",
        "count": 4
      },
      {
        "phase": "Shade",
        "count": 8
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#90dfbe"
  },
  "encoding": {
    "x": {
      "field": "phase",
      "type": "ordinal",
      "sort": null,
      "title": null
    },
    "y": {
      "field": "count",
      "type": "quantitative",
      "title": "Branches"
    }
  }
}
```

### | Home

```flowchart
st=>start: Ferry
end=>end: Stone Village
st->end
```

### | Voices

```sequence
Shi Hao->Willow: I am home.
Willow-->Shi Hao: Leaves rustle
```

````markdown title="PlantUML"
```plantuml
@startuml
ShiHao -> Willow: Home
Willow --> ShiHao: Welcome
@enduml
```
````

<!-- /tabs -->

<a name="dewdrops"></a>

<!-- fold open -->

**Sketch the dew**

<!-- drawing-layout: width="280" -->

![Twelve drops](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJkZXctMCIsInR5cGUiOiJlbGxpcHNlIiwieCI6MTgxLCJ5IjoxMDAsIndpZHRoIjoyMCwiaGVpZ2h0IjoyMCwic3Ryb2tlQ29sb3IiOiIjZTZjNzgyIiwiYmFja2dyb3VuZENvbG9yIjoiIzhlZDRhMCIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MTE3LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjc3MywiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6ImRldy0xIiwidHlwZSI6ImVsbGlwc2UiLCJ4IjoxNzAuMTQ4MDU3NzA2NTM5NTMsInkiOjE0MC41LCJ3aWR0aCI6MjAsImhlaWdodCI6MjAsInN0cm9rZUNvbG9yIjoiI2U2Yzc4MiIsImJhY2tncm91bmRDb2xvciI6IiMzNTdlNjgiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjExOCwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3NzQsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJkZXctMiIsInR5cGUiOiJlbGxpcHNlIiwieCI6MTQwLjUsInkiOjE3MC4xNDgwNTc3MDY1Mzk1Mywid2lkdGgiOjIwLCJoZWlnaHQiOjIwLCJzdHJva2VDb2xvciI6IiNlNmM3ODIiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjMzU3ZTY4IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMTksInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6Nzc1LCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiZGV3LTMiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjEwMCwieSI6MTgxLCJ3aWR0aCI6MjAsImhlaWdodCI6MjAsInN0cm9rZUNvbG9yIjoiI2U2Yzc4MiIsImJhY2tncm91bmRDb2xvciI6IiM4ZWQ0YTAiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjEyMCwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3NzYsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJkZXctNCIsInR5cGUiOiJlbGxpcHNlIiwieCI6NTkuNTAwMDAwMDAwMDAwMDIsInkiOjE3MC4xNDgwNTc3MDY1Mzk1Mywid2lkdGgiOjIwLCJoZWlnaHQiOjIwLCJzdHJva2VDb2xvciI6IiNlNmM3ODIiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjMzU3ZTY4IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMjEsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6Nzc3LCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiZGV3LTUiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjI5Ljg1MTk0MjI5MzQ2MDQ2OCwieSI6MTQwLjUsIndpZHRoIjoyMCwiaGVpZ2h0IjoyMCwic3Ryb2tlQ29sb3IiOiIjZTZjNzgyIiwiYmFja2dyb3VuZENvbG9yIjoiIzM1N2U2OCIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MTIyLCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjc3OCwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6ImRldy02IiwidHlwZSI6ImVsbGlwc2UiLCJ4IjoxOSwieSI6MTAwLjAwMDAwMDAwMDAwMDAxLCJ3aWR0aCI6MjAsImhlaWdodCI6MjAsInN0cm9rZUNvbG9yIjoiI2U2Yzc4MiIsImJhY2tncm91bmRDb2xvciI6IiM4ZWQ0YTAiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjEyMywidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3NzksImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJkZXctNyIsInR5cGUiOiJlbGxpcHNlIiwieCI6MjkuODUxOTQyMjkzNDYwNDUzLCJ5Ijo1OS41MDAwMDAwMDAwMDAwMiwid2lkdGgiOjIwLCJoZWlnaHQiOjIwLCJzdHJva2VDb2xvciI6IiNlNmM3ODIiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjMzU3ZTY4IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMjQsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NzgwLCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiZGV3LTgiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjU5LjQ5OTk5OTk5OTk5OTk2NCwieSI6MjkuODUxOTQyMjkzNDYwNDgyLCJ3aWR0aCI6MjAsImhlaWdodCI6MjAsInN0cm9rZUNvbG9yIjoiI2U2Yzc4MiIsImJhY2tncm91bmRDb2xvciI6IiMzNTdlNjgiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjEyNSwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3ODEsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJkZXctOSIsInR5cGUiOiJlbGxpcHNlIiwieCI6OTkuOTk5OTk5OTk5OTk5OTksInkiOjE5LCJ3aWR0aCI6MjAsImhlaWdodCI6MjAsInN0cm9rZUNvbG9yIjoiI2U2Yzc4MiIsImJhY2tncm91bmRDb2xvciI6IiM4ZWQ0YTAiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjEyNiwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3ODIsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJkZXctMTAiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjE0MC41LCJ5IjoyOS44NTE5NDIyOTM0NjA0NjgsIndpZHRoIjoyMCwiaGVpZ2h0IjoyMCwic3Ryb2tlQ29sb3IiOiIjZTZjNzgyIiwiYmFja2dyb3VuZENvbG9yIjoiIzM1N2U2OCIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MTI3LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjc4MywiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6ImRldy0xMSIsInR5cGUiOiJlbGxpcHNlIiwieCI6MTcwLjE0ODA1NzcwNjUzOTUsInkiOjU5LjQ5OTk5OTk5OTk5OTk2NCwid2lkdGgiOjIwLCJoZWlnaHQiOjIwLCJzdHJva2VDb2xvciI6IiNlNmM3ODIiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjMzU3ZTY4IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMjgsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6Nzg0LCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoibGVhZi0tMSIsInR5cGUiOiJlbGxpcHNlIiwieCI6ODgsInkiOjU1LCJ3aWR0aCI6MjQsImhlaWdodCI6MTEwLCJzdHJva2VDb2xvciI6IiNlNWMzN2UiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjNDg4ZDY5IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMTcsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NzczLCJhbmdsZSI6LTAuMzcsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6ImxlYWYtMSIsInR5cGUiOiJlbGxpcHNlIiwieCI6MTA4LCJ5Ijo1NSwid2lkdGgiOjI0LCJoZWlnaHQiOjExMCwic3Ryb2tlQ29sb3IiOiIjZTVjMzdlIiwiYmFja2dyb3VuZENvbG9yIjoiIzQ4OGQ2OSIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MTE3LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjc3MywiYW5nbGUiOjAuMzcsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX1dLCJhcHBTdGF0ZSI6eyJuYW1lIjoid2lsbG93LWdvZCIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjMGMxZTFiIn0sImZpbGVzIjp7fX0=)

1. Draw two willow leaves.
2. Place twelve drops around them.

> [!TIP]
> Trace a circle with the pointer to call up the tree.

<!-- /fold -->

> [!CAUTION]
> The boards on the pier are still wet.

[-Dry twig-] {+New bud+}

<u>Who guards the village?</u> <u data-blank="Willow God">＿＿＿＿</u>

```input
Willow God
```

> [!IMPORTANT]
> Keep a light on for the traveler.

<details>
<summary>Notes</summary>
<p><ruby>柳<rt>liǔ</rt></ruby> · Press <kbd>Esc</kbd> to exit the preview.</p>
</details>

[tree]: #dewdrops

[^rain]: Markdown guide https://commonmark.org/help/
