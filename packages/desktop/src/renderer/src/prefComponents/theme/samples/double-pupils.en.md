---
Story: Perfect World · Shi Yi
Realm: Void God Realm
---

# Twin Sight

The gate in the clouds
----------------------

A stone gate hung above the last step. Beyond it lay a sea of clouds and the broken roofs of three ancient halls.

Shi Yi looked up. In each eye, **two pupils** caught the light. Where others saw only mist he saw a path.

> They watched the clouds part. He saw where the wind began.

### Two moments

A copper leaf slipped from the eaves. One pupil caught it turning in the wind. In the other, it had already passed through the clouds and struck a stone.

Shi Yi stepped into empty air. Far below, something rang.

The leaf had landed just where he had seen it.

![Two pupils and eight seals](./featured/double-pupils.svg "Twin Sight")

- [x] Climb the steps
- [ ] Find the hidden path
- [ ] Record the sound of copper striking stone

#### The Qilin steps

>>>
The first thunderclap came from underfoot. A ring of stone chips rose from the ground and hung motionless.
>>>

##### Light from above

A rune kindled on his chest. For an instant every mountain cast its shadow toward the horizon.[^sky]

---

###### A thousand years

His eyes followed the golden river. The arena had fallen into the clouds long ago. Only that last step remained.

<!-- fold -->

**Four moments**

    Sight → Steps → Light → Mending

~~Sight~~ → ==Mending==

<!-- /fold -->

- [Field notes](#arena)
- [Eye study][sky]

<a name="arena"></a>

<!-- table-layout: col-widths="1:125" -->

| Art | Trace | Count |
| :--- | :--- | ---: |
| Heavenly Sight | Seals | 8 |
| Qilin Steps | Ripples | 9 |

> [!NOTE]
> Each step left a gold line on the stone.

Total　`marks`　$N$

$$
N = 8 + 9 = 17
$$

```yaml title="Shi Yi" {2-4} max-lines=4
arena:
  gate: open
  leaf: copper
  pupils: 2
  seals: 8
  steps: 9
```

> [!WARNING]
> Step back beyond the gold line. The edge is cracking.

<!-- tabs -->

### | Acts

```mermaid
flowchart LR
  A[Sight] --> B[Steps] --> C[Light] --> D[Mending]
```

### | Lights

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      {
        "phase": "Sight",
        "count": 2
      },
      {
        "phase": "Steps",
        "count": 9
      },
      {
        "phase": "Light",
        "count": 1
      },
      {
        "phase": "Mending",
        "count": 5
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#48c3bf"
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
      "title": null
    }
  }
}
```

### | Mending

```flowchart
st=>start: Sight
fork=>condition: Sky cracked?
left=>operation: Mending
right=>operation: Steps
st->fork
fork(yes)->left
fork(no)->right
```

### | Echo

```sequence
Shi Yi->Gate: Sight
Gate-->Shi Yi: Echo
```

````markdown title="PlantUML"
```plantuml
@startuml
ShiYi -> Gate: Sight
Gate --> ShiYi: Echo
@enduml
```
````

<!-- /tabs -->

<a name="pupils"></a>

<!-- fold open -->

**Sketching two pupils**

<!-- drawing-layout: width="280" -->

![Double pupils](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJwdXBpbDAiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjAsInkiOjAsIndpZHRoIjoyMjQsImhlaWdodCI6MTU0LCJzdHJva2VDb2xvciI6IiNlMGFlNjAiLCJiYWNrZ3JvdW5kQ29sb3IiOiJ0cmFuc3BhcmVudCIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MTIzNCwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3NzMsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJwdXBpbDEiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjQ5LCJ5IjoxNCwid2lkdGgiOjEyNiwiaGVpZ2h0IjoxMjYsInN0cm9rZUNvbG9yIjoiIzdjZTNkZiIsImJhY2tncm91bmRDb2xvciI6IiMxMTQ3NTYiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjoxLCJvcGFjaXR5IjoxMDAsInNlZWQiOjEyMzUsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NzczLCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoicHVwaWwyIiwidHlwZSI6ImVsbGlwc2UiLCJ4Ijo2OSwieSI6NTcsIndpZHRoIjo0MCwiaGVpZ2h0Ijo0MCwic3Ryb2tlQ29sb3IiOiIjZWRjNDczIiwiYmFja2dyb3VuZENvbG9yIjoiIzA0MTYyMCIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MTIzNiwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3NzMsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsiaWQiOiJwdXBpbDMiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjExNSwieSI6NTcsIndpZHRoIjo0MCwiaGVpZ2h0Ijo0MCwic3Ryb2tlQ29sb3IiOiIjZWRjNDczIiwiYmFja2dyb3VuZENvbG9yIjoiIzA0MTYyMCIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjEsIm9wYWNpdHkiOjEwMCwic2VlZCI6MTIzNywidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo3NzMsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGwsImxvY2tlZCI6ZmFsc2V9XSwiYXBwU3RhdGUiOnsibmFtZSI6ImRvdWJsZS1wdXBpbHMiLCJ2aWV3QmFja2dyb3VuZENvbG9yIjoiIzExMTgyMiJ9LCJmaWxlcyI6e319)

1. Trace the outline.
2. Place two pupils inside the iris.

> [!TIP]
> Trace a circle with the pointer to invoke eight seals.

<!-- /fold -->

> [!CAUTION]
> Stones are still falling.

[-Broken-] {+Mended+}

<u>What gift was Shi Yi born with?</u> <u data-blank="Double pupils">＿＿＿＿</u>

```input
Double pupils
```

> [!IMPORTANT]
> Pick up the copper leaf and take it home.

<details>
<summary>Field notes</summary>
<p><ruby>瞳<rt>tóng</rt></ruby> · Press <kbd>Esc</kbd> to close the preview.</p>
</details>

[sky]: #pupils

[^sky]: Markdown reference https://commonmark.org/help/
