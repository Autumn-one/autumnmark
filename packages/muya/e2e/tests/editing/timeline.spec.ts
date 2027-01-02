import { expect, test } from '../fixtures/muya';
import { getMarkdown, getTOC } from '../helpers/api';
import { focusEditor, lineEndKey, loadMarkdown, selectAll, slowType } from '../helpers/keyboard';

const markdown = [
    '<!-- timeline -->',
    '### Spring',
    'Plant **seeds**.',
    '### Summer',
    'Water the garden.',
    '### Autumn',
    'Pick apples.',
    '<!-- /timeline -->',
].join('\n\n') + '\n';

test('selects an entire timeline without opening the source, including after undo', async ({ page }) => {
    await page.evaluate(() => window.muya!.setOptions({ selectAllBehavior: 'document' }));
    await loadMarkdown(page, markdown);
    await page.locator('.mu-rich-layout').click();
    await page.locator('.mu-paragraph-content').first().click();
    await selectAll(page);
    const checkSelection = async () => {
        await expect(page.locator('.mu-rich-source')).toHaveAttribute('aria-pressed', 'false');
        await expect(page.locator('.mu-timeline-heading')).toHaveCount(3);
        await expect(page.locator('.mu-rich-marker:visible')).toHaveCount(0);
        expect(await page.evaluate(() => window.muya!.getSelectedMarkdown())).toBe(markdown);
    };
    await checkSelection();
    await expect(page.locator('.mu-rich-layout')).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => window.muya!.getHistory().stack.undo.length)).toBe(0);

    await page.keyboard.press('Backspace');
    await expect.poll(async () => (await getMarkdown(page)).trim()).toBe('');
    await page.evaluate(() => window.muya!.undo());
    await checkSelection();
    await page.keyboard.insertText('Replacement');
    await expect.poll(() => getMarkdown(page)).toBe('Replacement\n');
});

test('extending a selection across a timeline boundary keeps the layout intact', async ({ page }) => {
    const doc = `Intro\n\n${markdown}\nOutro\n`;
    await loadMarkdown(page, doc);
    const paragraphs = page.locator('.mu-paragraph-content');
    await paragraphs.first().click();
    await page.keyboard.press(lineEndKey());
    await page.keyboard.press('Shift+ArrowDown');
    await expect(page.locator('.mu-rich-source')).toHaveAttribute('aria-pressed', 'false');
    await paragraphs.last().click();
    await paragraphs.nth(1).click({ modifiers: ['Shift'] });
    expect(await page.evaluate(() => window.muya!.getSelectedMarkdown())).toContain('<!-- /timeline -->');
    await expect(page.locator('.mu-rich-source')).toHaveAttribute('aria-pressed', 'false');
    await paragraphs.first().click();
    await expect(page.locator('.mu-timeline-heading')).toHaveCount(3);
    expect(await getMarkdown(page)).toBe(doc);
});

test('keeps headings editable and in the outline when switching layouts and editing source', async ({ page }) => {
    await loadMarkdown(page, markdown);
    const markers = page.locator('.mu-rich-marker');
    const layout = page.locator('.mu-rich-layout');
    const source = page.locator('.mu-rich-source');
    const headings = page.locator('.mu-timeline-heading');
    await expect(headings).toHaveCount(3);
    await expect(markers).toHaveCount(2);
    await expect(markers.first()).toBeHidden();
    await layout.click();
    await expect(layout).toHaveAttribute('aria-pressed', 'true');
    expect((await getTOC(page)).map(item => item.content)).toEqual(['Spring', 'Summer', 'Autumn']);
    await source.click();
    await expect(layout).toBeHidden();
    await expect(markers.first().locator('.mu-html-container')).toBeVisible();
    await expect(markers.last().locator('.mu-html-container')).toBeVisible();
    await source.click();
    await expect(headings.nth(1)).toHaveClass(/mu-timeline-right/);
    expect(await getMarkdown(page)).toBe(markdown);

    await headings.nth(1).locator('.mu-content').click();
    await page.keyboard.press(lineEndKey());
    await page.keyboard.insertText(' day');
    await expect.poll(() => getMarkdown(page)).toBe(markdown.replace('Summer', 'Summer day'));
    await page.evaluate(() => window.muya!.undo());
    await expect.poll(() => getMarkdown(page)).toBe(markdown);
});

test('adapts to the column width in reading mode and standalone print', async ({ page }) => {
    const source = markdown.replace('timeline -->', 'timeline layout="alternate" -->');
    const headings = page.locator('.mu-timeline-heading');
    const columns = () => headings.evaluateAll(nodes => nodes.map(node => Math.round(node.getBoundingClientRect().left)));
    const alternating = async () => {
        const [first, second, third] = await columns();
        return first === third && first < second;
    };
    await loadMarkdown(page, source);
    await page.evaluate(() => window.muya!.setReadOnly(true));
    await expect(page.locator('.mu-rich-source')).toBeHidden();
    await expect.poll(alternating).toBe(true);
    await page.locator('.mu-rich-layout').click();
    await expect.poll(alternating).toBe(false);
    await page.locator('.mu-rich-layout').click();
    await page.locator('.editor-container').evaluate((el) => {
        el.style.width = '460px';
    });
    await expect.poll(alternating).toBe(false);
    await expect(page.locator('.mu-rich-layout')).toBeHidden();
    await expect(page.locator('.mu-rich-bar')).toBeHidden();
    await page.evaluate(() => window.muya!.setReadOnly(false));
    await expect(page.locator('.mu-rich-source')).toBeVisible();
    await expect(page.locator('.mu-rich-layout')).toBeHidden();
    expect(await getMarkdown(page)).toBe(source);

    const html = await page.evaluate(md => new window.MarkdownToHtml!(md).generate(), source);
    await page.setContent(html);
    await expect.poll(alternating).toBe(true);
    await expect(page.locator('.mu-timeline-left h3').first()).toHaveCSS('text-align', /^(?:start|left)$/);
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.mu-timeline-item')).toHaveCount(6);
    await expect(page.getByText('Pick apples.')).toBeVisible();
    await page.setViewportSize({ width: 460, height: 640 });
    await expect.poll(alternating).toBe(false);
});

