import { expect, test } from '../fixtures/muya';
import { getMarkdown } from '../helpers/api';
import { focusEditor, loadMarkdown, slowType } from '../helpers/keyboard';

function image(alt: string, width: number, height: number) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="teal"/></svg>`;
    return `![${alt}](data:image/svg+xml;base64,${btoa(svg)})`;
}

const dawn = image('Dawn', 160, 90);
const lake = image('山湖', 120, 180);
const night = image('Night', 80, 80);
const source = `<!-- gallery columns="3" -->\n\n${dawn}\n${lake}\n\n${night}\n\n<!-- /gallery -->\n`;

test('switches layouts without editing the document and restores focus on leaving the lightbox', async ({ page }) => {
    await loadMarkdown(page, source);
    const items = page.locator('.mu-gallery-item');
    const first = items.first().locator('img');
    const middle = items.nth(1).locator('img');
    await expect(items).toHaveCount(3);
    await expect(first).toHaveCSS('aspect-ratio', '4 / 3');
    await page.locator('.mu-gallery-layout-masonry').click();
    await expect(middle).toHaveCSS('aspect-ratio', 'auto');
    expect(await middle.evaluate(el => el.clientHeight > el.clientWidth)).toBe(true);
    await page.locator('.mu-gallery-layout-carousel').click();
    await expect(first).toBeVisible();
    await expect(middle).toBeHidden();
    await page.locator('.mu-gallery-pages .mu-gallery-next').click();
    await expect(middle).toBeVisible();
    await expect(middle).toHaveCSS('object-fit', 'contain');
    await page.locator('.mu-gallery-layout-filmstrip').click();
    const stage = page.locator('.mu-gallery-stage');
    await expect(stage.locator('figcaption')).toHaveText('山湖');
    await items.last().locator('.mu-gallery-zoom').click();
    await expect(stage.locator('figcaption')).toHaveText('Night');
    await stage.locator('.mu-gallery-zoom').click();
    const dialog = page.locator('.mu-gallery-lightbox');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('ArrowLeft');
    await expect(dialog.locator('.mu-gallery-caption')).toHaveText('山湖');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(stage.locator('.mu-gallery-zoom')).toBeFocused();
    expect(await getMarkdown(page)).toBe(source);
});

test('moves images across paragraphs by drag or button in a single undo step', async ({ page }) => {
    await loadMarkdown(page, source);
    const controls = page.locator('.mu-gallery-item > .mu-gallery-zoom');
    await controls.first().dragTo(controls.last());
    await expect.poll(() => getMarkdown(page)).toBe(source.replace(`${dawn}\n${lake}\n\n${night}`, `${lake}\n${night}\n\n${dawn}`));
    await page.evaluate(() => window.muya!.undo());
    await expect.poll(() => getMarkdown(page)).toBe(source);
    await page.locator('.mu-gallery-item').first().hover();
    await page.locator('.mu-gallery-later').first().click();
    await expect.poll(() => getMarkdown(page)).toBe(source.replace(`${dawn}\n${lake}`, `${lake}\n${dawn}`));
    await page.evaluate(() => window.muya!.undo());
    await expect.poll(() => getMarkdown(page)).toBe(source);
    await page.evaluate(() => window.muya!.setReadOnly(true));
    await expect(page.locator('.mu-gallery-move')).toHaveCount(0);
    await expect(page.locator('.mu-rich-bar')).toBeHidden();
    await controls.first().press('Enter');
    await expect(page.locator('.mu-gallery-lightbox')).toBeVisible();
    await page.keyboard.press('Escape');
    expect(await getMarkdown(page)).toBe(source);
});

test('quick insertion keeps the controls accessible on small screens and reveals the original images', async ({ page }) => {
    await loadMarkdown(page, '');
    await focusEditor(page);
    await slowType(page, '/gallery');
    await page.locator('[data-label="gallery"]').click();
    await page.setViewportSize({ width: 380, height: 640 });
    const gallery = page.locator('.mu-gallery');
    const edit = page.locator('.mu-rich-source');
    await expect(gallery.locator('.mu-gallery-item')).toHaveCount(3);
    await expect(gallery).toBeVisible();
    expect(await gallery.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    const controls = await gallery.locator('.mu-gallery-layouts').boundingBox();
    const sourceButton = await edit.boundingBox();
    expect(controls!.x + controls!.width).toBeLessThan(sourceButton!.x);
    await edit.click();
    await expect(gallery).toBeHidden();
    await expect(page.locator('.mu-block-source-open')).toHaveCount(2);
    await edit.click();
    await expect(gallery).toBeVisible();
});

test('prints every image and supports a static grid without JavaScript', async ({ page }) => {
    const markdown = source.replace('columns="3"', 'layout="carousel"');
    await loadMarkdown(page, markdown);
    const visible = page.locator('.mu-gallery-item:visible');
    await expect(visible).toHaveCount(1);
    await page.emulateMedia({ media: 'print' });
    await expect(visible).toHaveCount(3);
    await expect(page.locator('.mu-gallery-toolbar')).toBeHidden();
    const html = await page.evaluate(md => new window.MarkdownToHtml!(md).generate(), markdown);
    await page.setContent(html);
    await expect(visible).toHaveCount(3);
    await expect(visible.first().locator('img')).toHaveCSS('object-fit', 'contain');
    await page.emulateMedia({ media: 'screen' });
    await expect(visible).toHaveCount(3);
    await expect(page.locator('.mu-gallery-list')).toHaveCSS('display', 'grid');
});
