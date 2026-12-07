import type CodeMirror from 'codemirror'
import 'codemirror/addon/mode/simple'

export default function registerDiagramModes(codeMirror: typeof CodeMirror): void {
  codeMirror.defineSimpleMode('mermaid', {
    start: [
      { regex: /%%.*/, token: 'comment' },
      { regex: /"[^"\r\n]*"|\[[^\]\r\n]*\]|\|[^|\r\n]+\|/, token: 'string' },
      {
        regex: /(?:--+|==+|-\.+-)[>ox]?|->>?/,
        token: 'operator diagram-arrow'
      },
      {
        regex: /\b(?:flowchart|graph|subgraph|direction|end|classDef|class|style|linkStyle|click|sequenceDiagram|participant|stateDiagram(?:-v2)?|classDiagram|erDiagram|gantt|pie)\b/,
        token: 'keyword'
      }
    ]
  })

  codeMirror.defineSimpleMode('flowchart', {
    start: [
      {
        regex: /(=>[ \t]*)(start|end|operation|inputoutput|input|output|subroutine|condition|parallel)\b(:[ \t]*)?([^\r\n|]*)/,
        token: ['operator diagram-arrow', 'keyword', 'punctuation', 'string']
      },
      {
        regex: /([,(][ \t]*)(yes|no|true|false|path[123]|left|right|top|bottom)(?=[ \t]*[,)]|$)/,
        token: ['bracket', 'atom']
      },
      { regex: /(\|)([\w-]+)/, token: ['punctuation', 'atom'] },
      { regex: /=>|->/, token: 'operator diagram-arrow' },
      { regex: /[():,|]/, token: 'bracket' }
    ]
  })
}
