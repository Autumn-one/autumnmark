---
雨隐手记 / Rain journal: 06
---

# Six Paths of Pain

Shared vision
----------------

Rain slips between the pipes of the tower. By the time the first drop hits the eaves, Nagato can sense the shape of the village.

> Six pairs of eyes watch the same rain.

### Black receivers

Black rods carry chakra. The **Rinnegan** connects six fields of vision. Slip behind one body and another can still see you.

![Rain Village at night](./featured/six-paths.svg "Village of Rain")

- [x] The Animal Path summons a beast
- [x] The Asura Path unfolds a mechanical arm
- [ ] The Preta Path absorbs chakra

#### Gravity

>>>
A black sphere rises. One stone lifts off the ground. Roof tiles follow, then broken walls, until the hillside falls into the sky.
>>>

##### Behind the rain

**Field notes** The Human Path reads memories. The Naraka Path calls on the King of Hell to restore damaged bodies.[^notes]

---

###### When the rain stops

Water drips from the tower into a puddle. Six ripples overlap.

<!-- fold -->

**Patrol route**

    West bridge → pipe → rooftop

~~Split up~~ → ==Regroup==

<!-- /fold -->

- [Attraction and repulsion](#force)
- [Iris sketch][iris]

<a name="force"></a>

<!-- table-layout: col-widths="1:125" -->

| Technique | Direction | Gesture |
| :--- | :--- | ---: |
| Almighty Push | Outward | Left click |
| Universal Pull | Inward | Right click |

> [!NOTE]
> Hold the left button over empty space and release to see Planetary Devastation.

Let `delay` be the interval $\Delta t$ between two drops.

$$
\Delta t = t_2 - t_1
$$

```yaml title="Rain" {2-4} max-lines=4
village:
  name: Amegakure
  paths: 6
  weather: rain
  time: midnight
  watch: west
```

> [!WARNING]
> Someone has crossed the west bridge.

<!-- tabs -->

### | Signal

```mermaid
flowchart LR
  A[Nagato] --> B[Receivers] --> C[Six Paths]
```

### | Rainfall

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      { "hour": "01", "mm": 2 },
      { "hour": "02", "mm": 6 },
      { "hour": "03", "mm": 8 },
      { "hour": "04", "mm": 3 }
    ]
  },
  "mark": { "type": "bar", "color": "#c297ef" },
  "encoding": {
    "x": { "field": "hour", "type": "ordinal", "title": null },
    "y": { "field": "mm", "type": "quantitative", "title": "mm" }
  }
}
```

### | Detection

```flowchart
st=>start: Rain
gate=>condition: Intruder?
yes=>operation: Alert
no=>operation: Watch
st->gate
gate(yes)->yes
gate(no)->no
```

### | Patrol

```sequence
Tower->Bridge: Report
Bridge-->Tower: All clear
```

````markdown title="PlantUML"
```plantuml
@startuml
Tower -> Bridge: Report
Bridge --> Tower: All clear
@enduml
```
````

<!-- /tabs -->

<a name="iris"></a>

<!-- fold open -->

**Rings of the Rinnegan**

<!-- drawing-layout: width="220" -->

![Rinnegan](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJyaW5nLTAiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjEyLCJ5IjoxMiwid2lkdGgiOjE5MiwiaGVpZ2h0IjoxOTIsInN0cm9rZUNvbG9yIjoiIzI2MTMyZSIsImJhY2tncm91bmRDb2xvciI6IiNjYmEwZjYiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjozLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsInNlZWQiOjQyLCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjM2NSwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6InJpbmctMSIsInR5cGUiOiJlbGxpcHNlIiwieCI6MzAsInkiOjMwLCJ3aWR0aCI6MTU2LCJoZWlnaHQiOjE1Niwic3Ryb2tlQ29sb3IiOiIjMjYxMzJlIiwiYmFja2dyb3VuZENvbG9yIjoiI2NiYTBmNiIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjMsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjAsIm9wYWNpdHkiOjEwMCwic2VlZCI6NDMsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6MzY2LCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoicmluZy0yIiwidHlwZSI6ImVsbGlwc2UiLCJ4Ijo0OCwieSI6NDgsIndpZHRoIjoxMjAsImhlaWdodCI6MTIwLCJzdHJva2VDb2xvciI6IiMyNjEzMmUiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjY2JhMGY2IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Mywic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MCwib3BhY2l0eSI6MTAwLCJzZWVkIjo0NCwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjozNjcsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJyaW5nLTMiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjY2LCJ5Ijo2Niwid2lkdGgiOjg0LCJoZWlnaHQiOjg0LCJzdHJva2VDb2xvciI6IiMyNjEzMmUiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjY2JhMGY2IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Mywic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MCwib3BhY2l0eSI6MTAwLCJzZWVkIjo0NSwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjozNjgsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJyaW5nLTQiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjg0LCJ5Ijo4NCwid2lkdGgiOjQ4LCJoZWlnaHQiOjQ4LCJzdHJva2VDb2xvciI6IiMyNjEzMmUiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjY2JhMGY2IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Mywic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MCwib3BhY2l0eSI6MTAwLCJzZWVkIjo0NiwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjozNjksImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJyaW5nLTUiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjEwMSwieSI6MTAxLCJ3aWR0aCI6MTQsImhlaWdodCI6MTQsInN0cm9rZUNvbG9yIjoiIzI2MTMyZSIsImJhY2tncm91bmRDb2xvciI6IiMxOTBjMjYiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjozLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsInNlZWQiOjQ3LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjM3MCwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX1dLCJhcHBTdGF0ZSI6eyJuYW1lIjoic2l4LXBhdGhzIiwidmlld0JhY2tncm91bmRDb2xvciI6IiMxMjBlMjQifSwiZmlsZXMiOnt9fQ==)

1. Draw the pupil.
2. Draw larger circles around the same center.

> [!TIP]
> Trace a circle in the margin to reveal the summoning seal.

<!-- /fold -->

> [!CAUTION]
> Watch for rising debris.

[-Attraction-] {+Repulsion+}

<u>Which path absorbs chakra?</u> <u data-blank="Preta">＿＿＿＿</u>

```input
Preta
```

> [!IMPORTANT]
> Select text to see memories rise from the page.

<details>
<summary>Rain journal</summary>
<p><ruby>雨<rt>ame</rt></ruby> · Press <kbd>Esc</kbd> to leave the preview.</p>
</details>

[iris]: #iris

[^notes]: Formatting guide https://commonmark.org/help/
