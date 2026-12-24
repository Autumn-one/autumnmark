---
place: Land of Waves
weather: mist turning to snow
---

# First Snow in the Mist

> A snowflake landed on the mask. Haku held out his hand for the next one.

A meeting in the woods
----------------------

Naruto woke to a little white flower hovering over his nose. A boy with a wicker basket was leaning over him. When Naruto opened his eyes, the boy smiled and tucked the flower back into the rim of the basket.

**Haku** wore no mask that morning. As he gathered the herbs, he asked Naruto whether there was someone he ==wanted to protect==.

### Spring in a basket

A breeze scattered petals through Naruto’s hair. As he brushed them away, he thought of Iruka. When he looked up, the boy was gone. The scent of crushed leaves lingered in the clearing.

- The herbs at the bottom of the basket were for Zabuza’s wounds.
- The wind carried the flower back to the grass before Haku reached the edge of the woods.

---

#### Crystal ice mirrors

Droplets rose from the bridge and froze in midair. Naruto looked up. In every mirror, on every side, stood the same masked figure.

A child by the water wrote down what he saw each time the mist lifted.[^bridge]

- [x] The distant piers
- [x] Mirrors made of water
- [ ] The face behind the mask

##### Flying senbon

A sliver of silver skimmed past Sasuke’s ear. By the time he saw where the next needle was headed, he had already stepped in front of Naruto.

A crack ran from the rim of the mask to the corner of an eye. As the porcelain fell, Naruto recognized *the boy from the woods*.

###### Across the bridge

Zabuza asked Kakashi to lay him beside Haku. After all that distance, he could finally reach out and touch Haku’s cheek.

![A mask in the snow at dusk](./featured/haku.svg "First snow on the bridge")

Years later, the child would tell people about two sets of footprints, side by side in the snow. An old sketchbook still held his tally of the lamps.

<!-- table-layout: col-widths="1:120" -->

| Place | Lamps | Color |
| :--- | ---: | :--- |
| Woods | 2 | Pale yellow |
| Ferry | 4 | Amber |
| Bridge | 3 | White |
| Far bank | 1 | Orange |

> [!NOTE]
> The fog was so thick that the last lamp appeared for only an instant.

>>>
How did you know it was a lamp?

When the fog lifted, its reflection was still there.
>>>

$$
2 + 4 + 3 + 1 = 10
$$

> [!TIP]
> Count the lamps all the way to the far bank.

<!-- fold -->

**On the back of the sketchbook**

    Woods ── Ferry ── Bridge ── Far bank

<!-- /fold -->

```yaml title="Bridge lamps" {3-6} max-lines=5
time: dusk
lamps:
  woods: 2
  ferry: 4
  bridge: 3
  far bank: 1
weather: snow
```

> [!WARNING]
> The reflections stretch as the tide comes in. Leave them out of the count.

<!-- tabs -->

### | Homeward

```mermaid
flowchart LR
  A[Woods] --> B[Ferry] --> C[Bridge] --> D[Far bank]
```

