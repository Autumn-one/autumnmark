---
Chapter: Fourth Shinobi World War
Journal: The Red Beast of the Leaf
---

# Eight Gates

> Father taught me to save the final gate for the moment someone precious needs protecting.

Evening Elephant
----------------

Guy's fist drives a column of air into the ground. Each blow lands faster than the last. By the **fifth step**, the sound of the first has barely reached the others.

### Night Guy

Guy braces his fingers against the gravel. His heart beats once. **Crimson vapor** curls into a dragon behind him. As his foot leaves the ground, space bends.

![The mark of the Leaf](./featured/eight-gates.svg)

#### Training ground

- Click five times to see the columns converge.
- Right-click for Daytime Tiger or middle-click for Morning Peacock.
- Hold the left button until eight sparks light up, then release.

##### Lee's checklist

- [x] Finish the last lap
- [x] Roll the bandages
- [ ] Walk back to the village with Guy

---

###### Dusk

>>>
Lee looks down at his hands. The calluses from the wooden post are as thick as his teacher's.
>>>

<!-- fold -->

**Training route**

    Gate → Bridge → Bank → Post

~~Run back alone~~ → ==Wait for Guy==

<!-- /fold -->

**Journal entry** — Lee adds one lap each day.[^laps]

<!-- table-layout: col-widths="1:136" -->

| Training day | Laps |
| :--- | ---: |
| Day 1 | 7 |
| Day 2 | 8 |
| Day 3 | 9 |
| Day 4 | 10 |

> [!NOTE]
> Trace a circle to open the gates.

$$
N = 7 + 8 + 9 + 10 = 34
$$

```yaml title="Laps" {2-4} max-lines=4
laps:
  - 7
  - 8
  - 9
  - 10
total: 34
```

> [!WARNING]
> The Gate of Death opens last.

<!-- tabs -->

### | Leaf

```mermaid
flowchart LR
  A[Village] --> B[Post] --> A
```

### | Laps

```vega-lite
{
  "width": 260,
  "height": 140,
  "data": { "values": [{"day":"Day 1","laps":7},{"day":"Day 2","laps":8},{"day":"Day 3","laps":9},{"day":"Day 4","laps":10}] },
  "mark": { "type": "bar", "color": "#ff684c" },
  "encoding": {
    "x": { "field": "day", "type": "ordinal", "title": "Training day", "sort": null },
    "y": { "field": "laps", "type": "quantitative", "title": "Laps" }
  }
}
```

### | Return

```flowchart
start=>start: Post
more=>condition: Another lap?
lap=>operation: Laps
stop=>end: Village
start->more
more(yes)->lap->more
more(no)->stop
```

### | Dialogue

```sequence
Lee->Guy: One more lap?
Guy-->Lee: Together!
```

````markdown title="PlantUML"
```plantuml
@startuml
Lee -> Guy: One more lap?
Guy --> Lee: Together!
@enduml
```
````

<!-- /tabs -->

<!-- fold open -->

**The eight gates**

<!-- drawing-layout: width="280" -->

