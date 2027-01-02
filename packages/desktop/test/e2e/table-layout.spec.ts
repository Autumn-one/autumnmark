import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { clickMenuById, launchWithMarkdown, sendIpcToRenderer, toggleReadingMode } from './helpers'

test('merges a dragged rectangle from the context menu, saves, and splits without losing text', async() => {
  const source = '| Name | Notes | Total |\n| --- | --- | --- |\n| A | B | C |\n| D | E | F |\n'
  const { app, page, filePath } = await launchWithMarkdown(source, { preferences: { language: 'en' } })
  try {
    await app.evaluate(({ Menu }) => {
      Menu.prototype.popup = function(options) {
        const action = this.items.find(item => item.label === 'Merge Cells' || item.label === 'Split Cells')
        if (action?.enabled) action.click()
        options?.callback?.()
      }
    })
    const grid = page.locator('.mu-table-inner')
    const cells = grid.locator('td')
    await expect(cells).toHaveCount(9)
    const first = cells.nth(3)
    const last = cells.nth(7)
    await first.hover()
    await page.mouse.down()
    await last.hover()
    await page.mouse.up()
    await expect(grid.locator('.mu-table-cell-selected')).toHaveCount(4)
    await last.click({ button: 'right' })
    await expect(first).toHaveAttribute('colspan', '2')
    await expect(first).toHaveAttribute('rowspan', '2')
    await expect(last).toBeHidden()
    await expect(grid.locator('td:visible')).toHaveCount(6)
    await clickMenuById(app, 'fileSaveMenuItem')
    await expect.poll(() => readFileSync(filePath, 'utf8')).toContain('merge="A2:B3"')
    expect(readFileSync(filePath, 'utf8')).toMatch(/\|\s*D\s*\|\s*E\s*\|/)
    await toggleReadingMode(page)
    await expect(last).toBeHidden()
    await expect(first).toHaveAttribute('rowspan', '2')
    await toggleReadingMode(page)
    await first.click()
    await first.click({ button: 'right' })
    await expect(last).toBeVisible()
    await expect(last).toHaveText('E')
    await clickMenuById(app, 'fileSaveMenuItem')
    await expect.poll(() => readFileSync(filePath, 'utf8')).not.toContain('table-layout')
  } finally {
    await app.close()
  }
})

test('resizes columns under a merged header and navigates around covered cells', async() => {
  const source = '<!-- table-layout: col-widths="1:120,2:140,3:160" merge="A1:B1,A2:A3" -->\n\n' +
    '| Name | Notes | Total |\n| --- | --- | --- |\n| A | B | C |\n| D | E | F |\n'
  const { app, page, filePath } = await launchWithMarkdown(source)
  try {
    const cells = page.locator('.mu-table-inner td')
    await expect(cells.nth(0)).toHaveAttribute('colspan', '2')
    await cells.nth(0).click()
    await page.keyboard.press('Tab')
    const activeCell = () => page.evaluate(() => document.getSelection()?.anchorNode?.parentElement?.closest('td')?.textContent)
    await expect.poll(activeCell).toBe('Total')
    await cells.nth(7).click()
    await page.keyboard.press('ArrowUp')
    await expect.poll(activeCell).toBe('B')
    await page.keyboard.press('ArrowUp')
    await expect.poll(activeCell).toBe('Name')
    const header = await cells.first().boundingBox()
    if (!header) throw new Error('Missing merged header')
    const y = header.y + header.height / 2
    await page.mouse.move(header.x + header.width - 1, y)
    await page.mouse.down()
    await page.mouse.move(header.x + header.width + 19, y, { steps: 4 })
    await page.mouse.up()
    await clickMenuById(app, 'fileSaveMenuItem')
    await expect.poll(() => readFileSync(filePath, 'utf8')).toContain('col-widths="1:120,2:160,3:140" merge="A1:B1,A2:A3"')
  } finally {
    await app.close()
  }
})

