---
Arc: Dressrosa
Place: King's Plateau
---

# Gear Fourth

> As the fist sank back into the arm, the whole city seemed to hold its breath.

Boundman
--------

Luffy bit down on his arm and drew a deep breath. **Armament Haki** crept over his shoulders. Steam curled around the brim of his hat. His heels touched the cobbles and bounced right back up.

He heard his name from half a street away. The Birdcage was still closing.

### Kong Gun

His fist drew back another inch. By the time the first ring of steam cleared, his punch had crossed the street.

#### Culverin

The first blow missed by a hair. Then it took a right turn and came back.

![A punch changing course](./featured/gear-fourth.svg "Culverin")

##### King Kong Gun

The square went dark. Above the rooftops, ==a great black fist== blocked out the sun.

---

###### After the dust settled

The first window opened. Then the whole street followed.[^gear]

**Logbook** Sketch the fight in four panels.

- Leave the steam white.
- Pick out the knuckles in scarlet.
- Draw only the shadows of falling rubble in the last panel.

<!-- table-layout: col-widths="1:120" -->

| Panel | Width |
| :--- | ---: |
| Charge | 3 |
| Launch | 5 |
| Turn | 2 |
| Land | 2 |

> [!NOTE]
> Give the launch more room than the other panels.

>>>
The bell rang.

This time they heard every beat.
>>>

$$
3 + 5 + 2 + 2 = 12
$$

> [!TIP]
> Let the first shock wave break the panel border.

<!-- fold -->

**Pencil sketch**

    Charge → Launch → Turn → Land

<!-- /fold -->

```yaml title="Storyboard" {2-5} max-lines=5
scene: Dressrosa
widths:
  charge: 3
  launch: 5
  turn: 2
  land: 2
ink: vermilion
```

> [!WARNING]
> Keep speed lines clear of the fingers.

<!-- tabs -->

### | Order

```mermaid
flowchart LR
  A[Charge] --> B[Launch] --> C[Turn] --> D[Land]
```

### | Widths

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "panel": "Charge",
        "units": 3
      },
      {
        "panel": "Launch",
        "units": 5
      },
      {
        "panel": "Turn",
        "units": 2
      },
      {
        "panel": "Land",
        "units": 2
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#e74e35"
  },
  "encoding": {
    "x": {
      "field": "panel",
      "type": "ordinal",
      "sort": null,
      "title": null
    },
    "y": {
      "field": "units",
      "type": "quantitative",
      "title": null
    }
  }
}
```

### | Turn

```flowchart
st=>start: Launch
hit=>condition: Hit
bend=>operation: Turn
end=>end: Land
st->hit
hit(yes)->end
hit(no)->bend->hit
```

### | Echo

```sequence
Fist->Street: Bang!
Street-->Fist: Rumble!
```

````markdown title="PlantUML"
```plantuml
@startuml
Fist -> Street: Bang!
@enduml
```
````

<!-- /tabs -->

- [x] Draw the steam
- [x] Darken the knuckles
- [ ] Add a window at the corner

~~Straight line~~ [-Stop-] {+Turn+}

<!-- fold open -->

**Culverin’s path**

<!-- drawing-layout: width="280" -->

![Zigzag](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3sidHlwZSI6ImxpbmUiLCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjEzMDIsImlzRGVsZXRlZCI6ZmFsc2UsImlkIjoiYXJjIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6NCwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJhbmdsZSI6MCwieCI6NDAsInkiOjI4LCJzdHJva2VDb2xvciI6IiNkZjM4MjkiLCJiYWNrZ3JvdW5kQ29sb3IiOiJ0cmFuc3BhcmVudCIsIndpZHRoIjoyNjAsImhlaWdodCI6ODUsInNlZWQiOjYxMiwiZ3JvdXBJZHMiOltdLCJmcmFtZUlkIjpudWxsLCJyb3VuZG5lc3MiOm51bGwsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2UsInBvaW50cyI6W1swLDg1XSxbNjUsMF0sWzEyNiw3MV0sWzE3OSwxNV0sWzIyNSw3MF0sWzI2MCwzNV1dLCJsYXN0Q29tbWl0dGVkUG9pbnQiOm51bGwsInN0YXJ0QmluZGluZyI6bnVsbCwiZW5kQmluZGluZyI6bnVsbCwic3RhcnRBcnJvd2hlYWQiOm51bGwsImVuZEFycm93aGVhZCI6bnVsbH1dLCJhcHBTdGF0ZSI6eyJuYW1lIjoiZ2Vhci1mb3VydGgiLCJ2aWV3QmFja2dyb3VuZENvbG9yIjoiIzE1MTIxNCJ9LCJmaWxlcyI6e319)

1. Leave room before the target.
2. Finish the stroke after the last turn.

> [!CAUTION]
> Keep the second turn clear of the first.

<!-- /fold -->

<u>Which panel is widest?</u> <u data-blank="Launch">＿＿＿＿</u>

```input
Launch
```

> [!IMPORTANT]
> Leave a little blue sky in the last panel.

<details>
<summary>Margin note</summary>
<p><ruby>Gear Fourth<rt>ギアフォース</rt></ruby> · Press <kbd>Esc</kbd> to close the preview.</p>
</details>

[^gear]: Original theme vignette. Series information at https://one-piece.com/
