import { expect, test } from '../fixtures/muya';
import { getMarkdown, getTOC } from '../helpers/api';
import { focusEditor, lineEndKey, loadMarkdown, slowType } from '../helpers/keyboard';

const markdown = [
    '<!-- columns ratio="2:1" -->',
    '### Left',
    'First column.',
    '<!-- column -->',
    '### Right',
    'Second column.',
    '<!-- /columns -->',
].join('\n\n') + '\n';

test('edits and splits a paragraph inside a column while keeping the outline and Markdown order', async ({ page }) => {
    await loadMarkdown(page, markdown);
    const columns = page.locator('.mu-column');
    await expect(columns).toHaveCount(2);
    expect((await getTOC(page)).map(item => item.content)).toEqual(['Left', 'Right']);
    await columns.last().locator('.mu-paragraph-content').click();
    await page.keyboard.press(lineEndKey());
    await page.keyboard.press('Enter');
    await page.keyboard.insertText('Third paragraph.');
    await expect(columns.last().locator('.mu-paragraph')).toHaveCount(2);
    await expect.poll(() => getMarkdown(page)).toBe(markdown.replace('Second column.', 'Second column.\n\nThird paragraph.'));
    const source = page.locator('.mu-rich-source');
    await source.click();
    await expect(columns).toHaveCount(0);
    await expect(page.locator('.mu-block-source-open')).toHaveCount(3);
    await source.click();
    await expect(columns.last()).toContainText('Third paragraph.');
});

test('shows the divider source before editing a selection across two columns', async ({ page }) => {
    await loadMarkdown(page, markdown);
    await page.evaluate(() => {
        const { selection, scrollPage } = window.muya!.editor;
        const left = scrollPage!.find(2)!;
        const right = scrollPage!.find(5)!;
        if (!left.isParent() || !right.isParent())
            throw new Error('Missing column paragraphs');
        selection.setSelection({
            kind: 'text' as import('@muyajs/core').SelectionType.TEXT,
            anchor: { path: left.firstContentInDescendant()!.path, offset: 2 },
            focus: { path: right.firstContentInDescendant()!.path, offset: 4 },
        });
    });
    await expect(page.locator('.mu-columns')).toHaveCount(0);
    await expect(page.locator('.mu-block-source-open').nth(1).locator('.mu-html-container')).toBeVisible();
    expect(await getMarkdown(page)).toBe(markdown);
});

test('previews column widths on drag and commits one undoable ratio on release', async ({ page }) => {
    await loadMarkdown(page, markdown);
    const divider = page.locator('.mu-column-separator');
    const ratio = page.locator('.mu-column-ratio');
    const first = page.locator('.mu-column').first();
    const width = () => first.evaluate(el => el.getBoundingClientRect().width);
    const start = await width();
    const box = (await divider.boundingBox())!;
    await divider.hover();
    await expect(ratio).toBeVisible();
    await page.mouse.down();
    await page.mouse.move(box.x - 60, box.y + 25, { steps: 4 });
    await expect.poll(width).toBeLessThan(start - 30);
    expect(await getMarkdown(page)).toBe(markdown);
    await page.mouse.up();
    await expect.poll(() => getMarkdown(page)).not.toBe(markdown);
    await page.evaluate(() => window.muya!.undo());
    await expect.poll(() => getMarkdown(page)).toBe(markdown);
    expect(await width()).toBeCloseTo(start);
    await divider.press('Shift+ArrowLeft');
    await expect.poll(width).toBeLessThan(start - 30);
    await page.evaluate(() => window.muya!.undo());
    await expect.poll(() => getMarkdown(page)).toBe(markdown);
});

test('separates heading controls from resize targets and stacks narrow columns in read-only mode', async ({ page }) => {
    await loadMarkdown(page, '');
    await focusEditor(page);
    await slowType(page, '/columns');
    await page.locator('[data-label="columns"]').click();
    const columns = page.locator('.mu-column');
    const divider = page.locator('.mu-column-separator');
    await expect(columns).toHaveCount(2);
    await columns.last().locator('h3').hover();
    const edge = (await divider.boundingBox())!;
    const controls = await columns.last().locator('.mu-copy-header-link,.mu-fold-toggle')
        .evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().left));
    for (const left of controls)
        expect(left).toBeGreaterThan(edge.x + edge.width);
    await page.setViewportSize({ width: 480, height: 760 });
    await expect(divider).toBeHidden();
    await page.evaluate(() => window.muya!.setReadOnly(true));
    await expect(page.locator('.mu-rich-source')).toBeHidden();
    await expect(page.locator('.mu-rich-bar[data-kind="columns"]')).toBeHidden();
    const first = (await columns.first().boundingBox())!;
    const second = (await columns.last().boundingBox())!;
    expect(first.x).toBe(second.x);
    expect(second.y).toBeGreaterThanOrEqual(first.y + first.height);
    await page.setViewportSize({ width: 1024, height: 760 });
    await expect(divider).toBeHidden();
    expect((await columns.last().boundingBox())!.x).toBeGreaterThan(first.x);
});

test('keeps mixed content inside three tracks and preserves exported proportions on paper', async ({ page }) => {
    const source = [
        '<!-- columns ratio="2:1:1" -->',
        '~~~js\nconst veryLongString = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"\n~~~',
        '<!-- column -->',
        '| Label | Value |\n| --- | --- |\n| Item | 1 |',
        '<!-- column -->',
        '> The third column.',
        '<!-- /columns -->',
    ].join('\n\n') + '\n';
    await loadMarkdown(page, source);
    const columns = page.locator('.mu-column');
    const inspect = () => columns.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().width));
    await expect(columns).toHaveCount(3);
    await expect(columns.nth(1).locator('.mu-table')).toBeVisible();
    const widths = await inspect();
    expect(widths[0] / widths[1]).toBeCloseTo(2);
    const html = await page.evaluate(md => new window.MarkdownToHtml!(md).generate(), source);
    await page.setContent(html);
    await page.emulateMedia({ media: 'print' });
    const printed = await inspect();
    expect(printed[0] / printed[2]).toBeCloseTo(2);
    await expect(columns.last()).toContainText('The third column.');
});
