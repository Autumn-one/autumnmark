import { expect, test } from '../fixtures/muya';
import { getMarkdown } from '../helpers/api';
import { focusEditor, loadMarkdown, slowType } from '../helpers/keyboard';

const labels = ['Before the clouds cleared over the ridge', '云海散去之后，第一缕阳光照在山脊上。'];
const images = ['90 160', '160 90'].map((size, index) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size}"><rect width="100%" height="100%" fill="teal"/></svg>`;
    return `![${labels[index]}](data:image/svg+xml;base64,${btoa(svg)})`;
});
const markdown = ['<!-- compare -->', ...images, '<!-- /compare -->'].join('\n\n') + '\n';

test('supports pointer capture and keyboard adjustments without changing the document', async ({ page }) => {
    await loadMarkdown(page, markdown);
    const slider = page.getByRole('slider');
    await expect(slider).toHaveAttribute('aria-valuenow', '50');
    const frame = (await slider.boundingBox())!;
    const at = (fraction: number) => page.mouse.move(frame.x + frame.width * fraction, frame.y + 25, { steps: 4 });
    await at(0.25);
    await page.mouse.down();
    await expect(slider).toHaveAttribute('aria-valuenow', '25');
    await at(0.75);
    await expect(slider).toHaveAttribute('aria-valuenow', '75');
    await at(1.1);
    await page.mouse.up();
    await expect(slider).toHaveAttribute('aria-valuenow', '100');
    await expect(page.locator('.mu-compare-dragging')).toHaveCount(0);
    await slider.press('Shift+ArrowLeft');
    await expect(slider).toHaveAttribute('aria-valuenow', '90');
    await slider.press('ArrowRight');
    await expect(slider).toHaveAttribute('aria-valuenow', '91');
    await slider.press('Home');
    await expect(slider).toHaveAttribute('aria-valuenow', '0');
    await slider.press('End');
    await expect(slider).toHaveAttribute('aria-valuenow', '100');
    expect(await getMarkdown(page)).toBe(markdown);
});

test('fits portrait and landscape images in one frame with separate captions in narrow reading mode', async ({ page }) => {
    await loadMarkdown(page, markdown);
    await page.setViewportSize({ width: 410, height: 720 });
    await page.evaluate(() => window.muya!.setReadOnly(true));
    await expect(page.locator('.mu-rich-bar')).toBeHidden();
    const pictures = page.locator('.mu-compare-item > img');
    const captions = page.locator('.mu-compare-item > figcaption');
    await expect(pictures.first()).toHaveCSS('object-fit', 'contain');
    await expect(pictures.last()).toHaveCSS('object-fit', 'contain');
    expect(await pictures.first().boundingBox()).toEqual(await pictures.last().boundingBox());
    await expect(captions).toHaveText(labels);
    const [left, right] = await captions.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()));
    expect(left.right).toBeLessThanOrEqual(right.left);
    expect(left.bottom).toBeLessThan(720);
    await page.getByRole('slider').press('Shift+ArrowRight');
    await expect(page.getByRole('slider')).toHaveAttribute('aria-valuenow', '60');
    expect(await getMarkdown(page)).toBe(markdown);
});

test('shows the original blocks in source mode and both complete images without scripting or in print', async ({ page }) => {
    await loadMarkdown(page, '');
    await focusEditor(page);
    await slowType(page, '/compare');
    await page.locator('[data-label="compare"]').click();
    const frame = page.locator('.mu-compare');
    const source = page.locator('.mu-rich-source');
    await expect(frame).toBeVisible();
    await source.click();
    await expect(frame).toBeHidden();
    await expect(page.locator('.mu-block-source-open')).toHaveCount(2);
    await source.click();
    await expect(frame).toBeVisible();
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.mu-compare-handle')).toBeHidden();
    const pictures = page.locator('.mu-compare-item > img');
    await expect(pictures).toHaveCount(2);
    await expect(pictures.first()).toHaveCSS('clip-path', 'none');
    const html = await page.evaluate(md => new window.MarkdownToHtml!(md).generate(), markdown);
    await page.setContent(html);
    await expect(frame.locator('figcaption')).toHaveText(labels);
    await page.emulateMedia({ media: 'screen' });
    const first = (await pictures.first().boundingBox())!;
    const last = (await pictures.last().boundingBox())!;
    expect(first.x + first.width).toBeLessThan(last.x);
    await expect(pictures.last()).toHaveCSS('clip-path', 'none');
});
