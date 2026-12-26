---
Archive: Shinobi
River: Naka
---

# Madara Uchiha

The Final Valley
----------------

As boys, Madara and Hashirama skipped stones on the Naka. Years later they faced each other in the **Final Valley**. A blade of blue light grazed the mountaintop. The roar of the Nine-Tails shook the forest.

> They once carved their dreams into stone. Later, people carved them into stone.

### Project Tsuki no Me

On the tablet at Naka Shrine, Madara read of a way for everyone beneath the same moon to enter a dream of their own.

![Valley under a blood moon](./featured/madara.svg "Madara Uchiha")

- [x] Read the tablet
- [x] Awaken the Rinnegan
- [ ] Cast the pattern of the eye upon the moon

#### Two falling stars

>>>
The first meteor stopped just above the Allied Forces. As they drew breath, a second shadow fell through the clouds.
>>>

##### Limbo

**Field notes** Four shadows closed in from a world beyond sight.[^shadow]

---

###### A promise on the Naka

The river went still. A pebble landed on the far bank.

<!-- fold -->

**The message on the stone**

    Upstream → Around the trees → Home

~~Meet here~~ → ==Run==

<!-- /fold -->

- [Eyes](#eyes)
- [Iris sketch][iris]

<a name="eyes"></a>

<!-- table-layout: col-widths="1:125" -->

| Technique | Form | Count |
| :--- | :--- | ---: |
| Heaven Concealed | Meteors | 2 |
| Limbo | Shadows | 4 |

> [!NOTE]
> The two meteors fall one after the other.

Measure the time between impacts as `delay` $\Delta t$

$$
\Delta t = t_2 - t_1
$$

```yaml title="Madara Uchiha" {2-4} max-lines=4
battle:
  location: valley
  moon: red
  shadows: 4
  meteors: 2
  sky: clear
```

> [!WARNING]
> Do not look directly at the moon.

<!-- tabs -->

### | Journey

```mermaid
flowchart LR
  A[Naka River] --> B[Leaf Village] --> C[Final Valley]
```

### | Patterns

```vega-lite
{
  "width": 244,
  "height": 138,
  "data": {
    "values": [
      { "eye": "I", "count": 1 },
      { "eye": "II", "count": 2 },
      { "eye": "III", "count": 3 },
      { "eye": "IV", "count": 9 }
    ]
  },
  "mark": { "type": "bar", "color": "#ee5445" },
  "encoding": {
    "x": { "field": "eye", "type": "ordinal", "title": null },
    "y": { "field": "count", "type": "quantitative", "title": "Tomoe" }
  }
}
```

### | Moonlight

```flowchart
st=>start: Moonrise
gate=>condition: Sheltered?
yes=>operation: Awake
no=>operation: Asleep
st->gate
gate(yes)->yes
gate(no)->no
```

### | Duel

```sequence
Madara->Hashirama: Fire Style
Hashirama-->Madara: Wood Style
```

````markdown title="PlantUML"
```plantuml
@startuml
Madara -> Hashirama: Fire
Hashirama --> Madara: Wood
@enduml
```
````

<!-- /tabs -->

<a name="iris"></a>

<!-- fold open -->

**Three tomoe**

<!-- drawing-layout: width="220" -->

![Sharingan](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJpcmlzLTAiLCJ0eXBlIjoiZWxsaXBzZSIsIngiOjEwLCJ5IjoxMCwid2lkdGgiOjE5NiwiaGVpZ2h0IjoxOTYsInN0cm9rZUNvbG9yIjoiIzE5MDkxMCIsImJhY2tncm91bmRDb2xvciI6IiNlYjI5MWEiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjozLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsInNlZWQiOjQyLCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjM2NSwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6ImlyaXMtMSIsInR5cGUiOiJlbGxpcHNlIiwieCI6NDgsInkiOjQ4LCJ3aWR0aCI6MTIwLCJoZWlnaHQiOjEyMCwic3Ryb2tlQ29sb3IiOiIjMTkwOTEwIiwiYmFja2dyb3VuZENvbG9yIjoidHJhbnNwYXJlbnQiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjozLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsInNlZWQiOjQzLCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjM2NiwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6ImlyaXMtMiIsInR5cGUiOiJlbGxpcHNlIiwieCI6OTIsInkiOjkyLCJ3aWR0aCI6MzIsImhlaWdodCI6MzIsInN0cm9rZUNvbG9yIjoiIzE5MDkxMCIsImJhY2tncm91bmRDb2xvciI6IiMxOTA5MTAiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjozLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsInNlZWQiOjQ0LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjM2NywiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6ImlyaXMtMyIsInR5cGUiOiJlbGxpcHNlIiwieCI6OTgsInkiOjM4LCJ3aWR0aCI6MjAsImhlaWdodCI6MjAsInN0cm9rZUNvbG9yIjoiIzE5MDkxMCIsImJhY2tncm91bmRDb2xvciI6IiMxOTA5MTAiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjozLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsInNlZWQiOjQ1LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjM2OCwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJpZCI6ImlyaXMtNCIsInR5cGUiOiJlbGxpcHNlIiwieCI6MTUwLCJ5IjoxMjgsIndpZHRoIjoyMCwiaGVpZ2h0IjoyMCwic3Ryb2tlQ29sb3IiOiIjMTkwOTEwIiwiYmFja2dyb3VuZENvbG9yIjoiIzE5MDkxMCIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjMsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjAsIm9wYWNpdHkiOjEwMCwic2VlZCI6NDYsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6MzY5LCJhbmdsZSI6MCwiaXNEZWxldGVkIjpmYWxzZSwiZ3JvdXBJZHMiOltdLCJib3VuZEVsZW1lbnRzIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7ImlkIjoiaXJpcy01IiwidHlwZSI6ImVsbGlwc2UiLCJ4Ijo0NiwieSI6MTI4LCJ3aWR0aCI6MjAsImhlaWdodCI6MjAsInN0cm9rZUNvbG9yIjoiIzE5MDkxMCIsImJhY2tncm91bmRDb2xvciI6IiMxOTA5MTAiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjozLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsInNlZWQiOjQ3LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjM3MCwiYW5nbGUiOjAsImlzRGVsZXRlZCI6ZmFsc2UsImdyb3VwSWRzIjpbXSwiYm91bmRFbGVtZW50cyI6bnVsbCwibG9ja2VkIjpmYWxzZX1dLCJhcHBTdGF0ZSI6eyJuYW1lIjoibWFkYXJhIiwidmlld0JhY2tncm91bmRDb2xvciI6IiMyNjFiMWUifSwiZmlsZXMiOnt9fQ==)

1. Draw a circle around the pupil.
2. Place a tomoe every 120 degrees.

> [!TIP]
> Trace a circle in the margin to cast Infinite Tsukuyomi.

<!-- /fold -->

> [!CAUTION]
> The rock underfoot is cracking.

[-Reality-] {+Dream+}

<u>What is the Uchiha crest?</u> <u data-blank="Fan">＿＿＿＿</u>

```input
Fan
```

> [!IMPORTANT]
> Remember the warning on the back of the stone.

<details>
<summary>Notes</summary>
<p><ruby>斑<rt>Madara</rt></ruby> · Press <kbd>Esc</kbd> to close the preview.</p>
</details>

[iris]: #iris

[^shadow]: Markdown reference https://commonmark.org/help/
