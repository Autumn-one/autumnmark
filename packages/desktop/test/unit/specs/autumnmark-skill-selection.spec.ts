import { expect, it } from 'vitest'
import { locateSelectionInMarkdown } from '@shared/editorSelection'
import { projectSkillMedia } from '@shared/skillMedia'
import { buildSkillSelection, skillSelectionResponse } from '@shared/skillSelection'

it('keeps selected media consistent with extract-document-media and limits surrounding lines', () => {
  const markdown = '![selected](data:image/png;base64,QUJD)'
  const source = '![first](data:image/png;base64,REVG)\n' + markdown + '\nend'
  const selected = { documentId: 'd', markdown, range: locateSelectionInMarkdown(source, markdown), mode: 'source' as const, revision: 1 }
  const projection = projectSkillMedia(source)
  expect(buildSkillSelection('other', source, projection, selected)).toBeNull()
  expect(buildSkillSelection('d', source, projection, null)).toBeNull()
  const result = buildSkillSelection('d', source, projection, selected)
  expect(result?.media).toEqual([projection.media[1]])
  expect(result?.markdown).toBe(projection.markdown.slice(result?.startOffset, result?.endOffset))
  expect(skillSelectionResponse(projection.markdown, 'rev', result)).toMatchObject({
    contextBefore: projection.markdown.split('\n')[0], contextAfter: 'end', revision: 'rev', totalLines: 3
  })
})

it('maps LF offsets back into projected CRLF documents after an image and across lines', () => {
  const source = '![first](data:image/png;base64,REVG)\r\n汉🙂\r\nthird\r\nend'
  const projection = projectSkillMedia(source)
  for (const markdown of ['third', '汉🙂\nthird']) {
    const result = buildSkillSelection('d', source, projection, { documentId: 'd', markdown, revision: 1, mode: 'source' })
    expect(result?.markdown).toBe(markdown.replace('\n', '\r\n'))
    expect(projection.markdown.slice(result?.startOffset, result?.endOffset)).toBe(result?.markdown)
    expect(result?.endLine).toBe(3)
  }
})

it('remaps unlocated media exactly once and deduplicates repeated references', () => {
  const a = '![a](data:image/png;base64,QUJD)'
  const b = '![b](data:image/png;base64,REVG)'
  const markdown = [a, b, a].join('\n')
  const source = '![other](data:image/png;base64,R0hJ)\n' + markdown + '\n' + markdown
  const projection = projectSkillMedia(source)
  const result = buildSkillSelection('d', source, projection, { documentId: 'd', markdown, revision: 1, mode: 'reading' })
  const [, first, second] = projection.media
  expect(result?.startOffset).toBeUndefined()
  expect(result?.markdown).toBe(['![a](' + first.ref + ')', '![b](' + second.ref + ')', '![a](' + first.ref + ')'].join('\n'))
  expect(result?.media).toEqual([first, second])
})