![The eight gates](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJnYXRlLTgiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjI4LCJ5IjoyOCwid2lkdGgiOjE5MiwiaGVpZ2h0IjoxOTIsImFuZ2xlIjowLCJzdHJva2VDb2xvciI6IiNmYzY5NDgiLCJiYWNrZ3JvdW5kQ29sb3IiOiJ0cmFuc3BhcmVudCIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJyb3VuZG5lc3MiOm51bGwsInNlZWQiOjYyMiwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo0MTUsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJnYXRlLTciLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjQyLjYxNzc0OTAwNjA5MTQzLCJ5Ijo0Mi42MTc3NDkwMDYwOTE0NDQsIndpZHRoIjoyNywiaGVpZ2h0IjoyNywiYW5nbGUiOjAsInN0cm9rZUNvbG9yIjoiIzQ4OWJiYiIsImJhY2tncm91bmRDb2xvciI6IiM0ODliYmIiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsImdyb3VwSWRzIjpbXSwiZnJhbWVJZCI6bnVsbCwicm91bmRuZXNzIjpudWxsLCJzZWVkIjo2MjEsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NDE0LCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJ1cGRhdGVkIjoxLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiZ2F0ZS02IiwidHlwZSI6ImVsbGlwc2UiLCJ4IjoxNC41LCJ5IjoxMTAuNTAwMDAwMDAwMDAwMDEsIndpZHRoIjoyNywiaGVpZ2h0IjoyNywiYW5nbGUiOjAsInN0cm9rZUNvbG9yIjoiI2ZjNjk0OCIsImJhY2tncm91bmRDb2xvciI6IiNiNTI4MTYiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsImdyb3VwSWRzIjpbXSwiZnJhbWVJZCI6bnVsbCwicm91bmRuZXNzIjpudWxsLCJzZWVkIjo2MjAsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NDEzLCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJ1cGRhdGVkIjoxLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiZ2F0ZS01IiwidHlwZSI6ImVsbGlwc2UiLCJ4Ijo0Mi42MTc3NDkwMDYwOTE0NDQsInkiOjE3OC4zODIyNTA5OTM5MDg1Nywid2lkdGgiOjI3LCJoZWlnaHQiOjI3LCJhbmdsZSI6MCwic3Ryb2tlQ29sb3IiOiIjZmM2OTQ4IiwiYmFja2dyb3VuZENvbG9yIjoiI2I1MjgxNiIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJyb3VuZG5lc3MiOm51bGwsInNlZWQiOjYxOSwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo0MTIsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJnYXRlLTQiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjExMC41LCJ5IjoyMDYuNSwid2lkdGgiOjI3LCJoZWlnaHQiOjI3LCJhbmdsZSI6MCwic3Ryb2tlQ29sb3IiOiIjZmM2OTQ4IiwiYmFja2dyb3VuZENvbG9yIjoiI2I1MjgxNiIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJyb3VuZG5lc3MiOm51bGwsInNlZWQiOjYxOCwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo0MTEsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJnYXRlLTMiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjE3OC4zODIyNTA5OTM5MDg1NywieSI6MTc4LjM4MjI1MDk5MzkwODU0LCJ3aWR0aCI6MjcsImhlaWdodCI6MjcsImFuZ2xlIjowLCJzdHJva2VDb2xvciI6IiNmYzY5NDgiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjYjUyODE2IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJncm91cElkcyI6W10sImZyYW1lSWQiOm51bGwsInJvdW5kbmVzcyI6bnVsbCwic2VlZCI6NjE3LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjQxMCwiaXNEZWxldGVkIjpmYWxzZSwiYm91bmRFbGVtZW50cyI6bnVsbCwidXBkYXRlZCI6MSwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6ImdhdGUtMiIsInR5cGUiOiJlbGxpcHNlIiwieCI6MjA2LjUsInkiOjExMC41LCJ3aWR0aCI6MjcsImhlaWdodCI6MjcsImFuZ2xlIjowLCJzdHJva2VDb2xvciI6IiNmYzY5NDgiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjYjUyODE2IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJncm91cElkcyI6W10sImZyYW1lSWQiOm51bGwsInJvdW5kbmVzcyI6bnVsbCwic2VlZCI6NjE2LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjQwOSwiaXNEZWxldGVkIjpmYWxzZSwiYm91bmRFbGVtZW50cyI6bnVsbCwidXBkYXRlZCI6MSwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6ImdhdGUtMSIsInR5cGUiOiJlbGxpcHNlIiwieCI6MTc4LjM4MjI1MDk5MzkwODU3LCJ5Ijo0Mi42MTc3NDkwMDYwOTE0NDQsIndpZHRoIjoyNywiaGVpZ2h0IjoyNywiYW5nbGUiOjAsInN0cm9rZUNvbG9yIjoiI2ZjNjk0OCIsImJhY2tncm91bmRDb2xvciI6IiNiNTI4MTYiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsImdyb3VwSWRzIjpbXSwiZnJhbWVJZCI6bnVsbCwicm91bmRuZXNzIjpudWxsLCJzZWVkIjo2MTUsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NDA4LCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJ1cGRhdGVkIjoxLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiZ2F0ZS0wIiwidHlwZSI6ImVsbGlwc2UiLCJ4IjoxMTAuNSwieSI6MTQuNSwid2lkdGgiOjI3LCJoZWlnaHQiOjI3LCJhbmdsZSI6MCwic3Ryb2tlQ29sb3IiOiIjZmM2OTQ4IiwiYmFja2dyb3VuZENvbG9yIjoiI2I1MjgxNiIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJyb3VuZG5lc3MiOm51bGwsInNlZWQiOjYxNCwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo0MDcsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9XSwiYXBwU3RhdGUiOnsibmFtZSI6ImVpZ2h0LWdhdGVzIiwidmlld0JhY2tncm91bmRDb2xvciI6IiMxMDBlMTAifSwiZmlsZXMiOnt9fQ==)

1. Mark eight points on the circle.
2. Highlight the last gate in red.

> [!TIP]
> Trace a circle to open the gates.

<!-- /fold -->

> [!CAUTION]
> Take a break between sets.

[-Head home-] {+Wait for Guy+}

<u>Which gate opens last?</u> <u data-blank="Gate of Death">＿＿＿＿</u>

```input
Gate of Death
```

> [!IMPORTANT]
> Together!

<details>
<summary>Field notes</summary>
<p><ruby>門<rt>もん</rt></ruby> · <kbd>Esc</kbd> Leave preview</p>
</details>

[^laps]: Formatting reference https://commonmark.org/help/