test('resizes the full table height, then moves a divider without moving the bottom edge', async() => {
  const source = '<!-- table-layout: row-min-heights="1:64,2:96" -->\n\n| Name | Notes |\n| --- | --- |\n| A | B |\n'
  const { app, page, filePath } = await launchWithMarkdown(source)
  try {
    const rows = page.locator('.mu-table-inner tr')
    const heights = () => rows.evaluateAll(items => items.map(row => row.getBoundingClientRect().height))
    await expect(rows).toHaveCount(2)
    const bottom = await rows.last().boundingBox()
    if (!bottom) throw new Error('Table is outside the viewport')
    const x = bottom.x + 20
    const y = bottom.y + bottom.height - 1
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x, y + 40, { steps: 4 })
    expect(await heights()).toEqual([80, 120])
    await page.mouse.up()
    const header = await rows.first().boundingBox()
    if (!header) throw new Error('Missing header after resize')
    const divider = header.y + header.height - 1
    await page.mouse.move(x, divider)
    await page.mouse.down()
    await page.mouse.move(x, divider - 16, { steps: 4 })
    expect(await heights()).toEqual([64, 136])
    await page.mouse.up()
    await clickMenuById(app, 'fileSaveMenuItem')
    await expect.poll(() => readFileSync(filePath, 'utf8')).toContain('row-min-heights="1:64,2:136"')
    await toggleReadingMode(page)
    await expect.poll(heights).toEqual([64, 136])
  } finally {
    await app.close()
  }
})

test('shrinking the outside edge scales both columns and saves their widths', async() => {
  const source = '<!-- table-layout: col-widths="1:100%,2:160" -->\n\n| Name | Notes |\n| --- | --- |\n| A | B |\n'
  const { app, page, filePath } = await launchWithMarkdown(source)
  try {
    const header = page.locator('.mu-table-inner tr').first().locator('td')
    await expect(header.last()).toBeVisible()
    const before = await header.last().boundingBox()
    const first = await header.first().boundingBox()
    if (!before || !first) throw new Error('Table is outside the viewport')
    const x = before.x + before.width - 1
    const y = before.y + before.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x - 32, y, { steps: 6 })
    const during = await header.last().boundingBox()
    if (!during) throw new Error('Table disappeared while dragging')
    const scale = 1 - 32 / (first.width + before.width)
    expect(Math.abs(during.x - first.x - first.width * scale)).toBeLessThanOrEqual(1)
    expect(Math.abs(during.x + during.width - (x + 1 - 32))).toBeLessThanOrEqual(1)
    await page.mouse.up()
    const table = page.locator('.mu-table-inner')
    await expect(table).not.toHaveClass(/mu-table-fill/)
    await sendIpcToRenderer(app, 'mt::editor-edit-action', 'undo')
    await expect(table).toHaveClass(/mu-table-fill/)
    await expect.poll(async() => Math.round((await header.first().boundingBox())?.width ?? 0)).toBe(Math.round(first.width))
    await sendIpcToRenderer(app, 'mt::editor-edit-action', 'redo')
    await expect(table).not.toHaveClass(/mu-table-fill/)
    await clickMenuById(app, 'fileSaveMenuItem')
    await expect.poll(() => readFileSync(filePath, 'utf8')).toContain(`2:${Math.round(during.width)}"`)
    await toggleReadingMode(page)
    const after = await header.last().boundingBox()
    if (!after) throw new Error('Table disappeared in reading mode')
    expect(Math.abs(after.x - during.x)).toBeLessThanOrEqual(1)
    expect(Math.abs(after.width - during.width)).toBeLessThanOrEqual(1)
  } finally {
    await app.close()
  }
})

test('moving the internal divider preserves total width in editing and reading mode', async() => {
  const source = '<!-- table-layout: col-widths="1:140,2:160" -->\n\n| Name | Notes |\n| --- | --- |\n| A | B |\n'
  const { app, page, filePath } = await launchWithMarkdown(source)
  try {
    const header = page.locator('.mu-table-inner tr').first().locator('td').first()
    await expect(header).toBeVisible()
    const box = await header.boundingBox()
    if (!box) throw new Error('Header is outside the viewport')
    const y = box.y + box.height / 2
    await page.mouse.move(box.x + box.width - 1, y)
    await page.mouse.down()
    await page.mouse.move(box.x + 179, y, { steps: 6 })
    const grid = page.locator('.mu-table-inner')
    await expect(grid).toHaveCSS('width', '300px')
    await page.mouse.up()
    await clickMenuById(app, 'fileSaveMenuItem')
    await expect.poll(() => readFileSync(filePath, 'utf8')).toContain('<!-- table-layout: col-widths="1:180,2:120" -->')
    await toggleReadingMode(page)
    await expect.poll(async() => Math.round((await header.boundingBox())?.width ?? 0)).toBe(180)
    await expect(grid).toHaveCSS('width', '300px')
  } finally {
    await app.close()
  }
})
