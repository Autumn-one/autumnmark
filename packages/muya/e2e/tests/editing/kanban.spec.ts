import { expect, test } from '../fixtures/muya';
import { getMarkdown, getTOC } from '../helpers/api';
import { focusEditor, lineEndKey, loadMarkdown, slowType } from '../helpers/keyboard';

const source = [
    '<!-- kanban -->',
    '### Ideas',
    '- [ ] Write\n- [ ] Proofread',
    '### Drafts',
    '- [ ] Edit',
    '### Published',
    '<!-- /kanban -->\n',
].join('\n\n');

const introduction = Array.from({ length: 40 }, (_, i) => `Paragraph ${i}`).join('\n\n');

test('clicking the margins and decorations of a board never publishes a document-start caret', async ({ page }) => {
    const markdown = `${introduction}\n\n${source}\nAfter the board\n`;
    await loadMarkdown(page, markdown);
    const board = page.locator('.mu-kanban');
    await board.locator('.mu-paragraph-content').first().click();
    const box = (await board.boundingBox())!;
    const add = (await board.locator('.mu-kanban-add').first().boundingBox())!;
    const empty = board.locator('.mu-kanban-empty');
    const placeholder = (await empty.boundingBox())!;
    const container = (await page.locator('.mu-container').boundingBox())!;
    // The desktop follows even a transient caret published before click.
    const published = await page.evaluateHandle(() => {
        const blocks: number[] = [];
        window.muya!.on('selection-change', ({ selection }) => {
            if (selection?.kind === 'text')
                blocks.push(Number(selection.anchor.path[0]));
        });
        return blocks;
    });
    await page.mouse.click(box.x + box.width - 12, box.y - 4);
    await page.mouse.click(box.x - 12, add.y + add.height / 2);
    await page.mouse.click(box.x + box.width + 12, placeholder.y + placeholder.height / 2);
    await page.mouse.click(container.x - 12, add.y + add.height / 2);
    await page.evaluate(() => window.muya!.blur(true));
    await empty.click();
    await page.getByText('After the board', { exact: true }).click();
    const blocks = await published.jsonValue();
    expect(blocks.length).toBeGreaterThan(0);
    expect(blocks).not.toContain(0);
    expect(await getMarkdown(page)).toBe(markdown);
});

for (const blurred of [false, true]) {
    test(`only clicks below a final board append a writable paragraph (blurred: ${blurred})`, async ({ page }) => {
        await loadMarkdown(page, `${introduction}\n\n${source}`);
        const board = page.locator('.mu-kanban');
        await board.locator('.mu-paragraph-content').first().click();
        const box = (await board.boundingBox())!;
        const tail = page.locator('.mu-container > .mu-paragraph:last-child');
        await page.mouse.click(box.x + 20, box.y - 22);
        await page.mouse.click(box.x - 12, box.y + box.height - 5);
        await expect(tail).toHaveCount(0);
        if (blurred)
            await page.locator('#search').evaluate(input => input.focus({ preventScroll: true }));
        await page.mouse.click(box.x + 20, box.y + box.height + 15);
        await expect(tail).toHaveCount(1);
        await page.keyboard.insertText('Continued');
        await expect(tail).toHaveText('Continued');
    });
}

test('edits real headings, cards and task checkboxes while retaining source order', async ({ page }) => {
    await loadMarkdown(page, source);
    const first = page.locator('.mu-kanban-column').first();
    await first.locator('h3 > .mu-content').click();
    await page.keyboard.press(lineEndKey());
    await page.keyboard.insertText(' backlog');
    await first.locator('.mu-paragraph-content').first().click();
    await page.keyboard.press(lineEndKey());
    await page.keyboard.insertText(' article');
    await first.locator('.mu-task-list-checkbox').first().click();
    const changed = source.replace('### Ideas', '### Ideas backlog').replace('[ ] Write', '[x] Write article');
    await expect.poll(() => getMarkdown(page)).toBe(changed);
    expect((await getTOC(page)).map(item => item.content)).toEqual(['Ideas backlog', 'Drafts', 'Published']);
    await page.locator('.mu-rich-source').click();
    await expect(page.locator('.mu-kanban')).toHaveCount(0);
    await expect(page.locator('.mu-block-source-open')).toHaveCount(2);
    await page.locator('.mu-rich-source').click();
    await expect(page.locator('.mu-kanban-count')).toHaveText(['2', '1', '0']);
    expect(await getMarkdown(page)).toBe(changed);
});