test('keeps mixed content aligned and the rail continuous across theme margins', async ({ page }) => {
    await page.addStyleTag({ content: `
        :root .mu-container .mu-paragraph:not(.toc-container) + .mu-paragraph:not(.toc-container) {
            margin-block-start: .72em;
        }
        :root .mu-container .mu-block-quote:not(.mu-github-alert) {
            margin: 1.12em 0;
            border: 1px solid currentColor;
        }
    ` });
    await loadMarkdown(page, [
        '<!-- timeline layout="alternate" -->',
        '### First',
        'One',
        'Two',
        '- [x] A\n- [ ] B',
        '> Quote',
        '### Last',
        '<!-- /timeline -->',
    ].join('\n\n'));
    const left = page.locator('.mu-timeline-left');
    await expect(left).toHaveCount(5);
    const items = await left.evaluateAll(nodes => nodes.map((node) => {
        const rect = node.getBoundingClientRect();
        const style = getComputedStyle(node);
        return {
            align: style.textAlign,
            right: rect.right,
            rail: style.borderImageSource,
            top: rect.top - Number.parseFloat(style.borderImageOutset),
            bottom: rect.bottom,
        };
    }));
    for (const [index, item] of items.entries()) {
        expect(item.align).toMatch(/^(?:start|left)$/);
        if (index) {
            expect(item.right).toBeCloseTo(items[0].right, 0);
            expect(item.rail).toContain('linear-gradient');
            expect(item.top - items[index - 1].bottom).toBeLessThan(0.5);
        }
    }
});

test('isolates timeline headings from decorative covers without removing the document cover', async ({ page }) => {
    await page.addStyleTag({ content: `
        .mu-container > :is(.mu-atx-heading, .mu-setext-heading)::before { content: 'ornament' }
        .mu-container > h1.mu-atx-heading:first-of-type { padding: 48px; background: linear-gradient(red, blue) }
        .mu-container > h1.mu-atx-heading::after { content: ''; clip-path: polygon(0 60%, 90% 0, 100% 90%) }
    ` });
    const groups = Array.from({ length: 6 }, (_, index) => markdown.replaceAll('### ', '#'.repeat(index + 1) + ' '));
    const source = [...groups, '# Outside'].join('\n\n');
    await loadMarkdown(page, source);
    const headings = page.locator('.mu-timeline-heading');
    await expect(headings).toHaveCount(18);
    const affected = await headings.evaluateAll(nodes => nodes.filter(node =>
        getComputedStyle(node, '::before').content.includes('ornament')
        || getComputedStyle(node, '::after').clipPath.startsWith('polygon')
        || getComputedStyle(node, '::after').content === 'none'
        || !getComputedStyle(node, '::after').backgroundImage.includes('radial-gradient')
        || getComputedStyle(node).paddingTop === '48px',
    ).map(node => node.tagName));
    expect(affected).toEqual([]);
    const outside = page.locator('.mu-container > h1:not(.mu-timeline-heading)');
    expect(await outside.evaluate(el => getComputedStyle(el, '::before').content)).toContain('ornament');
    const html = await page.evaluate(md => new window.MarkdownToHtml!(md).generate(), source);
    await page.setContent(html);
    await expect(page.locator('.mu-timeline-heading h1')).toHaveCount(3);
    await expect(page.locator('.mu-timeline-heading h2')).toHaveCount(3);
    const dot = page.locator('.mu-timeline-heading').first();
    expect(await dot.evaluate(el => getComputedStyle(el, '::after').backgroundImage)).toContain('radial-gradient');
});

test('inserts a timeline with its first title selected and undoes the insertion', async ({ page }) => {
    await loadMarkdown(page, '');
    await focusEditor(page);
    await slowType(page, '/timeline');
    await page.locator('[data-label="timeline"]').click();
    await expect(page.locator('.mu-timeline-heading')).toHaveCount(2);
    await page.keyboard.insertText('First day');
    await expect.poll(() => getMarkdown(page)).toContain('### First day\n');
    await page.evaluate(() => window.muya!.undo());
    await expect.poll(() => getMarkdown(page)).toContain('### Project kickoff\n');
    await page.evaluate(() => window.muya!.undo());
    await expect(page.locator('.mu-rich-bar')).toHaveCount(0);
});

test('draws the rail outside scrollable tables while preserving the code header', async ({ page }) => {
    const source = [
        '<!-- timeline -->',
        '### First sample',
        '~~~js\nconst n = 1\n~~~',
        '| Year | Value |\n| --- | --- |\n| 2026 | 45 |',
        '### Last sample',
        '<!-- /timeline -->',
    ].join('\n\n');
    await loadMarkdown(page, source);
    await expect(page.locator('.mu-timeline-item.mu-table')).toHaveCSS('border-image-source', /linear-gradient/);
    const code = page.locator('.mu-timeline-item.mu-code-block');
    await expect(code).toHaveCSS('border-image-source', /linear-gradient/);
    expect(await code.evaluate(element => getComputedStyle(element, '::after').position)).not.toBe('absolute');
    const last = page.locator('.mu-timeline-heading.mu-timeline-last');
    expect(await last.evaluate(element => getComputedStyle(element, '::after').maskImage)).toBe('none');
});
