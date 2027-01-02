import { expect, test } from '../fixtures/muya';
import { getMarkdown, getState } from '../helpers/api';
import { editor } from '../helpers/selectors';

test.skip(({ browserName }) => browserName !== 'chromium', 'Replays Windows Chromium input events');

test.beforeEach(async ({ page }) => {
    await page.evaluate(() => window.muya!.setContent(''));
    await page.locator(editor.paragraph).click();
});

for (const prefix of ['#', '# ', '## ', '测试#']) {
    test(`keeps the native caret during Sogou candidate keyups after "${prefix}"`, async ({ page }) => {
        await page.keyboard.type(prefix);
        expect(await getMarkdown(page)).toBe(`${prefix}\n`);
        await page.evaluate(() => window.muya!.editor.history.cutoff());

        // Sogou can consume the keydowns and keep its candidates outside the DOM.
        // Replacing the caret node on either keyup dismisses the candidate before insertText.
        const caret = await page.evaluateHandle(() => document.getSelection()!.anchorNode!);
        for (const key of ['n', 'i']) {
            await page.keyboard.up(key);
            expect(await caret.evaluate(node => node.isConnected && document.getSelection()!.anchorNode === node)).toBe(true);
        }
        expect(await getMarkdown(page)).toBe(`${prefix}\n`);
        await page.keyboard.insertText('你');
        await page.keyboard.up('Space');
        expect(await getState(page)).toMatchObject([{
            name: prefix.endsWith(' ') ? 'atx-heading' : 'paragraph',
            text: `${prefix}你`,
        }]);
        expect(await page.evaluate(() => window.muya!.getSelectionState())).toMatchObject({
            anchor: { offset: prefix.length + 1 },
            focus: { offset: prefix.length + 1 },
        });
        await page.evaluate(() => window.muya!.undo());
        expect(await getMarkdown(page)).toBe(`${prefix}\n`);
        await page.evaluate(() => window.muya!.redo());
        expect(await getMarkdown(page)).toBe(`${prefix}你\n`);
        await page.keyboard.press('x');
        expect(await getMarkdown(page)).toBe(`${prefix}你x\n`);
    });
}

for (const prefix of ['#', '# ']) {
    test(`can cancel and restart native composition after typing "${prefix}"`, async ({ page }) => {
        const cdp = await page.context().newCDPSession(page);
        await page.keyboard.type(prefix);
        for (const text of ['n', '', 'ni']) {
            await cdp.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length });
            expect(await getMarkdown(page)).toBe(`${prefix}\n`);
            expect(await page.locator(editor.content).textContent()).toBe(prefix + text);
        }
        await cdp.send('Input.insertText', { text: '你' });
        expect(await getMarkdown(page)).toBe(`${prefix}你\n`);
    });
}
