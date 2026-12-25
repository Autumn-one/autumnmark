---
place: Ashford Academy
journal: Chess room
---

# Code Geass

The day a demon was born
------------------------

The train had stopped beneath Shinjuku. Lelouch pressed his back against the cold carriage wall. The girl who had stepped between him and the soldiers fell. A moment later, he heard her voice inside his head.

She offered him a contract. As he accepted, a scarlet bird appeared in his left eye. The power of **Geass** could compel ==absolute obedience== from anyone who met his gaze.

> If the king stays behind, who will follow him?

### Before nightfall

- [x] Take Nunnally home.
- [ ] Return the chessboard before dinner.

## The Black Knights

When the cameras came on, a black mask caught the light. **Zero** announced the formation of the Black Knights. Nobody watching could see the expression behind the mask.

<!-- table-layout: col-widths="1:110" -->

| Piece | Player | Last move |
| :--- | :--- | :--- |
| Black king | Lelouch | Take the blame |
| White knight | Suzaku | Inherit the mask |

## A lonely throne

A white cloak spilled down the steps to where Suzaku knelt.

#### The folded score sheet

- Two initials in the corner
- A knight’s path on the back[^knight]

>>>
The two friends who once faced each other across the board stood on the same side at last.
>>>

**Notebook**　Two squares forward, one to the right.

> [!NOTE]
> K stands for king. N stands for knight.

$$
2 + 1 = 3
$$

> [!TIP]
> Turn the board and look again from White’s side.

<!-- fold -->

**Alternate route**

    A2 ── B4 ── D3

<!-- /fold -->

```yaml title="Move order" {3-4} max-lines=5
turns:
  - A2
  - B4
  - D3
  - C1
  - A2
```

> [!WARNING]
> White still has a second piece to play.

<!-- tabs -->

### | Route

```mermaid
flowchart LR
  A2 --> B4 --> D3 --> C1
```

### | Time

```vega-lite
{
  "width": 248,
  "height": 140,
  "data": { "values": [{"turn": 1, "seconds": 26}, {"turn": 2, "seconds": 7}, {"turn": 3, "seconds": 18}, {"turn": 4, "seconds": 4}] },
  "mark": { "type": "bar", "color": "#db4961" },
  "encoding": { "x": {"field": "turn", "type": "ordinal"}, "y": {"field": "seconds", "type": "quantitative"} }
}
```

### | Choice

```flowchart
st=>start: A2
cond=>condition: B4?
left=>operation: C3
done=>end: D3
st->cond
cond(no)->left->done
cond(yes)->done
```

### | Dialogue

```sequence
Lelouch->Suzaku: B4?
Suzaku->Lelouch: D3.
```

````markdown title="PlantUML"
```plantuml
@startuml
Lelouch -> Suzaku: B4
Suzaku -> Lelouch: D3
@enduml
```
````

<!-- /tabs -->

##### Replay

1. Set down the black king.
2. Leave the white knight on the board.

~~Endgame~~　[-Victory-] {+A promise+}

<!-- fold open -->

**The last move**

<!-- drawing-layout: width="280" -->

