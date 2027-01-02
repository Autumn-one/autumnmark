import { expect, test } from '../fixtures/muya';
import { getMarkdown } from '../helpers/api';
import { focusEditor, lineEndKey, loadMarkdown, slowType } from '../helpers/keyboard';

function progress(body: string) {
    return ['<!-- progress -->', body, '<!-- /progress -->'].join('\n\n') + '\n';
}

const tasks = progress('- [x] Open\n- [ ] Edit\n- [ ] Publish');

test('recounts nested tasks after a child check, undo and redo, excluding unrelated tasks', async ({ page }) => {
    const markdown = progress('- [ ] Write\n  - [x] Outline\n  - [ ] Draft\n- [x] Check') + '\n- [ ] Outside\n';
    await page.evaluate(() => window.muya!.setOptions({ autoCheck: true }));
    await loadMarkdown(page, markdown);
    const meter = page.locator('.mu-progress-summary > progress');
    const percent = page.locator('.mu-progress-percent');
    await expect(meter).toHaveAttribute('max', '4');
    await expect(meter).toHaveAttribute('value', '2');
    await expect(percent).toHaveText('50%');
    await page.locator('.mu-task-list-checkbox').nth(2).click();
    await expect(percent).toHaveText('100%');
    await expect(meter).toHaveAttribute('aria-valuetext', '4 / 4');
    expect(await getMarkdown(page)).not.toContain('100%');
    await page.evaluate(() => window.muya!.undo());
    await expect(percent).toHaveText('50%');
    await page.evaluate(() => window.muya!.redo());
    await expect(page.locator('.mu-progress-complete')).toBeVisible();
    await expect(percent).toHaveText('100%');
});

test('adds and removes real tasks and leaves empty lists at zero', async ({ page }) => {
    const count = page.locator('.mu-progress-count');
    await loadMarkdown(page, progress('No tasks yet.'));
    await expect(count).toHaveText('0 / 0');
    await expect(page.locator('.mu-progress-percent')).toHaveText('0%');
    await expect(page.locator('.mu-progress-complete')).toHaveCount(0);
    await loadMarkdown(page, tasks);
    await page.getByText('Publish', { exact: true }).click();
    await page.keyboard.press(lineEndKey());
    await page.keyboard.press('Enter');
    await expect(count).toHaveText('1 / 4');
    await page.keyboard.press('Backspace');
    await expect(count).toHaveText('1 / 3');
    await expect(page.locator('.mu-progress-percent')).toHaveText('33%');
});

test('inserts a gallery below the last task outside the progress markers', async ({ page }) => {
    await loadMarkdown(page, tasks);
    await page.getByText('Publish', { exact: true }).click();
    await page.keyboard.press(lineEndKey());
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await slowType(page, '/gallery');
    const before = await getMarkdown(page);
    expect(before).toContain('/gallery\n\n<!-- /progress -->');
    await page.locator('[data-label="gallery"]').click();

    const count = page.locator('.mu-progress-count');
    const gallery = page.locator('.mu-gallery');
    await expect(count).toHaveText('1 / 3');
    await expect(gallery).toBeVisible();
    const markdown = await getMarkdown(page);
    expect(markdown).toContain('<!-- /progress -->\n\n<!-- gallery columns="3" -->');
    await slowType(page, 'After');
    expect(await getMarkdown(page)).toContain('<!-- /gallery -->\n\nAfter');
    await page.evaluate(() => window.muya!.undo());
    await page.evaluate(() => window.muya!.undo());
    expect(await getMarkdown(page)).toBe(before);
    await page.evaluate(() => window.muya!.redo());
    expect(await getMarkdown(page)).toBe(markdown);
    await loadMarkdown(page, markdown);
    await expect(count).toHaveText('1 / 3');
    await expect(gallery.locator('.mu-gallery-item')).toHaveCount(3);
});

test('supports slash insertion, source editing and a narrow read-only column', async ({ page }) => {
    await loadMarkdown(page, '');
    await focusEditor(page);
    await slowType(page, '/progress');
    await page.locator('[data-label="progress"]').click();
    const summary = page.locator('.mu-progress-summary');
    const source = page.locator('.mu-rich-source');
    await expect(page.locator('.mu-progress-count')).toHaveText('1 / 3');
    const markdown = await getMarkdown(page);
    await source.click();
    await expect(summary).toBeHidden();
    await expect(page.locator('.mu-block-source-open')).toHaveCount(2);
    await source.click();
    await page.setViewportSize({ width: 380, height: 620 });
    await page.emulateMedia({ reducedMotion: 'reduce', forcedColors: 'active' });
    await expect(summary.locator('progress')).toBeVisible();
    expect(await summary.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await page.evaluate(() => window.muya!.setReadOnly(true));
    await expect(source).toBeHidden();
    await expect(summary).toBeVisible();
    expect(await getMarkdown(page)).toBe(markdown);
});

test('retains the numeric meter in print and standalone export', async ({ page }) => {
    await loadMarkdown(page, tasks);
    await page.emulateMedia({ media: 'print' });
    const meter = page.locator('.mu-progress-summary progress');
    await expect(meter).toBeVisible();
    await expect(page.locator('.mu-rich-source')).toBeHidden();
    const html = await page.evaluate(md => new window.MarkdownToHtml!(md).generate(), tasks);
    await page.setContent(html);
    await expect(meter).toBeVisible();
    await expect(meter).toHaveAttribute('value', '1');
    await expect(meter).toHaveAttribute('max', '3');
    await expect(page.locator('.mu-progress-percent')).toHaveText('33%');
});
