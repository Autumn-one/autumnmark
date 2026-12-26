---
Book: Perfect World
Sect: Heaven Severing
---

# The Witch

A meeting at sea
----------------

The mist lifted. A trail of wet footprints led Shi Hao to a girl in black perched on the rail. She was holding the bird he had just roasted.

> You want the treasure in Kunpeng’s nest. So do I. Shall we make a deal?

She had even worked out how to split the spoils. By the time he thought to look at the fire, all that remained was a clean wooden skewer.

### The battlefield

They met again by a jade lake. A few words about the northern sea were enough for Shi Hao to recognize **the Witch**. Mist swallowed the pavilions along the shore.

![Inscribed seal](./featured/monv.svg "The spirit pearl")

- [x] Recognize an old friend
- [x] Step into the arena
- [ ] Find the way back to the lake

#### A pearl in her palm

>>>
She raised a dusty stone bead. Light spilled between her fingers. Deep in the sea of consciousness, each petal turned to reveal a tiny inscription.
>>>

##### Ten rays

**At the altar** her smile faded. Ten rays lit the carvings on the stone. [^lake]

---

###### The still lake

The clouds parted. A single wet petal lay at his feet.

<!-- fold -->

**Heaven Severing**

    Gather → Charge → Release

~~Glimmer~~ → ==Ten rays==

<!-- /fold -->

