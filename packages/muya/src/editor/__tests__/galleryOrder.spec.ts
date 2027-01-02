// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { Muya } from '../../muya';
import { reorderGallery } from '../galleryOrder';
import { groupImages } from '../imageGroup';

const one = '![🍂](leaf.png "Autumn")';
const two = '![Sky](<sun rise.png>)';
const three = '![花](blossom.png)';
const four = '![Lake](lake.png "Water")';
const instances: Muya[] = [];

function gallery(a: string, b: string, c: string, d: string) {
    return `<!-- gallery columns="3" -->\n\n${a}\n${b}  ${c}\n\n${d}\n\n<!-- /gallery -->\n`;
}

function boot() {
    window.MUYA_VERSION = 'test';
    const host = document.createElement('div');
    document.body.append(host);
    const muya = new Muya(host, { markdown: gallery(one, two, three, four) });
    muya.init({ focus: false });
    instances.push(muya);
    const images = muya.editor.scrollPage!.map(block => block.isParent() ? groupImages(block) : []).flat();
    expect(images.map(image => image.raw)).toEqual([one, two, three, four]);
    return { muya, images };
}

afterEach(() => {
    for (const muya of instances.splice(0))
        muya.destroy();
    document.getSelection()?.removeAllRanges();
});

describe('gallery source order', () => {
    it.each([
        [0, 2, gallery(two, three, one, four)],
        [3, 1, gallery(one, four, two, three)],
        [0, 3, gallery(two, three, four, one)],
    ] as const)('moves image %i to %i without moving its separators', (from, to, expected) => {
        const { muya, images } = boot();
        reorderGallery(muya, images, from, to);
        expect(muya.getMarkdown()).toBe(expected);
        expect(muya.getHistory().stack.undo).toHaveLength(1);
        muya.undo();
        expect(muya.getMarkdown()).toBe(gallery(one, two, three, four));
        muya.redo();
        expect(muya.getMarkdown()).toBe(expected);
    });

    it('rejects stale, incomplete and out-of-range moves without a partial edit', () => {
        const { muya, images } = boot();
        const stale = images.map((image, index) => index === 3 ? { ...image, raw: '![Outdated](lake.jpg)' } : image);
        reorderGallery(muya, stale, 0, 3);
        reorderGallery(muya, images.slice(1), 0, 2);
        for (const target of [-1, Number.NaN, 1.5, 0, 4])
            reorderGallery(muya, images, 0, target);
        muya.setReadOnly(true);
        reorderGallery(muya, images, 0, 3);
        expect(muya.getMarkdown()).toBe(gallery(one, two, three, four));
        expect(muya.getHistory().stack.undo).toHaveLength(0);
        muya.setReadOnly(false);
        muya.setContent('New document');
        reorderGallery(muya, images, 0, 3);
        expect(muya.getMarkdown()).toBe('New document\n');
    });
});