test('drags across lanes, moves to an empty lane, then undoes each transfer', async ({ page }) => {
    await loadMarkdown(page, source);
    const lane = page.locator('.mu-kanban-column');
    const handles = page.locator('.mu-kanban-move');
    const counts = page.locator('.mu-kanban-count');
    await handles.first().dragTo(lane.nth(1).locator('.mu-kanban-card'), { targetPosition: { x: 20, y: 5 } });
    await expect(counts).toHaveText(['1', '2', '0']);
    await expect(lane.nth(1).locator('.mu-paragraph-content')).toHaveText(['Write', 'Edit']);
    await handles.first().dragTo(lane.last().locator('.mu-kanban-empty'));
    await expect(counts).toHaveText(['0', '2', '1']);
    await expect(lane.last().locator('.mu-paragraph-content')).toHaveText('Proofread');
    await page.evaluate(() => window.muya!.undo());
    await expect(counts).toHaveText(['1', '2', '0']);
    await page.evaluate(() => window.muya!.undo());
    await expect.poll(() => getMarkdown(page)).toBe(source);
});

test('uses the keyboard to reorder and move a card and starts editing added cards', async ({ page }) => {
    await loadMarkdown(page, source);
    const lane = page.locator('.mu-kanban-column');
    await lane.first().locator('.mu-kanban-move').first().press('ArrowDown');
    await expect(lane.first().locator('.mu-paragraph-content')).toHaveText(['Proofread', 'Write']);
    await page.keyboard.press('ArrowRight');
    await expect(lane.nth(1).locator('.mu-paragraph-content')).toHaveText(['Edit', 'Write']);
    await lane.last().locator('.mu-kanban-add').click();
    await page.keyboard.insertText('Release');
    await expect(lane.last().locator('.mu-paragraph-content')).toHaveText('Release');
    await expect.poll(() => getMarkdown(page)).toContain('### Published\n\n- [ ] Release');
});

test('inserts and stacks the board in narrow reading mode and prints the original tasks', async ({ page }) => {
    await loadMarkdown(page, '');
    await focusEditor(page);
    await slowType(page, '/kanban');
    await page.locator('[data-label="kanban"]').click();
    await expect(page.locator('.mu-kanban-column')).toHaveCount(3);
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.mu-kanban-move').first()).toBeHidden();
    await expect(page.locator('.mu-kanban-add').first()).toBeHidden();
    await page.emulateMedia({ media: 'screen' });
    await loadMarkdown(page, source);
    await page.setViewportSize({ width: 460, height: 960 });
    await page.evaluate(() => window.muya!.setReadOnly(true));
    await expect(page.locator('.mu-kanban-add,.mu-kanban-move')).toHaveCount(0);
    await expect(page.locator('.mu-rich-source')).toBeHidden();
    const lanes = page.locator('.mu-kanban-column');
    const first = (await lanes.first().boundingBox())!;
    const last = (await lanes.last().boundingBox())!;
    expect(first.x).toBe(last.x);
    expect(last.y).toBeGreaterThanOrEqual(first.y + first.height);
    expect(await getMarkdown(page)).toBe(source);
    const html = await page.evaluate(md => new window.MarkdownToHtml!(md).generate(), source);
    await page.setViewportSize({ width: 800, height: 640 });
    await page.setContent(html);
    await page.emulateMedia({ media: 'print' });
    await expect(lanes).toHaveCount(3);
    await expect(page.locator('.mu-kanban-count')).toHaveText(['2', '1', '0']);
    await expect(lanes.first().locator('li')).toHaveText(['Write', 'Proofread']);
    expect(await page.locator('.mu-kanban').evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
});