### | Lamps

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "place": "Woods",
        "lamps": 2
      },
      {
        "place": "Ferry",
        "lamps": 4
      },
      {
        "place": "Bridge",
        "lamps": 3
      },
      {
        "place": "Far bank",
        "lamps": 1
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#387e93",
    "cornerRadiusTopLeft": 3,
    "cornerRadiusTopRight": 3
  },
  "encoding": {
    "x": {
      "field": "place",
      "type": "ordinal",
      "title": null,
      "sort": null,
      "axis": {
        "labelAngle": 0
      }
    },
    "y": {
      "field": "lamps",
      "type": "quantitative",
      "title": "Lamps"
    }
  }
}
```

### | Mist

```flowchart
st=>start: Reach the ferry
clear=>condition: Can you see the lamps?
wait=>operation: Wait for the fog to lift
end=>end: Cross the bridge
st->clear
clear(yes)->end
clear(no)->wait->clear
```

### | Echo

```sequence
Child->Ferryman: How long is the bridge?
Ferryman-->Child: From the first lamp to the last.
```

````markdown title="PlantUML"
```plantuml
@startuml
Child->Ferryman: How long is the bridge?
Ferryman-->Child: From the first lamp to the last.
@enduml
```
````

<!-- /tabs -->

A correction in the margin　~~Rain~~　[-The rain stopped.-] {+It began to snow.+}

<!-- fold open -->

**Pencil sketch**

<!-- drawing-layout: width="280" -->

![Piers and ripples](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJhcHBTdGF0ZSI6eyJuYW1lIjoiaGFrdSIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjZjVmYmZmIn0sImZpbGVzIjp7fSwiZWxlbWVudHMiOlt7InR5cGUiOiJsaW5lIiwieCI6MCwieSI6MzksIndpZHRoIjoyODIsImhlaWdodCI6NiwicG9pbnRzIjpbWzAsMF0sWzEzOCwtNl0sWzI4MiwwXV0sInN0cm9rZUNvbG9yIjoiIzMxNTY2YSIsInN0cm9rZVdpZHRoIjozLCJzZWVkIjo4NiwiaWQiOiJicmlkZ2UwIn0seyJ0eXBlIjoibGluZSIsIngiOjAsInkiOjQ3LCJ3aWR0aCI6MjgyLCJoZWlnaHQiOjUsInBvaW50cyI6W1swLDBdLFsxMzgsLTVdLFsyODIsMF1dLCJzdHJva2VDb2xvciI6IiMzMTU2NmEiLCJzdHJva2VXaWR0aCI6Mywic2VlZCI6ODcsImlkIjoiYnJpZGdlMSJ9LHsidHlwZSI6ImxpbmUiLCJ4Ijo0MCwieSI6NDYsIndpZHRoIjowLCJoZWlnaHQiOjQzLCJwb2ludHMiOltbMCwwXSxbMCw0M11dLCJzdHJva2VDb2xvciI6IiMzMTU2NmEiLCJzdHJva2VXaWR0aCI6Mywic2VlZCI6ODgsImlkIjoiYnJpZGdlMiJ9LHsidHlwZSI6ImxpbmUiLCJ4Ijo4MCwieSI6NDQsIndpZHRoIjowLCJoZWlnaHQiOjQ1LCJwb2ludHMiOltbMCwwXSxbMCw0NV1dLCJzdHJva2VDb2xvciI6IiMzMTU2NmEiLCJzdHJva2VXaWR0aCI6Mywic2VlZCI6ODksImlkIjoiYnJpZGdlMyJ9LHsidHlwZSI6ImxpbmUiLCJ4IjoxMjAsInkiOjQzLCJ3aWR0aCI6MCwiaGVpZ2h0Ijo0NiwicG9pbnRzIjpbWzAsMF0sWzAsNDZdXSwic3Ryb2tlQ29sb3IiOiIjMzE1NjZhIiwic3Ryb2tlV2lkdGgiOjMsInNlZWQiOjkwLCJpZCI6ImJyaWRnZTQifSx7InR5cGUiOiJsaW5lIiwieCI6MTYwLCJ5Ijo0Mywid2lkdGgiOjAsImhlaWdodCI6NDYsInBvaW50cyI6W1swLDBdLFswLDQ2XV0sInN0cm9rZUNvbG9yIjoiIzMxNTY2YSIsInN0cm9rZVdpZHRoIjozLCJzZWVkIjo5MSwiaWQiOiJicmlkZ2U1In0seyJ0eXBlIjoibGluZSIsIngiOjIwMCwieSI6NDQsIndpZHRoIjowLCJoZWlnaHQiOjQ1LCJwb2ludHMiOltbMCwwXSxbMCw0NV1dLCJzdHJva2VDb2xvciI6IiMzMTU2NmEiLCJzdHJva2VXaWR0aCI6Mywic2VlZCI6OTIsImlkIjoiYnJpZGdlNiJ9LHsidHlwZSI6ImxpbmUiLCJ4IjoyNDAsInkiOjQ2LCJ3aWR0aCI6MCwiaGVpZ2h0Ijo0MywicG9pbnRzIjpbWzAsMF0sWzAsNDNdXSwic3Ryb2tlQ29sb3IiOiIjMzE1NjZhIiwic3Ryb2tlV2lkdGgiOjMsInNlZWQiOjkzLCJpZCI6ImJyaWRnZTcifSx7InR5cGUiOiJsaW5lIiwieCI6MCwieSI6ODksIndpZHRoIjo2MCwiaGVpZ2h0Ijo0LCJwb2ludHMiOltbMCwwXSxbMTgsLTNdLFszNCwxXSxbNjAsLTFdXSwic3Ryb2tlQ29sb3IiOiIjNjk5YWFmIiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjk0LCJpZCI6ImJyaWRnZTgifSx7InR5cGUiOiJsaW5lIiwieCI6NzMsInkiOjg5LCJ3aWR0aCI6NjAsImhlaWdodCI6NCwicG9pbnRzIjpbWzAsMF0sWzE4LC0zXSxbMzQsMV0sWzYwLC0xXV0sInN0cm9rZUNvbG9yIjoiIzY5OWFhZiIsInN0cm9rZVdpZHRoIjoyLCJzZWVkIjo5NSwiaWQiOiJicmlkZ2U5In0seyJ0eXBlIjoibGluZSIsIngiOjE1NCwieSI6ODksIndpZHRoIjo2MCwiaGVpZ2h0Ijo0LCJwb2ludHMiOltbMCwwXSxbMTgsLTNdLFszNCwxXSxbNjAsLTFdXSwic3Ryb2tlQ29sb3IiOiIjNjk5YWFmIiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjk2LCJpZCI6ImJyaWRnZTEwIn0seyJ0eXBlIjoibGluZSIsIngiOjIxNSwieSI6ODksIndpZHRoIjo2MCwiaGVpZ2h0Ijo0LCJwb2ludHMiOltbMCwwXSxbMTgsLTNdLFszNCwxXSxbNjAsLTFdXSwic3Ryb2tlQ29sb3IiOiIjNjk5YWFmIiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjk3LCJpZCI6ImJyaWRnZTExIn0seyJ0eXBlIjoibGluZSIsIngiOjEyOCwieSI6MjQsIndpZHRoIjoyOSwiaGVpZ2h0Ijo5LCJwb2ludHMiOltbMCwwXSxbOSwtN10sWzE5LC0yXSxbMjksLTldXSwic3Ryb2tlQ29sb3IiOiIjYWI0NjM3Iiwic3Ryb2tlV2lkdGgiOjIsInNlZWQiOjk4LCJpZCI6ImJyaWRnZTEyIn1dfQ==)

1. Draw a gentle arch and six piers.
2. Add ripples below the bridge and a bird overhead.

> [!CAUTION]
> The tide covers the steps beneath the bridge.

<!-- /fold -->

<u>Where were the most lamps?</u> <u data-blank="Ferry">＿＿＿＿</u>

```input
Ferry
```

> [!IMPORTANT]
> The child saved the last page for the snow and left it blank.

<details>
<summary>Colophon</summary>
<p><ruby>白<rt>Haku</rt></ruby> · Press <kbd>Esc</kbd> to close the preview.</p>
</details>

[^bridge]: The sketchbook is fictional. For Markdown syntax, see https://commonmark.org/help/
