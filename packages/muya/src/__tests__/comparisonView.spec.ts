// @vitest-environment happy-dom
import type Parent from '../block/base/parent';
import { afterEach, describe, expect, it } from 'vitest';
import { Muya } from '../muya';

const pair = '![Sky](a.png "Dawn")\n![](b.png)';
const group = (body = pair) => `${['<!-- compare -->', body, '<!-- /compare -->'].join('\n\n')}\n`;
const instances: Muya[] = [];

function boot(markdown: string) {
    window.MUYA_VERSION = 'test';
    const node = document.createElement('div');
    document.body.append(node);
    const muya = new Muya(node, { markdown });
    muya.init({ focus: false });
    instances.push(muya);
    return muya;
}

afterEach(() => {
    for (const muya of instances.splice(0))
        muya.destroy();
    document.getSelection()?.removeAllRanges();
});

describe('image comparisons', () => {
    it.each([group('![A](a.png)'), group(`${pair}\n![C](c.png)`), group(`${pair}\n\nKeep this.`), group().replace('<!-- /compare -->', '')])('retains ordinary content unless exactly two images match (%#)', (md) => {
        const muya = boot(md);
        expect(muya.domNode.querySelector('.mu-compare, .mu-rich-hidden')).toBeNull();
        expect(muya.getMarkdown().trimEnd()).toBe(md.trimEnd());
    });

    it('preserves image descriptions while displaying titles or fallback labels', () => {
        const muya = boot(group());
        const captions = muya.domNode.querySelectorAll('.mu-compare-item > figcaption');
        expect([...captions].map(node => node.textContent)).toEqual(['Dawn', 'After']);
        expect(muya.domNode.querySelector('.mu-compare-item img')?.getAttribute('alt')).toBe('Sky');
        expect(muya.getMarkdown()).toBe(group());
    });

    it('keeps slider input local through source navigation, reading mode and prewarmed tab switches', () => {
        const markdown = group();
        const one = { id: 'one', context: { id: 'one' }, markdown, readOnly: false };
        const two = { id: 'two', context: { id: 'two' }, markdown, readOnly: true };
        const muya = boot(markdown);
        const handle = () => muya.domNode.querySelector<HTMLElement>('.mu-compare-handle')!;
        const position = () => handle().getAttribute('aria-valuenow');
        muya.bindActiveDocument(one.id, markdown, one.context);
        handle().dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
        expect(position()).toBe('100');
        const content = (muya.editor.scrollPage!.find(1) as Parent).firstContentInDescendant()!;
        content.setCursor(0, 0, true);
        expect(muya.domNode.querySelector('.mu-compare[hidden]')).not.toBeNull();
        muya.domNode.querySelector<HTMLButtonElement>('.mu-rich-source')!.click();
        expect(muya.domNode.querySelector('.mu-compare[hidden]')).toBeNull();
        expect(position()).toBe('100');
        muya.prewarmDocument(two);
        muya.activateDocument(two);
        expect(position()).toBe('50');
        handle().dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
        expect(position()).toBe('0');
        muya.activateDocument(one);
        expect(position()).toBe('100');
        expect(muya.getMarkdown()).toBe(markdown);
        expect(muya.getHistory().stack.undo).toHaveLength(0);
    });

    it('renders a reference and a second paragraph while keeping the definition outside', () => {
        const markdown = `${group('![Lake][before]\n\n![Lake in winter](winter.png)')}\n[before]: file:///C:/lake.png\n`;
        const muya = boot(markdown);
        expect(muya.domNode.querySelector<HTMLImageElement>('.mu-compare img')?.src).toContain('/lake.png');
        expect(muya.domNode.querySelectorAll('.mu-rich-hidden')).toHaveLength(2);
        muya.setContent(group('Just text'));
        expect(muya.domNode.querySelector('.mu-compare, .mu-rich-hidden')).toBeNull();
    });
});
