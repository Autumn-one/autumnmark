// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { Muya } from '../muya';

const markdown = '# A ||**clue**||\n\nSee ||one|| and ||two||.\n';
let instance: Muya | undefined;

function boot(source = markdown) {
    const host = document.createElement('div');
    window.MUYA_VERSION = 'test';
    document.body.append(host);
    const muya = new Muya(host, { markdown: source, readOnly: true });
    instance = muya;
    muya.init({ focus: false });
    return muya;
}

afterEach(() => {
    instance?.destroy();
    document.getSelection()?.removeAllRanges();
});

describe('spoiler views', () => {
    it('keeps markers out of the outline and reveals only the chosen phrase on the active page', () => {
        const muya = boot();
        const one = { id: 'one', context: { id: 'one' }, markdown, readOnly: true };
        const two = { id: 'two', context: { id: 'two' }, markdown, readOnly: true };
        muya.bindActiveDocument(one.id, markdown, one.context);
        const toggles = () => [...muya.domNode.querySelectorAll<HTMLElement>('.mu-spoiler')];
        const states = () => toggles().map(el => el.getAttribute('aria-expanded'));
        expect(muya.getTOC()[0].content).toBe('A clue');
        expect(muya.getTOC()[0].contentHtml).not.toContain('||');
        toggles()[1].click();
        expect(states()).toEqual(['false', 'true', 'false']);
        muya.prewarmDocument(two);
        muya.activateDocument(two);
        expect(states()).toEqual(['false', 'false', 'false']);
        muya.activateDocument(one);
        expect(states()).toEqual(['false', 'true', 'false']);
        expect(muya.getMarkdown()).toBe(markdown);
        expect(muya.getHistory().stack.undo).toHaveLength(0);
    });

    it('leaves nested interactive content accessible', () => {
        const muya = boot('See ||[a link](https://example.org)||.');
        expect(muya.domNode.querySelector('.mu-spoiler[aria-expanded=false]')).toBeNull();
        expect(muya.domNode.querySelector('.mu-spoiler [aria-hidden=true] a')).toBeNull();
    });
});
