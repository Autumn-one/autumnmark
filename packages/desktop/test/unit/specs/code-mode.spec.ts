import { highlightTree } from '@lezer/highlight'
import { describe, expect, it } from 'vitest'
import { CODE_EXTENSIONS, codeLanguageForPath, isCodeMode, isCodePath, usesSourceView, type CodeLanguage } from '@shared/sourceView'
import { editorHighlight, editorLanguage } from '@/codeMirror/languages'

const samples: [CodeLanguage, string[], string][] = [
  ['python', ['py'], 'def demo(): pass'],
  ['javascript', ['js', 'mjs', 'cjs'], 'const answer = 42'],
  ['jsx', ['jsx'], '<span id="demo" />'],
  ['typescript', ['ts', 'mts', 'cts'], 'const n: number = 1'],
  ['tsx', ['tsx'], 'const el: JSX.Element = <span />'],
  ['json', ['json'], '{"enabled": true}'],
  ['css', ['css'], 'h1 { color: red }'],
  ['yaml', ['yaml', 'yml'], 'enabled: true'],
  ['toml', ['toml'], 'value = 1'],
  ['xml', ['xml'], '<root name="demo"/>'],
  ['ini', ['ini'], '[section]\nname=value'],
  ['shell', ['sh', 'bash'], 'echo "hello"'],
  ['powershell', ['ps1'], 'Write-Host "hello"'],
  ['sql', ['sql'], 'SELECT 1 FROM dual'],
  ['c', ['c', 'h'], 'int n = 1;'],
  ['cpp', ['cpp', 'hpp'], 'class A {};'],
  ['java', ['java'], 'public class A {}'],
  ['csharp', ['cs'], 'public class A {}'],
  ['go', ['go'], 'package main'],
  ['rust', ['rs'], 'fn main() {}']
]

describe('code files', () => {
  it.each(samples)('opens %s extensions with a working highlighter', (language, extensions, source) => {
    for (const extension of extensions) {
      const pathname = 'project.v1/example.' + extension.toUpperCase()
      expect(codeLanguageForPath(pathname)).toBe(language)
      expect(usesSourceView({ pathname, readOnly: true }, false)).toBe(true)
    }
    expect(isCodeMode(language)).toBe(true)
    const tree = editorLanguage(language).language.parser.parse(source)
    const tokens: string[] = []
    highlightTree(tree, editorHighlight, (_from, _to, classes) => tokens.push(classes))
    expect(tokens.length).toBeGreaterThan(0)
  })

  it('uses plain source text for files without a language or extension', () => {
    for (const pathname of ['js', 'a.js/README', 'a.html', 'a.HTM', 'a.constructor', '.env', 'test.log']) {
      expect(codeLanguageForPath(pathname)).toBe('plaintext')
      expect(usesSourceView({ pathname }, false)).toBe(true)
    }
    expect(isCodeMode('plaintext')).toBe(true)
    const tree = editorLanguage('plaintext').language.parser.parse('# heading')
    const tokens: string[] = []
    highlightTree(tree, editorHighlight, (_from, _to, classes) => tokens.push(classes))
    expect(tokens).toEqual([])
  })

  it('keeps the open dialog filters and Markdown and drawing views unchanged', () => {
    expect([...CODE_EXTENSIONS].sort()).toEqual(samples.flatMap(([, extensions]) => extensions).sort())
    for (const path of [undefined, null, '', 'a.ts.md', 'a.txt', 'note.MDX', 'art.excalidraw']) {
      expect(isCodePath(path)).toBe(false)
    }
    expect(isCodeMode({ name: 'markdown-math' })).toBe(false)
    expect(usesSourceView({ pathname: 'note.md', readOnly: true }, true)).toBe(false)
    expect(usesSourceView({ pathname: 'note.md' }, true)).toBe(true)
  })
})
