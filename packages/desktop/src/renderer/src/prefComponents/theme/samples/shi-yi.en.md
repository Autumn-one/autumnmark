---
Chronicle: Perfect World
Place: Sky Arena
---

# The Double Pupils

Through the Veil
----------------

The wind stopped at the ninth step. Shi Yi looked up. Among all the stones suspended overhead, a single grain of dust was still falling.

To anyone else it was a speck of ash. Through his **double pupils**, Shi Yi saw it cast two shadows. One sank into the clouds. The other ran back through time to the unbroken arena.

> If I can see every step behind me, let me see the path I never took.

### A Rift Between Pupils

Thunder rolled beneath the clouds. Jade light drew inward. One by one, golden runes traced a hairline fracture between his pupils.

![The celestial gate](./featured/shi-yi.svg "The Double Pupils")

- [x] Trace the pattern inside the bronze ring
- [x] Mark all nine hoofprints
- [ ] Find the crack in the ninth step

#### Heavenly Judgment

>>>
Shi Yi stood still. The sky moved first. A shaft of white gold pierced the storm and struck the top of the stairs.
>>>

##### Mending the Sky

**From the stands.** Jade light caught the falling shards. Pillars rose and banners unfurled. Only an old crack in the steps refused to close.[^sky]

---

###### The Ninth Step

Shi Yi looked down for a long time. Then he stepped over it.

<!-- fold -->

**Four turns of the fight**

    Gaze → Gather → Rift → Mend

~~Gaze~~ → ==Mend==

<!-- /fold -->

- [Field notes](#arena)
- [Sketch of the pupils][sky]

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

```yaml title="The Double Pupils" {2-4} max-lines=4
arena:
  location: sky
  iris: jade
  pupils: 2
  strikes: 4
  steps: 9
```

> [!WARNING]
> Keep back from the broken rim.

<!-- tabs -->

### | Rounds

```mermaid
flowchart LR
  A[Gaze] --> B[Gather] --> C[Rift] --> D[Mend]
```

### | Lights

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      {
        "phase": "Gaze",
        "count": 1
      },
      {
        "phase": "Gather",
        "count": 2
      },
      {
        "phase": "Rift",
        "count": 4
      },
      {
        "phase": "Mend",
        "count": 10
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#55caba"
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

### | Rift

```flowchart
st=>start: Gaze
fork=>condition: Gate open?
left=>operation: Restore the stone
right=>operation: Gather strength
st->fork
fork(yes)->left
fork(no)->right
```

### | Exchange

```sequence
Shi Yi->Arena: Double pupils
Arena-->Shi Yi: Hidden fracture
```

````markdown title="PlantUML"
```plantuml
@startuml
ShiYi -> Arena: Double pupils
Arena --> ShiYi: Hidden fracture
@enduml
```
````

<!-- /tabs -->

<a name="pupils"></a>

<!-- fold open -->

**A sketch of the pupils**

<!-- drawing-layout: width="280" -->

![Double pupils](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJwdXBpbC0wIiwidHlwZSI6ImVsbGlwc2UiLCJ4IjowLCJ5IjowLCJ3aWR0aCI6MjY0LCJoZWlnaHQiOjEzNCwic3Ryb2tlQ29sb3IiOiIjZTliZTc4IiwiYmFja2dyb3VuZENvbG9yIjoidHJhbnNwYXJlbnQiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjExNywidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3NzMsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJwdXBpbC0xIiwidHlwZSI6ImVsbGlwc2UiLCJ4Ijo3MSwieSI6MjgsIndpZHRoIjo3OCwiaGVpZ2h0Ijo3OCwic3Ryb2tlQ29sb3IiOiIjNzVlNWNlIiwiYmFja2dyb3VuZENvbG9yIjoiIzBiMjYyYiIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MTE3LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjc3MywiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6InB1cGlsLTIiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjE1OSwieSI6NDgsIndpZHRoIjozOCwiaGVpZ2h0IjozOCwic3Ryb2tlQ29sb3IiOiIjNzVlNWNlIiwiYmFja2dyb3VuZENvbG9yIjoiIzBiMjYyYiIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MTE3LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjc3MywiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX1dLCJhcHBTdGF0ZSI6eyJuYW1lIjoic2hpLXlpIiwidmlld0JhY2tncm91bmRDb2xvciI6IiMxMTE4MjIifSwiZmlsZXMiOnt9fQ==)

1. Trace a ring.
2. Draw one large pupil and one small pupil inside it.

> [!TIP]
> Trace a circle with the pointer to open the celestial gate.

<!-- /fold -->

> [!CAUTION]
> Stones are still falling.

[-Ember-] {+Mend+}

<u>What gift was Shi Yi born with?</u> <u data-blank="Double pupils">＿＿＿＿</u>

```input
Double pupils
```

> [!IMPORTANT]
> Remember the ninth step.

<details>
<summary>Notes from the stands</summary>
<p><ruby>瞳<rt>tóng</rt></ruby> · Press <kbd>Esc</kbd> to close the preview.</p>
</details>

[sky]: #pupils "Sketch"

[^sky]: Markdown reference https://commonmark.org/help/
