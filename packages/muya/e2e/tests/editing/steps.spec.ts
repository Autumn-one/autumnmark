import { expect, test } from '../fixtures/muya';
import { getMarkdown, getTOC } from '../helpers/api';
import { focusEditor, loadMarkdown, slowType } from '../helpers/keyboard';

const markdown = [
    '<!-- steps -->',
    '### Prepare',
    'Open the project.',
    '### Check the build',
    '- [x] Compile\n- [ ] Run tests',
    '### Ship',
    'Publish the release.',
    '<!-- /steps -->',
].join('\n\n') + '\n';

test('keeps step checks local but follows real GFM edits and undo', async ({ page }) => {
    await loadMarkdown(page, markdown);
    const count = page.locator('.mu-steps-count');
    const toggles = page.locator('.mu-step-toggle');
    await expect(count).toHaveText('0 / 3');
    expect((await getTOC(page)).map(item => item.content)).toEqual(['Prepare', 'Check the build', 'Ship']);
    await toggles.first().click();
    await expect(count).toHaveText('1 / 3');
    await expect(toggles.first()).toHaveAttribute('aria-pressed', 'true');
    expect(await getMarkdown(page)).toBe(markdown);
    await page.locator('.mu-task-list-checkbox').last().click();
    await expect(count).toHaveText('2 / 3');
    await expect(toggles.nth(1)).toHaveAttribute('aria-pressed', 'true');
    const checked = markdown.replace('[ ] Run tests', '[x] Run tests');
    await toggles.nth(1).click();
    await expect(count).toHaveText('1 / 3');
    expect(await getMarkdown(page)).toBe(checked);
    await page.evaluate(() => window.muya!.undo());
    await expect.poll(() => getMarkdown(page)).toBe(markdown);
});

test('keeps the step marker clear of the heading controls and usable in reading mode', async ({ page }) => {
    await loadMarkdown(page, markdown);
    const first = page.locator('.mu-step-heading').first();
    const toggle = first.locator('.mu-step-toggle');
    const source = page.locator('.mu-rich-source');
    await first.hover();
    const geometry = await first.evaluate((heading) => {
        const marker = heading.querySelector('.mu-step-toggle')!.getBoundingClientRect();
        const controls = [...heading.querySelectorAll('.mu-fold-toggle, .mu-copy-header-link')];
        return {
            overlaps: controls.some(el => el.getBoundingClientRect().right > marker.left),
            coversText: heading.querySelector('.mu-content')!.getBoundingClientRect().left < marker.right,
        };
    });
    expect(geometry).toEqual({ overlaps: false, coversText: false });
    await source.click();
    await expect(page.locator('.mu-step-toggle')).toHaveCount(0);
    await expect(page.locator('.mu-block-source-open')).toHaveCount(2);
    await source.click();
    await page.setViewportSize({ width: 420, height: 800 });
    await page.evaluate(() => window.muya!.setReadOnly(true));
    await expect(source).toBeHidden();
    await toggle.press('Space');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await toggle.press('Enter');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    expect(await getMarkdown(page)).toBe(markdown);
});

test('inserts a steps template and exports the numbered instructions for printing', async ({ page }) => {
    await loadMarkdown(page, '');
    await focusEditor(page);
    await slowType(page, '/steps');
    await page.locator('[data-label="steps"]').click();
    const toggles = page.locator('.mu-step-toggle');
    await expect(toggles).toHaveCount(2);
    await page.keyboard.insertText('Install');
    await expect.poll(() => getMarkdown(page)).toContain('### Install\n');
    const html = await page.evaluate(md => new window.MarkdownToHtml!(md).generate(), markdown);
    await page.setContent(html);
    await page.emulateMedia({ media: 'print' });
    await expect(toggles).toHaveCount(3);
    await expect(toggles.last()).toBeVisible();
    await expect(toggles.last()).toHaveAttribute('data-step', '3');
    expect(await toggles.last().evaluate(el => getComputedStyle(el, '::before').content)).toBe('"3"');
    await expect(page.locator('.mu-steps h3')).toHaveText(['Prepare', 'Check the build', 'Ship']);
});
