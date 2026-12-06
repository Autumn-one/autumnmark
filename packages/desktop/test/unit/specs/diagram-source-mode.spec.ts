import { describe, expect, it } from 'vitest'
import 'codemirror/addon/runmode/runmode'
import codeMirror from '@/codeMirror'

describe('diagram highlighting in Markdown source mode', () => {
  it('treats TeX delimiters in Mermaid labels as diagram text', () => {
    const output = document.createElement('div')
    codeMirror.runMode([
      '```mermaid',
      'flowchart LR',
      '%% Example',
      'A[Cost $x$] -->|Approved| B[Done]',
      '```',
      '',
      'Outside $x$'
    ].join('\n'), 'markdown-math', output)

    expect(output.querySelector('.cm-keyword')?.textContent).toBe('flowchart')
    expect(output.querySelector('.cm-diagram-arrow')?.textContent).toBe('-->')
    expect(output.querySelector('.cm-string')?.textContent).toBe('[Cost $x$]')
    expect(output.querySelectorAll('.cm-formatting-math')).toHaveLength(2)
  })

  it('highlights Flowchart.js declarations, labels, arrows and branch arguments', () => {
    const output = document.createElement('div')
    codeMirror.runMode([
      '~~~flowchart',
      'check=>condition: Ready?|approved',
      'check(yes, right)->done',
      '~~~'
    ].join('\n'), 'markdown-math', output)

    const styledText = (selector: string) =>
      Array.from(output.querySelectorAll(selector), token => token.textContent).join('')

    expect(styledText('.cm-keyword')).toBe('condition')
    expect(styledText('.cm-string')).toBe('Ready?')
    expect(styledText('.cm-diagram-arrow')).toBe('=>->')
    expect(styledText('.cm-atom')).toBe('approvedyesright')
  })
})
