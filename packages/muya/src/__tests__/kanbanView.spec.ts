// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { Muya } from '../muya';

const source = `${[
    '<!-- kanban -->',
    '### Planned',
    '- [ ] Design\n- [ ] Review',
    '### Active',
    '### Shipped',
    '- [x] Tests',
    '<!-- /kanban -->',
].join('\n\n')}\n`;

const instances: Muya[] = [];

function boot(markdown = source) {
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

function counts(muya: Muya) {
    return Array.from(muya.domNode.querySelectorAll('.mu-kanban-count'), node => node.textContent);
}

describe('kanban', () => {
    it.each([
        source.replace('<!-- /kanban -->', ''),
        source.replace('### Active', '#### Active'),
        source.replace('### Shipped', 'Plain paragraph'),
        source.replace('### Active', '<!-- fold -->'),
        source.replace('### Active', '<!-- kanban -->'),
    ])('keeps ambiguous content in the document (%#)', (md) => {
        const muya = boot(md);
        expect(muya.domNode.querySelector('.mu-kanban, .mu-rich-marker')).toBeNull();
    });

    it('moves a card into an empty column by keyboard, preserves focus and undoes as one change', () => {
        const muya = boot();
        expect(muya.getTOC().map(item => item.content)).toEqual(['Planned', 'Active', 'Shipped']);
        expect(counts(muya)).toEqual(['2', '0', '1']);
        const first = muya.domNode.querySelector<HTMLButtonElement>('.mu-kanban-move')!;
        first.focus();
        first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
        expect(counts(muya)).toEqual(['1', '1', '1']);
        const dest = muya.domNode.querySelectorAll('.mu-kanban-column')[1];
        expect(dest.querySelector('.mu-kanban-card')?.textContent).toContain('Design');
        expect(document.activeElement).toBe(dest.querySelector('.mu-kanban-move'));
        expect(muya.getHistory().stack.undo).toHaveLength(1);
        muya.undo();
        expect(counts(muya)).toEqual(['2', '0', '1']);
        expect(muya.getMarkdown()).toBe(source);
        muya.redo();
        expect(counts(muya)).toEqual(['1', '1', '1']);
    });

    it('keeps only top-level cards and removes all edit controls from the read-only page', () => {
        const muya = boot(source.replace('- [ ] Design', '- [ ] Design\n  - [ ] Nested'));
        const markdown = muya.getMarkdown();
        expect(counts(muya)).toEqual(['2', '0', '1']);
        expect(muya.domNode.querySelectorAll('.mu-kanban-card')).toHaveLength(3);
        muya.setReadOnly(true);
        expect(muya.domNode.querySelector('.mu-kanban-move, .mu-kanban-add')).toBeNull();
        expect(muya.getMarkdown()).toBe(markdown);
        expect(muya.getHistory().stack.undo).toHaveLength(0);
        muya.setReadOnly(false);
        expect(muya.domNode.querySelectorAll('.mu-kanban-move')).toHaveLength(3);
        const toggle = muya.domNode.querySelector<HTMLButtonElement>('.mu-rich-source')!;
        toggle.click();
        expect(muya.domNode.querySelector('.mu-kanban, .mu-kanban-card, .mu-kanban-move')).toBeNull();
        expect(muya.getMarkdown()).toBe(markdown);
        toggle.click();
        expect(counts(muya)).toEqual(['2', '0', '1']);
    });
});
