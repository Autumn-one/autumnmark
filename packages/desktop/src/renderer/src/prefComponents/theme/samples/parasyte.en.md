---
Place: Shinichi's desk
Time: 2 a.m.
---

# Parasyte

The other me
------------

At two in the morning, the sound of a page turning woke me.

The lamp was on. My **right hand** held a page down with one finger and leafed back through the dictionary with another.

> Shinichi, when you say “I”, do you count this hand?

Before I could answer, ==Migi== pushed the book across the desk. One word on the page had been circled twice in pencil.

### Field notes

- [x] Leave the dictionary by the bed with its spine to the right.
- [ ] Ask Migi if he dreams.

## Two heartbeats

On the morning train my right hand tightened around the strap. A little boy with a backpack ducked under my arm.

Without opening his eye, Migi tapped twice against my palm. I tapped twice in reply.

<!-- table-layout: col-widths="1:110" -->

| Time | What I did | What my hand did |
| :--- | :--- | :--- |
| 02:00 | Woke up | Looked up “I” |
| 07:35 | Stepped aside | Gripped the strap |
| 17:20 | Stopped walking | Opened its fingers |

## The edge of survival

A moth struck a lamp on the footbridge after school. Its wings brushed the inside of the glass, round and round.

> Is it heading where it thinks it is?

By the time I dragged over a chair, my right hand had already loosened the first screw.

#### Under the lamp

- Stand on the chair
- Lift the shade
- Wait for the moth to fly out[^lamp]

>>>
Would he have reached for the lamp if I hadn't brought the chair?
>>>

**Notebook.** I timed four pauses between beats of its wings.

> [!NOTE]
> I started counting when the moth hit the glass.

$$
3 + 5 + 8 + 13 = 29
$$

> [!TIP]
> Compare the pauses to see how the moth slowed down.

<!-- fold -->

**The way back**

    Station ── Footbridge ── Lamp ── Home

<!-- /fold -->

```yaml title="At the footbridge" {3-4} max-lines=5
unit: seconds
intervals:
  - 3
  - 5
  - 8
  - 13
```

> [!WARNING]
> Let the hot glass cool before putting it back.

<!-- tabs -->

### | Path

```mermaid
flowchart LR
  A[Bridge] --> B[Lamp]
  B --> C[Sky]
```

### | Pauses

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": {
    "values": [
      {
        "interval": 1,
        "seconds": 3
      },
      {
        "interval": 2,
        "seconds": 5
      },
      {
        "interval": 3,
        "seconds": 8
      },
      {
        "interval": 4,
        "seconds": 13
      }
    ]
  },
  "mark": {
    "type": "bar",
    "color": "#ab422e"
  },
  "encoding": {
    "x": {
      "field": "interval",
      "type": "ordinal"
    },
    "y": {
      "field": "seconds",
      "type": "quantitative"
    }
  }
}
```

### | Choice

```flowchart
st=>start: Moth
cond=>condition: Way out?
open=>operation: Lift the shade
done=>end: Flight
st->cond
cond(no)->open->done
cond(yes)->done
```

### | Conversation

```sequence
Shinichi->Migi: A hand?
Migi->Shinichi: Already open.
```

````markdown title="PlantUML"
```plantuml
@startuml
Shinichi -> Migi: I have a chair
Migi -> Shinichi: Look up
@enduml
```
````

<!-- /tabs -->

##### Letting go

1. Put the chair back.
2. Change one word in the notebook.

~~Observer~~　[-I-] {+We+}

<!-- fold open -->

**Flight path**

<!-- drawing-layout: width="280" -->

![Flight path](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJlbGVtZW50cyI6W3siaWQiOiJtb3RoLXBhdGgiLCJ0eXBlIjoibGluZSIsIngiOjEyLCJ5Ijo0NCwid2lkdGgiOjIxMCwiaGVpZ2h0Ijo2MiwiYW5nbGUiOjAsInN0cm9rZUNvbG9yIjoiI2FiNDIyZSIsImJhY2tncm91bmRDb2xvciI6InRyYW5zcGFyZW50IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6Miwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MSwib3BhY2l0eSI6MTAwLCJncm91cElkcyI6W10sInNlZWQiOjI1NSwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjoxLCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJ1cGRhdGVkIjoxLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlLCJwb2ludHMiOltbMCwwXSxbNDAsLTI3XSxbNzgsMTJdLFsxMTIsLTM4XSxbMTY5LDE4XSxbMjEwLC00NF1dLCJsYXN0Q29tbWl0dGVkUG9pbnQiOm51bGwsInN0YXJ0QmluZGluZyI6bnVsbCwiZW5kQmluZGluZyI6bnVsbCwic3RhcnRBcnJvd2hlYWQiOm51bGwsImVuZEFycm93aGVhZCI6bnVsbH1dLCJhcHBTdGF0ZSI6eyJ2aWV3QmFja2dyb3VuZENvbG9yIjoiI2ZhZjhmMiIsIm5hbWUiOiJwYXJhc3l0ZSJ9fQ==)

> [!CAUTION]
> I drew the final stretch from memory at dusk.

<!-- /fold -->

<u>How many observers?</u> <u data-blank="Two">___</u>

```input
Two
```

> [!IMPORTANT]
> Check the lamp tomorrow.

---

## Daybreak

The next day the dictionary was shut. The pencil had rolled onto the floor. Wind billowed through the curtains.

![Home](./featured/parasyte.svg "Symbiosis")

###### A pencil mark

I reached down to pick it up. My right hand looked ordinary again. I left the faint pencil mark on my palm.

<details>
<summary>Bookmark</summary>
<p><ruby>Right<rt>みぎ</rt></ruby> · Press <kbd>Esc</kbd> to leave the preview.</p>
</details>

[^lamp]: An original story for the theme preview. Markdown reference at https://commonmark.org/help/
