import { expect, test } from '../fixtures/muya';
import { getMarkdown } from '../helpers/api';
import { focusEditor, lineStartKey, loadMarkdown, slowType } from '../helpers/keyboard';

const source = 'First ||**hidden**|| then ||another||.\n';

test('inserts a spoiler inline and selects only its contents for replacement', async ({ page }) => {
    await loadMarkdown(page, '');
    await focusEditor(page);
    await slowType(page, 'Answer /spoiler');
    await page.locator('[data-label="inline-spoiler"]').click();
    await page.keyboard.insertText('Blue');
    await expect.poll(() => getMarkdown(page)).toBe('Answer ||Blue||\n');
});

test('masks nested text in reading mode while keeping focus and keyboard reveal accessible', async ({ page }) => {
    await loadMarkdown(page, source);
    await page.evaluate(() => window.muya!.setReadOnly(true));
    const spoilers = page.locator('.mu-spoiler');
    const first = spoilers.first();
    const content = first.locator('.mu-spoiler-body');
    await expect(spoilers).toHaveCount(2);
    await expect(first).toHaveAttribute('role', 'button');
    await expect(first).toHaveAttribute('aria-expanded', 'false');
    await expect(content).toHaveCSS('opacity', '0');
    await expect(content.locator('strong')).toHaveText('hidden');
    await content.evaluate((node) => {
        const selection = window.getSelection()!;
        selection.selectAllChildren(node);
    });
    await expect(content).toHaveCSS('opacity', '0');
    await page.evaluate(() => window.getSelection()?.removeAllRanges());
    await first.click();
    await expect(first).toHaveAttribute('aria-expanded', 'true');
    await expect(content).toHaveCSS('opacity', '1');
    await expect(spoilers.last()).toHaveAttribute('aria-expanded', 'false');
    await first.press('Space');
    await expect(first).toHaveAttribute('aria-expanded', 'false');
    await first.press('Enter');
    await expect(first).toHaveAttribute('aria-expanded', 'true');
    expect(await getMarkdown(page)).toBe(source);
});

test('shows the delimiters when the caret enters a spoiler and saves edits through undo', async ({ page }) => {
    const markdown = 'Prefix ||secret|| suffix\n';
    await loadMarkdown(page, markdown);
    const text = page.locator('.mu-paragraph-content').first();
    await text.click();
    await page.keyboard.press(lineStartKey());
    for (let step = 0; step < 10; step++)
        await page.keyboard.press('ArrowRight');
    const editing = page.locator('.mu-spoiler-editing');
    await expect(editing).toBeVisible();
    await expect(editing).not.toHaveAttribute('role', 'button');
    await page.keyboard.insertText('X');
    await expect.poll(() => getMarkdown(page)).toMatch(/^Prefix \|\|[a-z]+X[a-z]*\|\| suffix\n$/);
    await page.evaluate(() => window.muya!.undo());
    await expect.poll(() => getMarkdown(page)).toBe(markdown);
});

test('enters editing on double click without changing the original Markdown', async ({ page }) => {
    await loadMarkdown(page, source);
    await page.locator('.mu-spoiler').last().dblclick();
    const content = page.locator('.mu-spoiler-editing');
    await expect(content).toHaveText('||another||');
    await expect(content.locator('.mu-spoiler-body')).toHaveCSS('opacity', '1');
    expect(await getMarkdown(page)).toBe(source);
});

test('only reveals the active search match and restores the mask when search is cleared', async ({ page }) => {
    await loadMarkdown(page, 'One ||answer||.\n\nTwo ||answer||.\n');
    await page.evaluate(() => window.muya!.setReadOnly(true));
    const concealed = page.locator('.mu-spoiler[aria-expanded="false"]');
    await expect(concealed).toHaveCount(2);
    await page.locator('#search').fill('answer');
    await expect(concealed).toHaveCount(1);
    await expect(concealed.locator('.mu-spoiler-body')).toHaveCSS('opacity', '0');
    const initial = await concealed.evaluate(el => el.parentElement!.textContent);
    await page.locator('#next').click();
    await expect.poll(() => concealed.evaluate(el => el.parentElement!.textContent)).not.toBe(initial);
    await page.locator('#search').fill('');
    await expect(concealed).toHaveCount(2);
});

test('leaves logic, code, math and empty cells alone and supports escaped table pipes', async ({ page }) => {
    const markdown = [
        'a || b || c. `||code||` $||v||$ \\|\\|literal\\|\\|',
        '| A | B | C |\n| --- | --- | --- |\n| one || end |\n| \\|\\|hidden\\|\\| | x | y |',
    ].join('\n\n');
    await loadMarkdown(page, markdown);
    await expect(page.locator('.mu-spoiler')).toHaveCount(1);
    const cells = page.locator('.mu-table-cell-content');
    await expect(cells).toHaveCount(9);
    await expect(cells.nth(4)).toHaveText('');
    await expect(cells.nth(6).locator('.mu-spoiler-body')).toHaveText('hidden');
});

test('keeps wrapping stable when revealing and prints the text without interactive controls', async ({ page }) => {
    const markdown = `Answer ||${'This is a long phrase. '.repeat(5).trim()}||.\n`;
    await page.setViewportSize({ width: 450, height: 790 });
    await loadMarkdown(page, markdown);
    await page.evaluate(() => window.muya!.setReadOnly(true));
    const spoiler = page.locator('.mu-spoiler');
    const lines = () => spoiler.evaluate(el => el.getClientRects().length);
    const rows = await lines();
    expect(rows).toBeGreaterThan(1);
    await spoiler.press('Space');
    expect(await lines()).toBe(rows);
    await spoiler.press('Space');
    await page.emulateMedia({ media: 'print' });
    await expect(spoiler.locator('.mu-spoiler-body')).toHaveCSS('opacity', '1');
    const html = await page.evaluate(md => new window.MarkdownToHtml!(md).generate(), markdown);
    await page.setContent(html);
    await page.emulateMedia({ media: 'screen' });
    await expect(spoiler).not.toHaveAttribute('aria-expanded', 'false');
    await expect(spoiler.locator('.mu-spoiler-body')).toHaveCSS('opacity', '1');
});
