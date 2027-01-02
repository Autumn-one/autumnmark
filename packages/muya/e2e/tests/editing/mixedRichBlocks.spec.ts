import { expect, test } from '../fixtures/muya';
import { getMarkdown } from '../helpers/api';
import { loadMarkdown, selectAll } from '../helpers/keyboard';

const icon = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkAAIAAAoAAv/lxKUAAAAASUVORK5CYII=';
const images = `![Day](${icon})\n![Night](${icon})`;
const markdown = [
    '# Field guide',
    '<!-- timeline -->', '### Morning', 'Walk.', '### Evening', 'Return.', '<!-- /timeline -->',
    '<!-- steps -->', '### Pack', 'Camera.', '### Record', 'Take notes.', '<!-- /steps -->',
    '<!-- progress -->', '- [x] Depart\n- [ ] Arrive', '<!-- /progress -->',
    '<!-- gallery -->', images, '<!-- /gallery -->',
    '<!-- compare -->', images, '<!-- /compare -->',
    '<!-- columns ratio="2:1" -->', 'Route.', '<!-- column -->', 'Notes.', '<!-- /columns -->',
    '<!-- chart -->', '| Site | Height |\n| --- | --- |\n| A | 720 |\n| B | 1380 |', '<!-- /chart -->',
    '<!-- kanban -->', '### Ideas', '- [ ] Map', '### Done', '- [x] Photos', '<!-- /kanban -->',
    'Hint ||Summit||.',
    '<!-- quiz -->', '### Highest point?', '- [ ] A\n- [x] B', '<!-- /quiz -->',
].join('\n\n') + '\n';

test('selects and cuts all nine rich blocks with their markers while keeping previews rendered', async ({ page }) => {
    await loadMarkdown(page, markdown);
    const original = await getMarkdown(page);
    await page.locator('.mu-paragraph-content').first().click();
    // Progressive selection selects the paragraph before selecting the document.
    await selectAll(page);
    await expect(page.locator('.mu-rich-selected')).toHaveCount(0);
    await selectAll(page);
    await expect(page.locator('.mu-rich-source[aria-pressed="false"]')).toHaveCount(9);
    await expect(page.locator('.mu-rich-marker')).toHaveCount(19);
    await expect(page.locator('.mu-rich-marker:visible')).toHaveCount(0);
    await expect(page.locator('.mu-columns')).toBeVisible();
    await expect(page.locator('.mu-kanban')).toBeVisible();
    await expect(page.locator('.mu-spoiler')).toBeVisible();
    for (const kind of ['gallery', 'compare', 'chart', 'quiz'])
        await expect(page.locator(`.mu-${kind}.mu-rich-selected`)).toBeVisible();

    const cut = await page.evaluate(() => {
        const event = new ClipboardEvent('cut', { bubbles: true, cancelable: true, clipboardData: new DataTransfer() });
        window.muya!.domNode.dispatchEvent(event);
        return event.clipboardData!.getData('text/plain');
    });
    expect(cut.trim()).toBe(original.trim());
    await expect.poll(async () => (await getMarkdown(page)).trim()).toBe('');
    await page.evaluate(() => window.muya!.undo());
    await expect.poll(() => getMarkdown(page)).toBe(original);
    await expect(page.locator('.mu-block-source-open')).toHaveCount(0);
    await page.locator('.mu-paragraph-content').first().click();
    await expect(page.locator('.mu-rich-selected')).toHaveCount(0);
});

test('a preview-only document can be selected, replaced and revisited without revealing the source', async ({ page }) => {
    const quiz = '<!-- quiz -->\n\n### Pick one\n\n- [ ] A\n- [x] B\n\n<!-- /quiz -->\n';
    await loadMarkdown(page, quiz);
    await page.evaluate(() => window.muya!.setCursorByOffset({ anchor: 'start', focus: 'start' }));
    await expect(page.locator('.mu-rich-source')).toBeFocused();
    await selectAll(page);
    await expect(page.locator('.mu-quiz')).toHaveCSS('outline-style', 'solid');
    await expect(page.locator('.mu-block-source-open')).toHaveCount(0);
    expect(await page.evaluate(() => window.muya!.getSelectedMarkdown())).toBe(quiz);
    await page.keyboard.press('Backspace');
    await expect.poll(async () => (await getMarkdown(page)).trim()).toBe('');
    await page.evaluate(() => window.muya!.undo());
    await expect(page.locator('.mu-quiz')).toBeVisible();
    await expect(page.locator('.mu-block-source-open')).toHaveCount(0);
    await page.keyboard.press('x');
    await expect.poll(() => getMarkdown(page)).toBe('x\n');
});

test('keeps all ten extensions independent in one document and preserves all content on export', async ({ page }) => {
    await loadMarkdown(page, markdown);
    const original = await getMarkdown(page);
    const components = ['.mu-timeline-heading:not(.mu-step-heading)', '.mu-step-toggle', '.mu-progress-summary',
        '.mu-gallery', '.mu-compare', '.mu-columns', '.mu-chart', '.mu-kanban', '.mu-spoiler', '.mu-quiz'];
    for (const selector of components)
        await expect(page.locator(selector).first()).toBeVisible();
    await page.locator('.mu-rich-layout').click();
    await page.locator('.mu-step-toggle').first().click();
    await page.locator('.mu-gallery-layout-filmstrip').click();
    await page.locator('.mu-compare-handle').press('Home');
    await page.locator('button.mu-chart-type-line').click();
    await page.locator('.mu-spoiler').click();
    await page.locator('.mu-quiz [role="radio"]').last().click();
    await page.locator('.mu-quiz-submit').click();
    await expect(page.locator('.mu-quiz-score')).toHaveText('Score 1 / 1');
    await expect(page.locator('.mu-progress-count')).toHaveText('1 / 2');
    await expect(page.locator('.mu-steps-count')).toHaveText('1 / 2');
    await expect(page.locator('.mu-kanban-count')).toHaveText(['1', '1']);
    expect(await getMarkdown(page)).toBe(original);
    await page.evaluate(() => window.muya!.setReadOnly(true));
    await expect(page.locator('.mu-rich-source:visible,.mu-column-separator:visible,.mu-kanban-move:visible')).toHaveCount(0);
    const html = await page.evaluate(md => new window.MarkdownToHtml!(md).generate(), original);
    await page.setContent(html);
    await page.emulateMedia({ media: 'print' });
    for (const selector of components)
        await expect(page.locator(selector).first()).toBeVisible();
    await expect(page.locator('.mu-gallery-item')).toHaveCount(2);
    await expect(page.locator('.mu-compare-item')).toHaveCount(2);
    await expect(page.locator('.mu-quiz-option')).toHaveCount(2);
    await expect(page.locator('.mu-spoiler-body')).toHaveText('Summit');
});