- [A meeting at sea](#a-meeting-at-sea)
- [A pearl in her palm](#a-pearl-in-her-palm)

<!-- table-layout: col-widths="1:145" -->

| Technique | Gesture | Form |
| :--- | :--- | :--- |
| Heaven Severing | Hold and release | Ten rays |
| Spirit pearl | Triple click | Closing seal |
| Divine battlefield | Circle | Ancient arena |

> [!NOTE]
> The relic creates a battlefield where every fighter’s power is limited.

Five fingers on each hand give a total number of `rays` equal to $N$.

$$
N = 5 + 5 = 10
$$

```yaml title="monv" {2-4} max-lines=4
jietian:
  left: 5
  right: 5
  rays: 10
  hold: 420
  charge: 1100
```

> [!WARNING]
> The clouds descend and the stone underfoot begins to crack.

<!-- tabs -->

### | Gather

```mermaid
flowchart LR
  A[Hold] --> B[Charge] --> C[Release] --> D[Light]
```

### | Rays

```vega-lite
{
  "data": {"values": [
    {"phase":"I","rays":1},
    {"phase":"II","rays":4},
    {"phase":"III","rays":7},
    {"phase":"IV","rays":10}
  ]},
  "mark":{"type":"bar","color":"#e58498"},
  "encoding":{
    "x":{"field":"phase","type":"ordinal"},
    "y":{"field":"rays","type":"quantitative"}
  }
}
```

### | Pressure

```flowchart
st=>start: Lake
fork=>condition: Circle?
yes1=>operation: Battlefield
no1=>operation: Mist
st->fork
fork(yes)->yes1
fork(no)->no1
```

### | Entry

```sequence
Mo Nu->Shi Hao: Enter the arena
Shi Hao-->Mo Nu: I remember you
```

````markdown title="PlantUML"
```plantuml
@startuml
MoNu -> ShiHao: Enter the arena
ShiHao --> MoNu: I remember you
@enduml
```
````

<!-- /tabs -->

<!-- fold open -->

**Sketch the seal**

<!-- drawing-layout: width="280" -->

![Spirit pearl](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJtb252LTAiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjEzMiwieSI6MTMyLCJ3aWR0aCI6OTYsImhlaWdodCI6OTYsInN0cm9rZUNvbG9yIjoiI2ZmZGI5ZiIsImJhY2tncm91bmRDb2xvciI6IiNhMzdhY2MiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjEwMCwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3NzMsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2UsImluZGV4IjpudWxsfSx7ImlkIjoibW9udi0xIiwidHlwZSI6ImVsbGlwc2UiLCJ4IjoyNzEuNzkwMjQzMjU3NDkzMDUsInkiOjI0Mi41ODc2NTMzMDI2MDY0NCwid2lkdGgiOjMwLCJoZWlnaHQiOjMwLCJzdHJva2VDb2xvciI6IiNmZmRiOWYiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjZGQ3NThlIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMDEsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NzczLCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlLCJpbmRleCI6bnVsbH0seyJpZCI6Im1vbnYtMiIsInR5cGUiOiJlbGxpcHNlIiwieCI6MjA1Ljc5MDI0MzI1NzQ5MzA1LCJ5IjoyOTAuNTM5NDYwMTUwOTYwMywid2lkdGgiOjMwLCJoZWlnaHQiOjMwLCJzdHJva2VDb2xvciI6IiNmZmRiOWYiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjZGQ3NThlIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMDIsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NzczLCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlLCJpbmRleCI6bnVsbH0seyJpZCI6Im1vbnYtMyIsInR5cGUiOiJlbGxpcHNlIiwieCI6MTI0LjIwOTc1Njc0MjUwNjk1LCJ5IjoyOTAuNTM5NDYwMTUwOTYwMywid2lkdGgiOjMwLCJoZWlnaHQiOjMwLCJzdHJva2VDb2xvciI6IiNmZmRiOWYiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjZGQ3NThlIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMDMsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NzczLCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlLCJpbmRleCI6bnVsbH0seyJpZCI6Im1vbnYtNCIsInR5cGUiOiJlbGxpcHNlIiwieCI6NTguMjA5NzU2NzQyNTA2OTU0LCJ5IjoyNDIuNTg3NjUzMzAyNjA2NDQsIndpZHRoIjozMCwiaGVpZ2h0IjozMCwic3Ryb2tlQ29sb3IiOiIjZmZkYjlmIiwiYmFja2dyb3VuZENvbG9yIjoiI2RkNzU4ZSIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MTA0LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjc3MywiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZSwiaW5kZXgiOm51bGx9LHsiaWQiOiJtb252LTUiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjMzLCJ5IjoxNjUuMDAwMDAwMDAwMDAwMDMsIndpZHRoIjozMCwiaGVpZ2h0IjozMCwic3Ryb2tlQ29sb3IiOiIjZmZkYjlmIiwiYmFja2dyb3VuZENvbG9yIjoiI2RkNzU4ZSIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MTA1LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjc3MywiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZSwiaW5kZXgiOm51bGx9LHsiaWQiOiJtb252LTYiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjU4LjIwOTc1Njc0MjUwNjk0LCJ5Ijo4Ny40MTIzNDY2OTczOTM1Niwid2lkdGgiOjMwLCJoZWlnaHQiOjMwLCJzdHJva2VDb2xvciI6IiNmZmRiOWYiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjZGQ3NThlIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMDYsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NzczLCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlLCJpbmRleCI6bnVsbH0seyJpZCI6Im1vbnYtNyIsInR5cGUiOiJlbGxpcHNlIiwieCI6MTI0LjIwOTc1Njc0MjUwNjkzLCJ5IjozOS40NjA1Mzk4NDkwMzk3Mywid2lkdGgiOjMwLCJoZWlnaHQiOjMwLCJzdHJva2VDb2xvciI6IiNmZmRiOWYiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjZGQ3NThlIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMDcsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NzczLCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlLCJpbmRleCI6bnVsbH0seyJpZCI6Im1vbnYtOCIsInR5cGUiOiJlbGxpcHNlIiwieCI6MjA1Ljc5MDI0MzI1NzQ5MzA1LCJ5IjozOS40NjA1Mzk4NDkwMzk3Miwid2lkdGgiOjMwLCJoZWlnaHQiOjMwLCJzdHJva2VDb2xvciI6IiNmZmRiOWYiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjZGQ3NThlIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMDgsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NzczLCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlLCJpbmRleCI6bnVsbH0seyJpZCI6Im1vbnYtOSIsInR5cGUiOiJlbGxpcHNlIiwieCI6MjcxLjc5MDI0MzI1NzQ5MzA1LCJ5Ijo4Ny40MTIzNDY2OTczOTM1Miwid2lkdGgiOjMwLCJoZWlnaHQiOjMwLCJzdHJva2VDb2xvciI6IiNmZmRiOWYiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjZGQ3NThlIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMDksInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NzczLCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlLCJpbmRleCI6bnVsbH0seyJpZCI6Im1vbnYtMTAiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjI5NywieSI6MTY0Ljk5OTk5OTk5OTk5OTk3LCJ3aWR0aCI6MzAsImhlaWdodCI6MzAsInN0cm9rZUNvbG9yIjoiI2ZmZGI5ZiIsImJhY2tncm91bmRDb2xvciI6IiNkZDc1OGUiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjExMCwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3NzMsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2UsImluZGV4IjpudWxsfV0sImFwcFN0YXRlIjp7Im5hbWUiOiJtb252Iiwidmlld0JhY2tncm91bmRDb2xvciI6IiMxMDEzMjAifSwiZmlsZXMiOnt9fQ==)

1. Draw a stone bead in the center.
2. Place ten points around its rim.

> [!TIP]
> Trace a circle in an empty space to reveal the battlefield.

<!-- /fold -->

> [!CAUTION]
> Retrieve the relic when the lake reappears.

[-Dust-] {+Light+}

<u>Which technique sends light from all ten fingers?</u> <u data-blank="Heaven Severing">＿＿＿＿</u>

```input
Heaven Severing
```

> [!IMPORTANT]
> This sample adapts events and dialogue from the novel.

<details>
<summary>Notes</summary>
<p><ruby>芒<rt>máng</rt></ruby> · Press <kbd>Esc</kbd> to exit the preview.</p>
</details>

[^lake]: Markdown · https://commonmark.org/help/
