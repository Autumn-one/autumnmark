import { expect, test } from '../fixtures/muya';
import { getMarkdown } from '../helpers/api';
import { focusEditor, loadMarkdown, slowType } from '../helpers/keyboard';

const table = [
    '| Month | Income | Net |',
    '| --- | --- | --- |',
    '| Jan | 120 | -15 |',
    '| Feb | 160 |  |',
    '| Mar | 180 | 32 |',
    '| Apr | 90 | 28 |',
].join('\n');
const source = `<!-- chart type="bar" title="Monthly" -->\n\n${table}\n\n<!-- /chart -->\n`;

test('switches between five chart types and three views without mutating the table', async ({ page }) => {
    await loadMarkdown(page, source);
    const original = await getMarkdown(page);
    const plot = page.locator('.mu-chart-plot');
    const grid = page.locator('.mu-table');
    await expect(plot.locator('rect.mu-chart-point')).toHaveCount(7);
    await expect(page.locator('.mu-chart-legend > span')).toHaveText(['Income', 'Net']);
    for (const [type, shape] of [['line', 'circle'], ['area', '.mu-chart-area'], ['pie', 'path.mu-chart-point'], ['radar', 'circle'], ['bar', 'rect']]) {
        const button = page.locator(`button.mu-chart-type-${type}`);
        await button.click();
        await expect(button).toHaveAttribute('aria-pressed', 'true');
        await expect(plot.locator(shape).first()).toBeVisible();
    }
    await page.locator('button.mu-chart-view-chart').click();
    await expect(grid).toBeHidden();
    await page.emulateMedia({ media: 'print' });
    await expect(grid).toBeVisible();
    await page.emulateMedia({ media: 'screen' });
    await expect(grid).toBeHidden();
    await page.locator('button.mu-chart-view-table').click();
    await expect(plot).toBeHidden();
    await expect(grid).toBeVisible();
    await page.locator('button.mu-chart-view-both').click();
    await expect(plot).toBeVisible();
    expect(await getMarkdown(page)).toBe(original);
});

test('updates chart data from an edited table cell, undo and redo', async ({ page }) => {
    await loadMarkdown(page, source);
    const points = page.locator('.mu-chart-point');
    await expect(points).toHaveCount(7);
    await page.locator('.mu-table-cell-content').nth(8).click();
    await page.keyboard.insertText('95');
    await expect(points).toHaveCount(8);
    const added = page.locator('[aria-label="Net · Feb · 95"]');
    await expect(added).toBeVisible();
    await page.evaluate(() => window.muya!.undo());
    await expect(points).toHaveCount(7);
    await page.evaluate(() => window.muya!.redo());
    await expect(added).toBeVisible();
    await page.locator('.mu-rich-source').click();
    await expect(page.locator('.mu-chart')).toBeHidden();
    await expect(page.locator('.mu-block-source-open')).toHaveCount(2);
    await expect(page.locator('.mu-table')).toBeVisible();
});

test('keeps chart values available by pointer and keyboard in a narrow read-only column', async ({ page }) => {
    await loadMarkdown(page, source.replace('Income', 'Total income including carry-forward from previous quarters'));
    const chart = page.locator('.mu-chart');
    const svg = chart.locator('.mu-chart-svg');
    await expect(svg).toHaveAttribute('viewBox', /^0 0 640 /);
    await page.setViewportSize({ width: 455, height: 810 });
    await page.evaluate(() => window.muya!.setReadOnly(true));
    await expect(page.locator('.mu-rich-source')).toBeHidden();
    await expect(svg).toHaveAttribute('viewBox', /^0 0 360 /);
    const point = chart.locator('[aria-label="Net · Jan · -15"]');
    const tip = chart.locator('.mu-chart-tooltip');
    await point.hover();
    await expect(tip).toHaveText('Net · Jan · -15');
    await page.mouse.move(0, 0);
    await expect(tip).toBeHidden();
    await chart.locator('.mu-chart-point').first().focus();
    await expect(tip).toBeVisible();
    expect(await chart.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(tip).toBeHidden();
});

test('inserts a chart from the slash menu and exports both representations without JavaScript', async ({ page }) => {
    await loadMarkdown(page, '');
    await focusEditor(page);
    await slowType(page, '/chart');
    await page.locator('[data-label="chart"]').click();
    await expect(page.locator('.mu-chart-svg')).toBeVisible();
    const chartOnly = source.replace('type="bar"', 'type="area" view="chart"');
    const html = await page.evaluate(md => new window.MarkdownToHtml!(md).generate(), chartOnly);
    await page.setContent(html);
    await expect(page.locator('.mu-chart-area').first()).toBeVisible();
    await expect(page.locator('.mu-chart-table table')).toBeVisible();
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.mu-chart-svg')).toBeVisible();
    await expect(page.locator('table')).toContainText('-15');
});
