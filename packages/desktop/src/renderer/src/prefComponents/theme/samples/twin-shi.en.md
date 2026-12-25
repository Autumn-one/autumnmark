---
Chronicle: Perfect World
Place: Sky Arena
---

# Duel of the Two Shi

Sky Arena
----------------

The clouds went still as Shi Hao climbed the last step. Across the arena, Shi Yi opened his eyes. In each iris stood **two pupils**. A chip of stone drifted back into the crack it came from.

> He owed an answer to the boy he had been.

The halberd swept down. Shi Hao caught it on the flat of his broken sword. Only when the two blades met did the stone begin to fall again.

### Wings Against Bronze

The walls of the bell closed in. Shi Hao folded the **wings of Kunpeng** into a space no wider than his palm. One beat and a hundred cracks ran up the bronze.

![Kunpeng and the double pupils](./featured/twin-shi.svg "Duel of the Two Shi")

- [x] Find the false eye
- [x] Listen for the thin spot
- [ ] Escape before the last note fades

#### A Bone Reborn

>>>
Shi Yi raised the stolen power against its first owner. As the light fell, Shi Hao looked down. A second light was growing in his chest.
>>>

##### Ten Grottoes

**From the stands.** At the tenth opening the light made a full circle.[^sky]

---

###### Silence Above the Clouds

When the dust settled, Shi Hao heard a pebble roll past his feet.

<!-- fold -->

**Four turns of the fight**

    Feint → Clash → Escape → Rebirth

~~Feint~~ → ==Rebirth==

<!-- /fold -->

