---
Journal: The Vermilion Bird
Place: Mount Huqi
---

# A Night on Mount Huqi

Moonlight spilled into the chamber as You Ji tucked the quilt around Biyao. Something tapped against the lantern outside. Through her veil, she caught sight of a thread of black smoke curling under the door.

> Without looking back, she nudged the dying lamp a little closer to Biyao.

The Vermilion Bird Seal
----------------

She turned one palm upward and the other down. A **spark of silver** flared between them. The smoke split in two and fell in ashes. The brass ring on the door was still swinging.

### Light in her hands

As she stepped out, a sleeve brushed the lampstand behind her.

![Wings over the water](./featured/youji.svg "Mount Huqi at night")

- [x] Trim the charred wick
- [x] Close the chamber door
- [ ] Check the bridge once more

#### Behind the veil

>>>
A breeze lifted one corner of her veil. She caught a red feather and slipped it between the pages of her book.
>>>

##### An old memory

**In the margin** she found a single diagonal cut where a sword had grazed the page.[^note]

---

###### The lamp still burns

When she returned to the chamber, the lamp was still burning.

<!-- fold -->

**Night watch**

    Chamber → Corridor → Bridge

~~Extinguish the lamp~~ → ==Add oil==

<!-- /fold -->

- [The hand seal](#seal)
- [Sketch of the seal][sketch]

<a name="seal"></a>

<!-- table-layout: col-widths="1:125" -->

| Gesture | Effect | Light |
| :--- | :--- | ---: |
| Click | Stamp the seal | Vermilion |
| Right click | Feather guard | Violet |
| Middle click | Vermilion Bird | Silver |

> [!NOTE]
> Hold the left mouse button in a blank area to charge, then release to break the curse.

Let `T` be the time from pressing the button to reaching full charge.

$$
T = 0.42 + 1.10 = 1.52\,\mathrm{s}
$$

```yaml title="Seal" {2-4} max-lines=4
seal:
  name: Vermilion Bird
  delay: 420
  charge: 1100
  release: 1400
  unit: ms
```

> [!WARNING]
> Another lamp has gone out in the corridor.

<!-- tabs -->

### | Seal

```mermaid
flowchart LR
  A[Seal] --> B[Gather light] --> C[Break the curse]
```

### | Duration

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      {
        "effect": "Tap",
        "ms": 520
      },
      {
        "effect": "Guard",
        "ms": 900
      },
      {
        "effect": "Beam",
        "ms": 1400
      },
      {
        "effect": "Bird",
        "ms": 2350
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#e67b87"
  },
  "encoding": {
    "x": {
      "field": "effect",
      "type": "nominal",
      "title": null
    },
    "y": {
      "field": "ms",
      "type": "quantitative",
      "title": "ms"
    }
  }
}
```

### | Watch

```flowchart
st=>start: Watch
gate=>condition: Smoke?
yes=>operation: Cast seal
no=>operation: Wait
st->gate
gate(yes)->yes
gate(no)->no
```

### | Echo

```sequence
Bell->Gate: Ring
Gate-->Bell: Echo
```

````markdown title="PlantUML"
```plantuml
@startuml
Bell -> Gate: Ring
Gate --> Bell: Echo
@enduml
```
````

<!-- /tabs -->

<a name="sketch"></a>

<!-- fold open -->

**Silver crest**

<!-- drawing-layout: width="220" -->

![Vermilion seal](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJzZWFsLTAiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjUsInkiOjUsIndpZHRoIjoxOTAsImhlaWdodCI6MTkwLCJzdHJva2VDb2xvciI6IiNkNjg3OTUiLCJiYWNrZ3JvdW5kQ29sb3IiOiJ0cmFuc3BhcmVudCIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjIsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjAsIm9wYWNpdHkiOjEwMCwic2VlZCI6NzIwLCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjU0MSwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbH0seyJpZCI6InNlYWwtMSIsInR5cGUiOiJlbGxpcHNlIiwieCI6MTYsInkiOjE2LCJ3aWR0aCI6MTY4LCJoZWlnaHQiOjE2OCwic3Ryb2tlQ29sb3IiOiIjZGZjZGVjIiwiYmFja2dyb3VuZENvbG9yIjoidHJhbnNwYXJlbnQiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsInNlZWQiOjcyMSwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo1NDIsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGx9LHsiaWQiOiJzZWFsLTIiLCJ0eXBlIjoiZGlhbW9uZCIsIngiOjg0LCJ5IjoyNiwid2lkdGgiOjMyLCJoZWlnaHQiOjE0OCwic3Ryb2tlQ29sb3IiOiIjZmY3NTY4IiwiYmFja2dyb3VuZENvbG9yIjoidHJhbnNwYXJlbnQiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsInNlZWQiOjcyMiwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo1NDMsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGx9LHsiaWQiOiJzZWFsLTMiLCJ0eXBlIjoiZGlhbW9uZCIsIngiOjI2LCJ5Ijo4NCwid2lkdGgiOjE0OCwiaGVpZ2h0IjozMiwic3Ryb2tlQ29sb3IiOiIjZmZmMGRmIiwiYmFja2dyb3VuZENvbG9yIjoidHJhbnNwYXJlbnQiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoyLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsInNlZWQiOjcyMywidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjo1NDQsImFuZ2xlIjowLCJpc0RlbGV0ZWQiOmZhbHNlLCJncm91cElkcyI6W10sImJvdW5kRWxlbWVudHMiOm51bGx9LHsiaWQiOiJzZWFsLTQiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjkzLCJ5Ijo5Mywid2lkdGgiOjE0LCJoZWlnaHQiOjE0LCJzdHJva2VDb2xvciI6IiNmZmY2ZGMiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjZmY5YTg2IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MCwib3BhY2l0eSI6MTAwLCJzZWVkIjo3MjQsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6NTQ1LCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsfV0sImFwcFN0YXRlIjp7Im5hbWUiOiJ5b3VqaSIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjMTcxMDIyIn0sImZpbGVzIjp7fX0=)

1. Draw two concentric rings.
2. Place a silver star in the center.

> [!TIP]
> Trace a circle in either direction to turn the seal.

<!-- /fold -->

> [!CAUTION]
> Take care not to wake the sleeping girl.

[-Darkness-] {+Lamplight+}

<u>Which bird is on the seal?</u> <u data-blank="Vermilion Bird">＿＿＿＿</u>

```input
Vermilion Bird
```

> [!IMPORTANT]
> Select a line of text to mark its edges with feathers.

<details>
<summary>Night watch</summary>
<p><ruby>翎<rt>plume</rt></ruby> · Press <kbd>Esc</kbd> to leave the preview.</p>
</details>

[sketch]: #sketch

[^note]: Markdown reference https://commonmark.org/help/
