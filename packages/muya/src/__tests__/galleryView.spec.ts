// @vitest-environment happy-dom
import type Parent from '../block/base/parent';
import { afterEach, describe, expect, it } from 'vitest';
import { Muya } from '../muya';

const instances: Muya[] = [];
const pair = '![A](a.png "Spring")\n![B](b.png)';
function group(markdown: string, options = '') {
    return `${[`<!-- gallery${options} -->`, markdown, '<!-- /gallery -->'].join('\n\n')}\n`;
}

function boot(markdown: string, options: ConstructorParameters<typeof Muya>[1] = {}) {
    window.MUYA_VERSION = 'test';
    const node = document.createElement('div');
    document.body.append(node);
    const muya = new Muya(node, { markdown, ...options });
    muya.init({ focus: false });
    instances.push(muya);
    return muya;
}

function click(muya: Muya, selector: string) {
    muya.domNode.querySelector<HTMLButtonElement>(selector)!.click();
}

afterEach(() => {
    for (const muya of instances.splice(0))
        muya.destroy();
    document.getSelection()?.removeAllRanges();
});

describe('gallery preview', () => {
    it.each([`${pair}\n\nDo not hide me.`, '![Broken]()', '![foo][unknown]', `~~~md\n${pair}\n~~~`, '<img src="a.png">', '[![A](a.png)](https://example.org)'])('does not hide non-image content (%#)', (body) => {
        const muya = boot(group(body));
        expect(muya.domNode.querySelector('.mu-gallery, .mu-rich-hidden')).toBeNull();
    });

    it('uses the active document path, reference labels and original titles without modifying the source', () => {
        const md = `${group(`${pair}\n\n![C][ref]`, ' columns="2"')}\n[ref]: file:///C:/folder/c.png "Winter"\n`;
        const muya = boot(md);
        const images = muya.domNode.querySelectorAll<HTMLImageElement>('.mu-gallery-cols-2 .mu-gallery-item > img');
        expect([...images].map(image => image.alt)).toEqual(['A', 'B', 'C']);
        expect(images[0].title).toBe('Spring');
        expect(images[2].src).toContain('/folder/c.png');
        expect(images[2].title).toBe('Winter');
        const before = muya.getMarkdown();
        click(muya, '.mu-gallery-layout-carousel');
        expect(muya.domNode.querySelector('.mu-gallery.mu-gallery-carousel')).toBeTruthy();
        click(muya, '.mu-rich-source');
        expect(muya.domNode.querySelector('.mu-gallery[hidden]')).toBeTruthy();
        expect(muya.domNode.querySelector('.mu-rich-hidden')).toBeNull();
        click(muya, '.mu-rich-source');
        expect(muya.domNode.querySelectorAll('.mu-rich-hidden')).toHaveLength(2);
        expect(muya.getMarkdown()).toBe(before);
        expect(muya.getHistory().stack.undo).toHaveLength(0);
    });

    it('uses host-resolved embedded attachments and exposes the original on source navigation', () => {
        const src = `data:image/png;base64,~ami-${'a'.repeat(64)}~`;
        const muya = boot(group(`![Map](${src})`), {
            resolveImageAttachment: value => value === src ? 'file:///resolved/map.png' : undefined,
        });
        expect(muya.domNode.querySelector<HTMLImageElement>('.mu-gallery-item > img')?.src).toBe('file:///resolved/map.png');
        const content = (muya.editor.scrollPage!.find(1) as Parent).firstContentInDescendant()!;
        content.setCursor(0, 0, true);
        expect(muya.domNode.querySelector('.mu-rich-hidden')).toBeNull();
        expect(muya.domNode.querySelector('.mu-gallery[hidden]')).not.toBeNull();
        muya.setContent('End');
        expect(muya.domNode.querySelector('.mu-gallery, .mu-rich-bar')).toBeNull();
    });

    it('appends a batch from the focused gallery and undoes the paste as a single change', async () => {
        const muya = boot(group(pair), { embedImage: file => Promise.resolve(typeof file === 'string' ? file : file.name) });
        const before = muya.getMarkdown();
        const files = ['c.png', 'd.png'].map(name => new File([''], name, { type: 'image/png' }));
        const event = new Event('paste', { bubbles: true, cancelable: true });
        Object.defineProperty(event, 'clipboardData', { value: { files } });
        muya.domNode.querySelector('.mu-gallery-zoom')!.dispatchEvent(event);
        await new Promise(resolve => setTimeout(resolve, 0));
        expect(event.defaultPrevented).toBe(true);
        expect(muya.domNode.querySelectorAll('.mu-gallery-item')).toHaveLength(4);
        expect(muya.getMarkdown()).toContain('![c.png](c.png)\n\n![d.png](d.png)');
        muya.undo();
        expect(muya.getMarkdown()).toBe(before);
    });

    it('does not leak the layout or reorder controls across prewarmed pages', () => {
        const markdown = group(pair);
        const one = { id: 'one', context: { id: 'one' }, markdown, readOnly: false };
        const two = { id: 'two', context: { id: 'two' }, markdown, readOnly: true };
        const muya = boot(markdown);
        muya.bindActiveDocument(one.id, one.markdown, one.context);
        click(muya, '.mu-gallery-layout-masonry');
        muya.prewarmDocument(two);
        muya.activateDocument(two);
        expect(muya.domNode.querySelector('.mu-gallery.mu-gallery-grid')).toBeTruthy();
        expect(muya.domNode.querySelector('.mu-gallery-move')).toBeNull();
        muya.activateDocument(one);
        expect(muya.domNode.querySelector('.mu-gallery.mu-gallery-masonry')).toBeTruthy();
        expect(muya.domNode.querySelector('.mu-gallery-move')).toBeTruthy();
    });
});
