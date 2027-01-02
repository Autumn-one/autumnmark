import type { TState } from '@muyajs/core'
import { expect, it } from 'vitest'
import { hoverBlocks } from '@/services/hoverBlocks'

const table = (cells: number, text = 'cell', rows = 1): TState => ({
  name: 'table',
  children: Array.from({ length: rows }, () => ({
    name: 'table.row',
    children: Array.from({ length: cells }, () => ({ name: 'table.cell', text, meta: { align: 'none' } }))
  }))
})

it('retains safe siblings around omitted table, math, media and HTML blocks', () => {
  const paragraph = (text: string): TState => ({ name: 'paragraph', text })
  const blocks = [
    paragraph('first'), table(2, '![x][ref]'), paragraph('formula $x$'),
    paragraph('plain'), paragraph('![remote](https://example.invalid)'), table(2),
    paragraph('<audio>'), paragraph('am3:abc'), paragraph('last')
  ]
  expect([...hoverBlocks(blocks)]).toEqual([0, 3, 5, 8])
  expect([...hoverBlocks(blocks, false)]).toEqual([0, 3, 8])
})

it('bounds table text, cells and nested node counts', () => {
  expect(hoverBlocks([table(2, 'a'.repeat(1025))]).size).toBe(0)
  expect(hoverBlocks([table(81)]).size).toBe(0)
  expect(hoverBlocks([table(2, '<img>')]).size).toBe(0)
  expect(hoverBlocks([table(5)], false).size).toBe(0)
})

it('counts rows and cells independently and gives back the budget of a rejected table', () => {
  const tail: TState = { name: 'paragraph', text: 'after' }
  expect([...hoverBlocks([table(9, 'cell', 9), table(8, 'cell', 10), tail])]).toEqual([1, 2])
  expect(hoverBlocks([table(10, 'cell', 8)]).has(0)).toBe(true)
})

it('does not charge for the safe prefix of a list containing media', () => {
  const list: TState = {
    name: 'bullet-list', meta: { marker: '-', loose: false },
    children: Array.from({ length: 39 }, (_, i) => ({
      name: 'list-item', children: [{ name: 'paragraph', text: i === 38 ? '![x](https://example.invalid)' : 'safe' }]
    }))
  }
  expect([...hoverBlocks([list, table(3), { name: 'paragraph', text: 'after' }])]).toEqual([1, 2])
})

it('does not reserve a language for an unlabelled fence or one inside a rejected quote', () => {
  const code = (lang: string): TState => ({ name: 'code-block', meta: { type: 'fenced', lang }, text: '1' })
  const quote: TState = { name: 'block-quote', children: [code('ruby'), { name: 'paragraph', text: '<img>' }] }
  expect([...hoverBlocks([quote, ...['', 'js', 'css', 'ts', 'json', 'yaml'].map(code)])]).toEqual([1, 2, 3, 4, 5])
})
