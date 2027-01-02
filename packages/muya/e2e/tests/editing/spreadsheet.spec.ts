import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/muya';
import { getMarkdown } from '../helpers/api';
import { metaKey } from '../helpers/keyboard';

const html = '<table><colgroup><col width="80"><col width="40"></colgroup>'
    + '<tr><td>Item</td><td>Qty</td></tr><tr><td>Apple</td><td>3</td></tr>'
    + '<tr><td colspan="2">Total</td></tr></table>';
const text = 'Item\tQty\r\nApple\t3\r\nTotal\t\r\n';

async function paste(page: Page, plain: string, rich = '') {
    await page.evaluate(async ({ plain, rich }) => {
        const data: Record<string, Blob> = {};
        if (plain)
            data['text/plain'] = new Blob([plain], { type: 'text/plain' });
        if (rich) {
            data['text/html'] = new Blob([rich], { type: 'text/html' });
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 2;
            data['image/png'] = await new Promise<Blob>(resolve => canvas.toBlob(blob => resolve(blob!)));
        }
        await navigator.clipboard.write([new ClipboardItem(data)]);
    }, { plain, rich });
    await page.keyboard.press(`${metaKey()}+v`);
}

async function position(page: Page, markdown = '', offset = 0, last = false) {
    await page.evaluate(({ markdown, offset, last }) => {
        const muya = window.muya!;
        muya.setContent(markdown);
        muya.focus();
        const root = muya.editor.scrollPage!;
        const block = last ? root.lastContentInDescendant() : root.firstContentInDescendant();
        block!.setCursor(offset, offset, true);
    }, { markdown, offset, last });
}

test.beforeEach(async ({ browserName, context }) => {
    test.skip(browserName !== 'chromium', 'Requires a multi-format clipboard.');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
});

test('a spreadsheet wins over its preview and the caret stays in the last visible cell', async ({ page }) => {
    await page.evaluate(() => window.muya!.setOptions({
        clipboardFilePath: async () => '/unused/preview.png',
        embedImage: async () => 'unexpected.png',
    }));
    await position(page);
    await paste(page, text, html);
    await expect(page.locator('table.mu-table-inner tr')).toHaveCount(3);
    await expect(page.locator('td[colspan="2"]')).toHaveText('Total');
    await page.keyboard.insertText('!');
    await expect(page.locator('td[colspan="2"]')).toHaveText('Total!');
    const md = await getMarkdown(page);
    expect(md).toContain('merge="A3:B3"');
    expect(md).toMatch(/\|\s*Item\s*\|\s*Qty\s*\|/);
    expect(md).not.toContain('png');
    await page.evaluate(value => window.muya!.setContent(value), md);
    await expect(page.locator('td[colspan="2"]')).toHaveText('Total!');
    expect(await getMarkdown(page)).toBe(md);
});

test('TSV splits the paragraph cleanly and one undo restores it', async ({ page }) => {
    await position(page, 'beforeafter', 6);
    await paste(page, 'Name\tCount\r\nA||B\t2\r\n');
    await expect(page.locator('table.mu-table-inner tr')).toHaveCount(2);
    const md = await getMarkdown(page);
    expect(md).toMatch(/^before\n\n\|/);
    expect(md).toMatch(/\|\n\nafter\n$/);
    expect(md).toContain('A\\|\\|B');
    await page.evaluate(() => window.muya!.undo());
    await expect.poll(() => getMarkdown(page)).toBe('beforeafter\n');
    await page.evaluate(() => window.muya!.redo());
    await expect.poll(() => getMarkdown(page)).toBe(md);
});

test('a single cell stays inline, and code and existing cells receive plain text', async ({ page }) => {
    await position(page, 'ab', 1);
    await paste(page, 'value\r\n', '<table><tr><td>value</td></tr></table>');
    await expect.poll(() => getMarkdown(page)).toBe('avalueb\n');
    await position(page, '```txt\nx\n```', 1, true);
    await paste(page, text, html);
    await expect.poll(() => getMarkdown(page)).toContain('xItem\tQty\nApple\t3');
    await position(page, '| A | B |\n| --- | --- |\n| C | D |', 1);
    await paste(page, text, html);
    await expect.poll(() => getMarkdown(page)).toContain('AItem\tQty<br/>Apple\t3<br/>Total');
    await expect(page.locator('table.mu-table-inner td')).toHaveCount(4);
});

test('HTML-only tables embed cell images through the document hook', async ({ page }) => {
    await page.evaluate(() => window.muya!.setOptions({
        embedPastedImages: async sources => new Map(sources.map(src => [src, 'embedded.png'])),
    }));
    await position(page);
    await paste(page, '', '<table><tr><td>Photo</td><td><img src="https://example.invalid/photo.png"></td></tr></table>');
    await expect.poll(() => getMarkdown(page)).toContain('![](embedded.png)');
    await expect(page.locator('table.mu-table-inner td')).toHaveCount(2);
});

test('paste as plain text opts out of table detection', async ({ page }) => {
    await position(page);
    await page.evaluate(async (value) => {
        window.muya!.setOptions({ clipboardText: async () => value });
        await window.muya!.pasteAsPlainText();
    }, text);
    expect(await getMarkdown(page)).toContain('Item\tQty\nApple\t3');
    await expect(page.locator('table.mu-table-inner')).toHaveCount(0);
});

for (const reversed of [false, true]) {
    test('embeds images over a cross-block selection with reversed=' + reversed, async ({ page }) => {
        await position(page, 'left123\n\n456right');
        await page.evaluate((reversed) => {
            const muya = window.muya!;
            muya.setOptions({ embedPastedImages: async sources => new Map(sources.map(src => [src, 'local.png'])) });
            const root = muya.editor.scrollPage!;
            const start = { path: root.firstContentInDescendant()!.path, offset: 4 };
            const end = { path: root.lastContentInDescendant()!.path, offset: 3 };
            muya.setSelection({
                kind: 'text' as import('@muyajs/core').SelectionType.TEXT,
                anchor: reversed ? end : start,
                focus: reversed ? start : end,
            });
        }, reversed);
        await paste(page, 'A\tB', '<table><tr><td>A</td><td><img src="https://example.invalid/pic.png"></td></tr></table>');
        await expect.poll(() => getMarkdown(page)).toContain('![](local.png)');
        expect(await getMarkdown(page)).toMatch(/^left\n\n\|[^]*\|\n\nright\n$/);
    });
}

test('a rowspan ending at the bottom right does not hide images below its anchor', async ({ page }) => {
    await position(page);
    await page.evaluate(() => window.muya!.setOptions({
        embedPastedImages: async sources => new Map(sources.map(src => [src, 'below.png'])),
    }));
    await paste(page, '', '<table><tr><td>Header</td><td rowspan="2">Side</td></tr>'
        + '<tr><td><img src="https://example.invalid/pic.png"></td></tr></table>');
    await expect.poll(() => getMarkdown(page)).toContain('![](below.png)');
    await expect(page.locator('td[rowspan="2"]')).toHaveText('Side');
});

test('overlapping spans fall back to text without putting newlines in a heading', async ({ page }) => {
    await position(page, '# Title', 7);
    await paste(page, 'A\tB\nC\t\n', '<table><tr><td>A</td><td rowspan="2">B</td></tr>'
        + '<tr><td colspan="2">C</td></tr></table>');
    await expect.poll(async () => page.evaluate(() => window.muya!.getState().map(block => 'text' in block ? block.text : block.name)))
        .toEqual(['# TitleA\tB', 'C\t']);
});
