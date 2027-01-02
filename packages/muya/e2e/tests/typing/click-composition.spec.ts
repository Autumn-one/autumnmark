import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../fixtures/muya';
import { getMarkdown } from '../helpers/api';
import { editor } from '../helpers/selectors';

test.skip(({ browserName }) => browserName !== 'chromium', 'Requires native CDP composition input');

const atx = `${editor.atxHeading} > ${editor.content}`;
const setext = `${editor.setextHeading} > ${editor.content}`;

async function prepare(page: Page, markdown: string, from: string = editor.paragraphContent) {
    await page.addStyleTag({ content: `
        :is(${editor.atxHeading}, ${editor.setextHeading}):not(.mu-active) > ${editor.content} { white-space: normal; }
        h2:not(.mu-active) > ${editor.content} { white-space: nowrap; }
    ` });
    await page.evaluate(md => window.muya!.setContent(md), markdown);
    await page.locator(from).last().click();
    // Freeze the frame boundary, leaving Chromium's native editing events live.
    const now = Date.now();
    await page.clock.install({ time: now });
    await page.clock.pauseAt(now + 10000);
    return page.context().newCDPSession(page);
}

async function clickAt(content: Locator, offset: number) {
    await content.evaluate((el, offset) => {
        // Fix the native insertion point independently of how the theme sizes hidden markers.
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let node = walker.nextNode();
        while (node && offset > node.textContent!.length) {
            offset -= node.textContent!.length;
            node = walker.nextNode();
        }
        if (!node)
            throw new Error('Missing click target');
        (el as HTMLElement).focus();
        document.getSelection()!.collapse(node, offset);
        el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }, offset);
}

async function expectCaret(page: Page, offset: number, composing = false) {
    expect(await page.evaluate(() => window.muya!.editor.isComposing)).toBe(composing);
    expect(await page.evaluate(() => window.muya!.getSelectionState())).toMatchObject({
        anchor: { offset },
        focus: { offset },
    });
}

for (const { name, selector, line, offset, suffix = '', prefix = '' } of [
    { name: 'empty H1', selector: atx, line: '# ', offset: 2 },
    { name: 'H2 body start', selector: atx, line: '## 甲乙', offset: 3 },
    { name: 'multiple spaces', selector: atx, line: '#  甲乙', offset: 3 },
    { name: 'tab', selector: atx, line: '##\t甲乙', offset: 3 },
    { name: 'non-breaking space', selector: atx, line: '#\u00A0甲乙', offset: 2 },
    { name: 'setext', selector: setext, line: '甲  乙', offset: 3, suffix: '\n---' },
    { name: 'bold', selector: editor.paragraphContent, line: '**ab**', offset: 3 },
    { name: 'code', selector: editor.codeContent, line: 'code', offset: 4, prefix: '~~~ts\n', suffix: '\n~~~' },
]) {
    for (const cancel of [false, true]) {
        test(`${cancel ? 'cancel' : 'commit'} across the click frame in ${name}`, async ({ page }) => {
            const doc = (text: string) => `${prefix}${text}${suffix}\n\nend\n`;
            const insert = (text: string) => line.slice(0, offset) + text + line.slice(offset);
            const cdp = await prepare(page, doc(line));
            const content = page.locator(selector).first();
            const changes = await page.evaluateHandle(() => {
                const events: string[] = [];
                window.muya!.on('json-change', change => events.push(change.source));
                return events;
            });
            await clickAt(content, offset);
            await cdp.send('Input.imeSetComposition', { text: 'z', selectionStart: 1, selectionEnd: 1 });
            await page.clock.runFor(17);
            expect(await content.textContent()).toBe(insert('z'));
            await expectCaret(page, offset + 1, true);
            expect(await getMarkdown(page)).toBe(doc(line));

            if (cancel)
                await cdp.send('Input.imeSetComposition', { text: '', selectionStart: 0, selectionEnd: 0 });
            else
                await cdp.send('Input.insertText', { text: '中' });
            await page.clock.runFor(17);
            const expected = cancel ? line : insert('中');
            expect(await content.textContent()).toBe(expected);
            expect(await getMarkdown(page)).toBe(doc(expected));
            await expectCaret(page, cancel ? offset : offset + 1);
            if (cancel) {
                expect(await changes.jsonValue()).toEqual([]);
                expect(await page.evaluate(() => window.muya!.getHistory().stack)).toEqual({ undo: [], redo: [] });
            }
            else {
                await page.evaluate(() => window.muya!.undo());
                expect(await getMarkdown(page)).toBe(doc(line));
                await page.evaluate(() => window.muya!.redo());
                expect(await getMarkdown(page)).toBe(doc(expected));
            }
        });
    }
}

for (const order of ['before', 'during', 'after']) {
    test(`click frame ${order} composition in an active heading`, async ({ page }) => {
        const cdp = await prepare(page, '# \n\nend\n', atx);
        const content = page.locator(atx);
        await clickAt(content, 2);
        if (order === 'before')
            await page.clock.runFor(17);
        await cdp.send('Input.imeSetComposition', { text: 'z', selectionStart: 1, selectionEnd: 1 });
        if (order === 'during')
            await page.clock.runFor(17);
        await cdp.send('Input.insertText', { text: '中' });
        const committed = await content.evaluateHandle(el => el.firstChild);
        await page.clock.runFor(17);
        expect(await content.evaluate((el, child) => el.firstChild === child, committed)).toBe(true);
        expect(await getMarkdown(page)).toBe('# 中\n\nend\n');
        await expectCaret(page, 3);
    });
}

test('first-frame keyboard and direct input preserve a heading after leaving a math block', async ({ page }) => {
    await prepare(page, '## \n\n$$\nx\n$$\n', editor.mathBlock);
    const content = page.locator(atx);
    await clickAt(content, 3);
    await page.keyboard.insertText('x');
    await page.keyboard.press('y');
    await page.clock.runFor(17);
    expect(await content.textContent()).toBe('## xy');
    await expectCaret(page, 5);
    expect(await getMarkdown(page)).toBe('## xy\n\n$$\nx\n$$\n');
});

for (const { prefix, ime } of [
    { prefix: '# ', ime: false },
    { prefix: '#  ', ime: false },
    { prefix: '#  ', ime: true },
]) {
    test(`replacement without a click after ${prefix.length - 1} spaces using ${ime ? 'IME' : 'direct input'}`, async ({ page }) => {
        const cdp = await prepare(page, `${prefix}甲乙\n\nend\n`);
        await page.locator(atx).evaluate((el) => {
            const text = el.lastChild!.firstChild!;
            document.getSelection()!.setBaseAndExtent(text, 0, text, 1);
        });
        if (ime)
            await cdp.send('Input.imeSetComposition', { text: 'z', selectionStart: 1, selectionEnd: 1 });
        await cdp.send('Input.insertText', { text: '中' });
        await expectCaret(page, prefix.length + 1);
        await page.keyboard.press('x');
        expect(await getMarkdown(page)).toBe(`${prefix}中x乙\n\nend\n`);
        await expectCaret(page, prefix.length + 2);
    });
}