- [Round notes](#arena)
- [Sketch][sky]

<a name="arena"></a>

<!-- table-layout: col-widths="1:125" -->

| Art | Motion | Count |
| :--- | :--- | ---: |
| Vermilion Bird | Strike | 4 |
| Qilin | Step | 9 |

> [!NOTE]
> A new crack opened with every step.

Total　`moves`　$N$

$$
N = 4 + 9 = 13
$$

```yaml title="Duel of the Two Shi" {2-4} max-lines=4
arena:
  location: sky
  sword: broken
  halberd: intact
  strikes: 4
  steps: 9
```

> [!WARNING]
> Keep back from the broken rim.

<!-- tabs -->

### | Rounds

```mermaid
flowchart LR
  A[Feint] --> B[Clash] --> C[Escape] --> D[Rebirth]
```

### | Lights

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      {
        "phase": "Feint",
        "count": 1
      },
      {
        "phase": "Clash",
        "count": 2
      },
      {
        "phase": "Escape",
        "count": 4
      },
      {
        "phase": "Rebirth",
        "count": 10
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#efad63"
  },
  "encoding": {
    "x": {
      "field": "phase",
      "type": "ordinal",
      "sort": null,
      "title": null,
      "axis": {
        "labelAngle": 0
      }
    },
    "y": {
      "field": "count",
      "type": "quantitative",
      "title": "Lights"
    }
  }
}
```

### | Escape

```flowchart
st=>start: Feint
fork=>condition: Bell broken?
left=>operation: Spread wings
right=>operation: Gather strength
st->fork
fork(yes)->left
fork(no)->right
```

### | Exchange

```sequence
Shi Yi->Shi Hao: Double pupils
Shi Hao-->Shi Yi: Kunpeng
```

````markdown title="PlantUML"
```plantuml
@startuml
ShiYi -> ShiHao: Double pupils
ShiHao --> ShiYi: Kunpeng
@enduml
```
````

<!-- /tabs -->

<a name="grottoes"></a>

<!-- fold open -->

**Ten grottoes in ink**

<!-- drawing-layout: width="280" -->

![Ten grottoes](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJncm90dG8tMCIsInR5cGUiOiJlbGxpcHNlIiwieCI6MTkyLCJ5Ijo5MCwid2lkdGgiOjI0LCJoZWlnaHQiOjI0LCJzdHJva2VDb2xvciI6IiNkYTkzMjkiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjMTg1MjY5IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMTcsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NzczLCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiZ3JvdHRvLTEiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjE3NS4wMDI1MTI0OTkzNzAzLCJ5IjoxMjguMjA2MDQxMzk5MDEwNzYsIndpZHRoIjoyNCwiaGVpZ2h0IjoyNCwic3Ryb2tlQ29sb3IiOiIjZGE5MzI5IiwiYmFja2dyb3VuZENvbG9yIjoiIzE4NTI2OSIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MTE4LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjc3NCwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6Imdyb3R0by0yIiwidHlwZSI6ImVsbGlwc2UiLCJ4IjoxMzAuNTAyNTEyNDk5MzcwMywieSI6MTUxLjgxODY3MzU1OTE4NSwid2lkdGgiOjI0LCJoZWlnaHQiOjI0LCJzdHJva2VDb2xvciI6IiNkYTkzMjkiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjMTg1MjY5IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMTksInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6Nzc1LCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiZ3JvdHRvLTMiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjc1LjQ5NzQ4NzUwMDYyOTY5LCJ5IjoxNTEuODE4NjczNTU5MTg1LCJ3aWR0aCI6MjQsImhlaWdodCI6MjQsInN0cm9rZUNvbG9yIjoiI2RhOTMyOSIsImJhY2tncm91bmRDb2xvciI6IiMxODUyNjkiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjEyMCwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3NzYsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJncm90dG8tNCIsInR5cGUiOiJlbGxpcHNlIiwieCI6MzAuOTk3NDg3NTAwNjI5NjksInkiOjEyOC4yMDYwNDEzOTkwMTA3Niwid2lkdGgiOjI0LCJoZWlnaHQiOjI0LCJzdHJva2VDb2xvciI6IiNkYTkzMjkiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjMTg1MjY5IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMjEsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6Nzc3LCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiZ3JvdHRvLTUiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjE0LCJ5Ijo5MC4wMDAwMDAwMDAwMDAwMSwid2lkdGgiOjI0LCJoZWlnaHQiOjI0LCJzdHJva2VDb2xvciI6IiNkYTkzMjkiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjMTg1MjY5IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJzZWVkIjoxMjIsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6Nzc4LCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiZ3JvdHRvLTYiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjMwLjk5NzQ4NzUwMDYyOTY3NCwieSI6NTEuNzkzOTU4NjAwOTg5MjYsIndpZHRoIjoyNCwiaGVpZ2h0IjoyNCwic3Ryb2tlQ29sb3IiOiIjZGE5MzI5IiwiYmFja2dyb3VuZENvbG9yIjoiIzE4NTI2OSIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MTIzLCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjc3OSwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6Imdyb3R0by03IiwidHlwZSI6ImVsbGlwc2UiLCJ4Ijo3NS40OTc0ODc1MDA2Mjk2NiwieSI6MjguMTgxMzI2NDQwODE1MDIsIndpZHRoIjoyNCwiaGVpZ2h0IjoyNCwic3Ryb2tlQ29sb3IiOiIjZGE5MzI5IiwiYmFja2dyb3VuZENvbG9yIjoiIzE4NTI2OSIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MTI0LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjc4MCwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6Imdyb3R0by04IiwidHlwZSI6ImVsbGlwc2UiLCJ4IjoxMzAuNTAyNTEyNDk5MzcwMywieSI6MjguMTgxMzI2NDQwODE1MDEzLCJ3aWR0aCI6MjQsImhlaWdodCI6MjQsInN0cm9rZUNvbG9yIjoiI2RhOTMyOSIsImJhY2tncm91bmRDb2xvciI6IiMxODUyNjkiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjEyNSwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3ODEsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJncm90dG8tOSIsInR5cGUiOiJlbGxpcHNlIiwieCI6MTc1LjAwMjUxMjQ5OTM3MDMsInkiOjUxLjc5Mzk1ODYwMDk4OTIzLCJ3aWR0aCI6MjQsImhlaWdodCI6MjQsInN0cm9rZUNvbG9yIjoiI2RhOTMyOSIsImJhY2tncm91bmRDb2xvciI6IiMxODUyNjkiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjEyNiwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3ODIsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9XSwiYXBwU3RhdGUiOnsibmFtZSI6InR3aW4tc2hpIiwidmlld0JhY2tncm91bmRDb2xvciI6IiMxMTE4MjIifSwiZmlsZXMiOnt9fQ==)

1. Trace a ring.
2. Mark ten openings along the rim.

> [!TIP]
> Trace a circle with the pointer to open the ten grottoes.

<!-- /fold -->

> [!CAUTION]
> Stones are still falling.

[-Ember-] {+Rebirth+}

<u>What gift was Shi Yi born with?</u> <u data-blank="Double pupils">＿＿＿＿</u>

```input
Double pupils
```

> [!IMPORTANT]
> Bring the broken sword home.

<details>
<summary>Notes from the stands</summary>
<p><ruby>瞳<rt>tóng</rt></ruby> · Press <kbd>Esc</kbd> to close the preview.</p>
</details>

[sky]: #grottoes "Sketch"

[^sky]: Markdown reference https://commonmark.org/help/
