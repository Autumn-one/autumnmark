import { Buffer } from 'node:buffer';
import { expect, test } from '../fixtures/muya';

function backdrop(width: number, height: number, attrs = '') {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"/>`;
    const source = Buffer.from(svg).toString('base64');
    return `<img src="data:image/svg+xml;base64,${source}" data-am-layout="background" ${attrs}/>Text`;
}

test('fits the paragraph to the picture on first load, reflow and cached render', async ({ page }) => {
    const markdown = [
        backdrop(800, 120),
        backdrop(200, 140),
        backdrop(960, 540, 'width="100%"'),
        backdrop(400, 1600),
        `> ${backdrop(800, 600)}`,
        backdrop(800, 120) + ' words'.repeat(500),
    ].join('\n\n');
    await page.addStyleTag({ content: '.mu-paragraph { width: 640px } blockquote .mu-paragraph { width: 400px }' });
    await page.evaluate(md => window.muya!.setContent(md), markdown);
    const paragraphs = page.locator('.mu-picture-backdrop');
    const heights = () => paragraphs.evaluateAll(nodes => nodes.slice(0, 5).map(node => node.clientHeight));
    await expect.poll(heights).toEqual([96, 140, 360, 448, 300]);
    expect(await paragraphs.last().evaluate(el => el.clientHeight)).toBeGreaterThan(448);
    await expect(paragraphs.nth(2).locator('img')).toHaveCSS('height', '360px');
    await page.addStyleTag({ content: '.mu-paragraph { width: 480px }' });
    await expect.poll(heights).toEqual([72, 140, 270, 448, 300]);
    await page.evaluate(() => window.muya!.setReadOnly(true));
    await expect.poll(heights).toEqual([72, 140, 270, 448, 300]);
    await expect(paragraphs.nth(2).locator('img')).toHaveCSS('height', '270px');
});

test('standalone HTML and print use the width of the containing column without wrapped images', async ({ page }) => {
    const markdown = [
        backdrop(800, 600),
        `> ${backdrop(800, 600, 'width="800" height="600"')}`,
    ].join('\n\n');
    const html = await page.evaluate(md => new window.MarkdownToHtml!(md).generate(), markdown);
    await page.setContent(html);
    await page.addStyleTag({ content: '.markdown-body { width: 640px; padding: 0 } .markdown-body blockquote { width: 400px; padding: 0 }' });
    for (const media of ['screen', 'print'] as const) {
        await page.emulateMedia({ media });
        const paragraphs = page.locator('.markdown-body .mu-picture-backdrop');
        await expect(paragraphs.first()).toHaveCSS('height', '320px');
        await expect(paragraphs.last()).toHaveCSS('height', '300px');
    }
});