![Chessboard](data:application/x-excalidraw;base64,eyJ0eXBlIjoiZXhjYWxpZHJhdyIsInZlcnNpb24iOjIsInNvdXJjZSI6IkF1dHVtbk1hcmsiLCJhcHBTdGF0ZSI6eyJuYW1lIjoiY29kZS1nZWFzcyIsInZpZXdCYWNrZ3JvdW5kQ29sb3IiOiIjMjExNTJlIn0sImVsZW1lbnRzIjpbeyJ0eXBlIjoicmVjdGFuZ2xlIiwiaWQiOiJwaWVjZS0wIiwieCI6MCwieSI6MCwid2lkdGgiOjU2LCJoZWlnaHQiOjU2LCJhbmdsZSI6MCwic3Ryb2tlQ29sb3IiOiIjY2U5OTVlIiwiYmFja2dyb3VuZENvbG9yIjoiI2ZmZTRiOSIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjEsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjAsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJzZWVkIjoxMSwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjoxLCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJ1cGRhdGVkIjoxLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7InR5cGUiOiJyZWN0YW5nbGUiLCJpZCI6InBpZWNlLTEiLCJ4IjowLCJ5Ijo1Niwid2lkdGgiOjU2LCJoZWlnaHQiOjU2LCJhbmdsZSI6MCwic3Ryb2tlQ29sb3IiOiIjY2U5OTVlIiwiYmFja2dyb3VuZENvbG9yIjoiIzQyMjczOSIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjEsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjAsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJzZWVkIjoxMiwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjoxLCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJ1cGRhdGVkIjoxLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7InR5cGUiOiJyZWN0YW5nbGUiLCJpZCI6InBpZWNlLTIiLCJ4IjowLCJ5IjoxMTIsIndpZHRoIjo1NiwiaGVpZ2h0Ijo1NiwiYW5nbGUiOjAsInN0cm9rZUNvbG9yIjoiI2NlOTk1ZSIsImJhY2tncm91bmRDb2xvciI6IiNmZmU0YjkiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoxLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsImdyb3VwSWRzIjpbXSwic2VlZCI6MTMsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6MSwiaXNEZWxldGVkIjpmYWxzZSwiYm91bmRFbGVtZW50cyI6bnVsbCwidXBkYXRlZCI6MSwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJ0eXBlIjoicmVjdGFuZ2xlIiwiaWQiOiJwaWVjZS0zIiwieCI6MCwieSI6MTY4LCJ3aWR0aCI6NTYsImhlaWdodCI6NTYsImFuZ2xlIjowLCJzdHJva2VDb2xvciI6IiNjZTk5NWUiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjNDIyNzM5IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6MSwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MCwib3BhY2l0eSI6MTAwLCJncm91cElkcyI6W10sInNlZWQiOjE0LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjEsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsidHlwZSI6InJlY3RhbmdsZSIsImlkIjoicGllY2UtNCIsIngiOjU2LCJ5IjowLCJ3aWR0aCI6NTYsImhlaWdodCI6NTYsImFuZ2xlIjowLCJzdHJva2VDb2xvciI6IiNjZTk5NWUiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjNDIyNzM5IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6MSwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MCwib3BhY2l0eSI6MTAwLCJncm91cElkcyI6W10sInNlZWQiOjE1LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjEsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsidHlwZSI6InJlY3RhbmdsZSIsImlkIjoicGllY2UtNSIsIngiOjU2LCJ5Ijo1Niwid2lkdGgiOjU2LCJoZWlnaHQiOjU2LCJhbmdsZSI6MCwic3Ryb2tlQ29sb3IiOiIjY2U5OTVlIiwiYmFja2dyb3VuZENvbG9yIjoiI2ZmZTRiOSIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjEsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjAsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJzZWVkIjoxNiwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjoxLCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJ1cGRhdGVkIjoxLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7InR5cGUiOiJyZWN0YW5nbGUiLCJpZCI6InBpZWNlLTYiLCJ4Ijo1NiwieSI6MTEyLCJ3aWR0aCI6NTYsImhlaWdodCI6NTYsImFuZ2xlIjowLCJzdHJva2VDb2xvciI6IiNjZTk5NWUiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjNDIyNzM5IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6MSwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MCwib3BhY2l0eSI6MTAwLCJncm91cElkcyI6W10sInNlZWQiOjE3LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjEsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsidHlwZSI6InJlY3RhbmdsZSIsImlkIjoicGllY2UtNyIsIngiOjU2LCJ5IjoxNjgsIndpZHRoIjo1NiwiaGVpZ2h0Ijo1NiwiYW5nbGUiOjAsInN0cm9rZUNvbG9yIjoiI2NlOTk1ZSIsImJhY2tncm91bmRDb2xvciI6IiNmZmU0YjkiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoxLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsImdyb3VwSWRzIjpbXSwic2VlZCI6MTgsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6MSwiaXNEZWxldGVkIjpmYWxzZSwiYm91bmRFbGVtZW50cyI6bnVsbCwidXBkYXRlZCI6MSwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJ0eXBlIjoicmVjdGFuZ2xlIiwiaWQiOiJwaWVjZS04IiwieCI6MTEyLCJ5IjowLCJ3aWR0aCI6NTYsImhlaWdodCI6NTYsImFuZ2xlIjowLCJzdHJva2VDb2xvciI6IiNjZTk5NWUiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjZmZlNGI5IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6MSwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MCwib3BhY2l0eSI6MTAwLCJncm91cElkcyI6W10sInNlZWQiOjE5LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjEsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsidHlwZSI6InJlY3RhbmdsZSIsImlkIjoicGllY2UtOSIsIngiOjExMiwieSI6NTYsIndpZHRoIjo1NiwiaGVpZ2h0Ijo1NiwiYW5nbGUiOjAsInN0cm9rZUNvbG9yIjoiI2NlOTk1ZSIsImJhY2tncm91bmRDb2xvciI6IiM0MjI3MzkiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoxLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsImdyb3VwSWRzIjpbXSwic2VlZCI6MjAsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6MSwiaXNEZWxldGVkIjpmYWxzZSwiYm91bmRFbGVtZW50cyI6bnVsbCwidXBkYXRlZCI6MSwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJ0eXBlIjoicmVjdGFuZ2xlIiwiaWQiOiJwaWVjZS0xMCIsIngiOjExMiwieSI6MTEyLCJ3aWR0aCI6NTYsImhlaWdodCI6NTYsImFuZ2xlIjowLCJzdHJva2VDb2xvciI6IiNjZTk5NWUiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjZmZlNGI5IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6MSwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MCwib3BhY2l0eSI6MTAwLCJncm91cElkcyI6W10sInNlZWQiOjIxLCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjEsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsidHlwZSI6InJlY3RhbmdsZSIsImlkIjoicGllY2UtMTEiLCJ4IjoxMTIsInkiOjE2OCwid2lkdGgiOjU2LCJoZWlnaHQiOjU2LCJhbmdsZSI6MCwic3Ryb2tlQ29sb3IiOiIjY2U5OTVlIiwiYmFja2dyb3VuZENvbG9yIjoiIzQyMjczOSIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjEsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjAsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJzZWVkIjoyMiwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjoxLCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJ1cGRhdGVkIjoxLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7InR5cGUiOiJyZWN0YW5nbGUiLCJpZCI6InBpZWNlLTEyIiwieCI6MTY4LCJ5IjowLCJ3aWR0aCI6NTYsImhlaWdodCI6NTYsImFuZ2xlIjowLCJzdHJva2VDb2xvciI6IiNjZTk5NWUiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjNDIyNzM5IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6MSwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MCwib3BhY2l0eSI6MTAwLCJncm91cElkcyI6W10sInNlZWQiOjIzLCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjEsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsidHlwZSI6InJlY3RhbmdsZSIsImlkIjoicGllY2UtMTMiLCJ4IjoxNjgsInkiOjU2LCJ3aWR0aCI6NTYsImhlaWdodCI6NTYsImFuZ2xlIjowLCJzdHJva2VDb2xvciI6IiNjZTk5NWUiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjZmZlNGI5IiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6MSwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MCwib3BhY2l0eSI6MTAwLCJncm91cElkcyI6W10sInNlZWQiOjI0LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjEsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsidHlwZSI6InJlY3RhbmdsZSIsImlkIjoicGllY2UtMTQiLCJ4IjoxNjgsInkiOjExMiwid2lkdGgiOjU2LCJoZWlnaHQiOjU2LCJhbmdsZSI6MCwic3Ryb2tlQ29sb3IiOiIjY2U5OTVlIiwiYmFja2dyb3VuZENvbG9yIjoiIzQyMjczOSIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjEsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjAsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJzZWVkIjoyNSwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjoxLCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJ1cGRhdGVkIjoxLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfSx7InR5cGUiOiJyZWN0YW5nbGUiLCJpZCI6InBpZWNlLTE1IiwieCI6MTY4LCJ5IjoxNjgsIndpZHRoIjo1NiwiaGVpZ2h0Ijo1NiwiYW5nbGUiOjAsInN0cm9rZUNvbG9yIjoiI2NlOTk1ZSIsImJhY2tncm91bmRDb2xvciI6IiNmZmU0YjkiLCJmaWxsU3R5bGUiOiJzb2xpZCIsInN0cm9rZVdpZHRoIjoxLCJzdHJva2VTdHlsZSI6InNvbGlkIiwicm91Z2huZXNzIjowLCJvcGFjaXR5IjoxMDAsImdyb3VwSWRzIjpbXSwic2VlZCI6MjYsInZlcnNpb24iOjEsInZlcnNpb25Ob25jZSI6MSwiaXNEZWxldGVkIjpmYWxzZSwiYm91bmRFbGVtZW50cyI6bnVsbCwidXBkYXRlZCI6MSwibGluayI6bnVsbCwibG9ja2VkIjpmYWxzZX0seyJ0eXBlIjoiZGlhbW9uZCIsImlkIjoicGllY2UtMTYiLCJ4IjoxMiwieSI6MTI0LCJ3aWR0aCI6MzIsImhlaWdodCI6MzIsImFuZ2xlIjowLCJzdHJva2VDb2xvciI6IiNjZTk5NWUiLCJiYWNrZ3JvdW5kQ29sb3IiOiIjMTcwYjIwIiwiZmlsbFN0eWxlIjoic29saWQiLCJzdHJva2VXaWR0aCI6MSwic3Ryb2tlU3R5bGUiOiJzb2xpZCIsInJvdWdobmVzcyI6MCwib3BhY2l0eSI6MTAwLCJncm91cElkcyI6W10sInNlZWQiOjI3LCJ2ZXJzaW9uIjoxLCJ2ZXJzaW9uTm9uY2UiOjEsImlzRGVsZXRlZCI6ZmFsc2UsImJvdW5kRWxlbWVudHMiOm51bGwsInVwZGF0ZWQiOjEsImxpbmsiOm51bGwsImxvY2tlZCI6ZmFsc2V9LHsidHlwZSI6ImVsbGlwc2UiLCJpZCI6InBpZWNlLTE3IiwieCI6MTIzLCJ5IjoxMiwid2lkdGgiOjMyLCJoZWlnaHQiOjMyLCJhbmdsZSI6MCwic3Ryb2tlQ29sb3IiOiIjY2U5OTVlIiwiYmFja2dyb3VuZENvbG9yIjoiI2RjMjM0ZiIsImZpbGxTdHlsZSI6InNvbGlkIiwic3Ryb2tlV2lkdGgiOjEsInN0cm9rZVN0eWxlIjoic29saWQiLCJyb3VnaG5lc3MiOjAsIm9wYWNpdHkiOjEwMCwiZ3JvdXBJZHMiOltdLCJzZWVkIjoyOCwidmVyc2lvbiI6MSwidmVyc2lvbk5vbmNlIjoxLCJpc0RlbGV0ZWQiOmZhbHNlLCJib3VuZEVsZW1lbnRzIjpudWxsLCJ1cGRhdGVkIjoxLCJsaW5rIjpudWxsLCJsb2NrZWQiOmZhbHNlfV0sImZpbGVzIjp7fX0=)

> [!CAUTION]
> Someone tore out the last page.

<!-- /fold -->

<u>Who took the mask?</u> <u data-blank="Suzaku">＿＿</u>

```input
Suzaku
```

> [!IMPORTANT]
> Tell Nunnally about the game tomorrow.

---

## Zero Requiem

The square was crowded that day. A figure in black slipped through the guard. For a moment, a blade caught the sun.

![Chessboard at dusk](./featured/code-geass.svg "Zero Requiem")

###### Behind the mask

The crowd began to chant **Zero**. The mask remained. Someone else was wearing it now.

<details>
<summary>Bookmark</summary>
<p><ruby>王<rt>king</rt></ruby> · Press <kbd>Esc</kbd> to close the preview.</p>
</details>

[^knight]: This chess exercise was written for the theme preview. Markdown help at https://commonmark.org/help/
