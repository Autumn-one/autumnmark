---
Chronicle: The Black Swordsman
Place: The Hawks’ old camp
---

# Berserk

The Black Swordsman
----------------

Before dawn, Guts took the whetstone to his sword again. Laid across his knees, the **Dragonslayer** hid the last light of the fire. Each nick in the edge brought a name to mind.

> The first thing he had forgotten was the sound of their laughter.

He tightened the buckle on his left arm. Something was moving through the trees. Its steps were soft, but the brand on his neck already burned like a hot iron.

### Before Setting Out

- [x] Hone the edge
- [x] Load the cannon
- [ ] Pack the bedroll

## Smoke from an Iron Wrist

The report shook rain from the branches. Whatever was in the woods slipped back into the fog. Guts waited for the smoke to clear before picking up the whetstone.

![Greatsword, arm cannon, saber and knight’s sword](./featured/berserk.svg "Armory")

## The White Hawk’s Blade

Griffith carried a light sword. Years ago, by the time Guts first saw it, its point was already at his throat. The narrow blade held a sliver of blue sky.

#### Bonfire of Dreams

>>>
Down the slope, someone was mending a harness. Two men were arguing over a crust of bread. Judeau sat peeling an apple with a throwing knife. The peel reached the earth in a single curl.
>>>

##### The Old Camp

**Watch log.** Seven fires burned on the ridge that night. One was still alight at daybreak.[^fires]

---

## The Commander’s Rounds

Casca walked the perimeter every night. Once she came back with a chipped cup hanging from her scabbard. She handed it to Guts. The broth was still warm.

###### Before Dawn

The sky paled. Guts shouldered his sword, bent down, and slipped the cup beside the fire into his pack.

<!-- fold -->

**Night patrol**

    Ridge → River → Walls → Woods

~~Ridge~~ → ==Woods==

<!-- /fold -->

- [Fire count](#watch)
- [Camp sketch][camp]

<a name="watch"></a>

<!-- table-layout: col-widths="1:120" -->

| Place | Fires | Order |
| :--- | ---: | :---: |
| Ridge | 7 | 1 |
| River | 5 | 2 |
| Walls | 3 | 3 |
| Woods | 1 | 4 |

> [!NOTE]
> The ridge fires are visible from the river. Count them only once.

Total　`fires`　$N$

$$
N = 7 + 5 + 3 + 1 = 16
$$

```yaml title="Watch log" {2-5} max-lines=5
fires:
  ridge: 7
  river: 5
  walls: 3
  woods: 1
total: 16
```

> [!WARNING]
> The old river bridge is down.

<!-- tabs -->

### | Route

```mermaid
flowchart LR
  A[Ridge] --> B[River] --> C[Walls] --> D[Woods]
```

### | Fires

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      {
        "place": "Ridge",
        "fires": 7
      },
      {
        "place": "River",
        "fires": 5
      },
      {
        "place": "Walls",
        "fires": 3
      },
      {
        "place": "Woods",
        "fires": 1
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#cc503b"
  },
  "encoding": {
    "x": {
      "field": "place",
      "type": "ordinal",
      "sort": null,
      "title": null,
      "axis": {
        "labelAngle": 0
      }
    },
    "y": {
      "field": "fires",
      "type": "quantitative",
      "title": "Fires"
    }
  }
}
```

### | Relief

```flowchart
st=>start: Ridge
fork=>condition: All present?
left=>operation: Change watch
right=>operation: Wait
st->fork
fork(yes)->left
fork(no)->right
```

### | Dialogue

```sequence
Casca->Judeau: How many fires?
Judeau-->Casca: One in the woods
```

````markdown title="PlantUML"
```plantuml
@startuml
Casca -> Judeau: How many fires?
Judeau --> Casca: One in the woods
@enduml
```
````

<!-- /tabs -->

<a name="camp-sketch"></a>

<!-- fold open -->

**The hawk standard and four posts**

<!-- drawing-layout: width="280" -->

![Camp sketch](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJ3YXRjaC0wIiwidHlwZSI6ImRpYW1vbmQiLCJ4IjoxMDksInkiOjEwLCJ3aWR0aCI6MjYsImhlaWdodCI6NTQsInN0cm9rZUNvbG9yIjoiI2YwYmM3OCIsImJhY2tncm91bmRDb2xvciI6IiM5ZTM3MjIiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjY0NCwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo5MTUsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJ3YXRjaC0xIiwidHlwZSI6ImVsbGlwc2UiLCJ4IjoxMiwieSI6ODUsIndpZHRoIjoyNiwiaGVpZ2h0IjoyMywic3Ryb2tlQ29sb3IiOiIjZjBiYzc4IiwiYmFja2dyb3VuZENvbG9yIjoiIzllMzcyMiIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6NjQ1LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjkxNiwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6IndhdGNoLTIiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjYyLCJ5Ijo2MCwid2lkdGgiOjI2LCJoZWlnaHQiOjIzLCJzdHJva2VDb2xvciI6IiNmMGJjNzgiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjOWUzNzIyIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjo2NDYsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6OTE3LCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoid2F0Y2gtMyIsInR5cGUiOiJlbGxpcHNlIiwieCI6MTYyLCJ5Ijo2MCwid2lkdGgiOjI2LCJoZWlnaHQiOjIzLCJzdHJva2VDb2xvciI6IiNmMGJjNzgiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjOWUzNzIyIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjo2NDcsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6OTE4LCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoid2F0Y2gtNCIsInR5cGUiOiJlbGxpcHNlIiwieCI6MjEyLCJ5Ijo4NSwid2lkdGgiOjI2LCJoZWlnaHQiOjIzLCJzdHJva2VDb2xvciI6IiNmMGJjNzgiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjOWUzNzIyIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjo2NDgsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6OTE5LCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlfV0sImFwcFN0YXRlIjp7Im5hbWUiOiJiZXJzZXJrIiwidmlld0JhY2tncm91bmRDb2xvciI6IiMxNTEzMTQifSwiZmlsZXMiOnt9fQ==)

1. Mark the standard first.
2. Add four posts along the slope.

> [!TIP]
> There is a sheltered hollow by the flagpole.

<!-- /fold -->

> [!CAUTION]
> Watch for shards of iron in the ashes.

[-Old camp-] {+Home+}

<u>Where was the last fire?</u> <u data-blank="Woods">＿＿＿＿</u>

```input
Woods
```

> [!IMPORTANT]
> Keep a bowl of broth for the night watch.

<details>
<summary>Camp notes</summary>
<p><ruby>鹰<rt>yīng</rt></ruby> · Press <kbd>Esc</kbd> to close the preview.</p>
</details>

[camp]: #camp-sketch "Camp sketch"

[^fires]: Markdown reference https://commonmark.org/help/
