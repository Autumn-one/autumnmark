// @vitest-environment happy-dom
import type Parent from '../block/base/parent';
import { afterEach, describe, expect, it } from 'vitest';
import { Muya } from '../muya';
import { columnRatios, columnSource, findRichGroups, isColumnSeparator, richBlockMarker } from '../utils/richBlocks';

const source = `${['<!-- columns ratio="2:1" -->', '### First', 'One', '<!-- column -->', '### Second', 'Two', '<!-- /columns -->'].join('\n\n')}\n`;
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

function ratios(markdown: string) {
    const groups = findRichGroups(markdown.trim().split('\n\n').map(text => ({
        marker: richBlockMarker(text),
        separator: isColumnSeparator(text),
    })));
    return columnRatios(groups[0]);
}

afterEach(() => {
    for (const muya of instances.splice(0))
        muya.destroy();
    document.getSelection()?.removeAllRanges();
});

describe('native columns', () => {
    it('validates ratios, preserving unrecognized fields and literal ratio text on write', () => {
        expect(ratios(source)).toEqual([2, 1]);
        for (const invalid of ['2:1:2', '0:1', '1.5:1', 'auto:1', '99999:1', '19:1', '1:100'])
            expect(ratios(source.replace('2:1', invalid))).toEqual([1, 1]);
        expect(columnSource('<!-- columns note="x ratio=5:3" ratio=2:1 -->', [3, 2])).toBe('<!-- columns note="x ratio=5:3" ratio=3:2 -->');
        expect(columnSource('<!-- columns ratio=\'1:2\' -->', [1, 1])).toBe('<!-- columns ratio=\'1:1\' -->');
        expect(columnSource('<!-- columns -->', [2, 3])).toBe('<!-- columns ratio="2:3" -->');
    });

    it.each([
        source.replace('<!-- column -->', '---'),
        source.replace('<!-- /columns -->', ''),
        source.replace('### First\n\nOne', ''),
        source.replace('<!-- column -->', '<!-- column -->\n\n<!-- column -->'),
        source.replace('One', '<!-- fold -->'),
        source.replace('One', 'One\n\n<!-- col -->\n\nB\n\n<!-- col -->\n\nC\n\n<!-- col -->\n\nD'),
    ])('ignores malformed layouts and unrelated separators (%#)', (md) => {
        const muya = boot(md);
        expect(muya.domNode.querySelector('.mu-columns, .mu-rich-marker')).toBeNull();
    });

    it('keeps the same editable blocks, outline, and parser paths when revealing the separator and returning', () => {
        const muya = boot();
        const page = muya.editor.scrollPage!;
        const left = page.find(2) as Parent;
        const right = page.find(5) as Parent;
        expect(left.domNode?.parentElement?.classList.contains('mu-column')).toBe(true);
        expect(left.parent).toBe(page);
        expect(muya.getTOC().map(item => item.content)).toEqual(['First', 'Second']);
        const marker = (page.find(3) as Parent).firstContentInDescendant()!;
        marker.setCursor(3, 3, true);
        expect(muya.domNode.querySelectorAll('.mu-block-source-open')).toHaveLength(3);
        expect(right.domNode?.parentElement).toBe(page.domNode);
        muya.domNode.querySelector<HTMLButtonElement>('.mu-rich-source')!.click();
        expect(page.find(5)).toBe(right);
        expect(muya.domNode.querySelectorAll('.mu-column')).toHaveLength(2);
        expect(muya.getMarkdown()).toBe(source);
        expect(muya.getHistory().stack.undo).toHaveLength(0);
    });

    it('reveals the middle marker for a selection across columns but not one within the first column', () => {
        const muya = boot();
        const content = (index: number) => (muya.editor.scrollPage!.find(index) as Parent).firstContentInDescendant()!;
        muya.editor.richBlocks.revealSelection(content(1), content(2));
        expect(muya.domNode.querySelector('.mu-columns')).not.toBeNull();
        muya.editor.richBlocks.revealSelection(content(5), content(2));
        expect(muya.domNode.querySelector('.mu-columns')).toBeNull();
        expect(muya.domNode.querySelectorAll('.mu-block-source-open')).toHaveLength(3);
        expect(muya.getMarkdown()).toBe(source);
    });

    it('hides all handles and the grid while an enclosing disclosure is closed', () => {
        const muya = boot(`<!-- fold -->\n\n## Layout\n\n${source}\n<!-- /fold -->\n`);
        const grid = muya.domNode.querySelector<HTMLElement>('.mu-columns')!;
        expect(grid.hidden).toBe(true);
        muya.domNode.querySelector<HTMLButtonElement>('.mu-fold-block-toggle')!.click();
        expect(grid.hidden).toBe(false);
    });

    it('rewrites only the ratio on an explicit adjustment, restores on undo and removes controls in reading mode', () => {
        const muya = boot();
        const handle = () => muya.domNode.querySelector<HTMLElement>('.mu-column-separator')!;
        handle().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
        expect(muya.getMarkdown()).not.toBe(source);
        expect(muya.getMarkdown().split('\n').slice(1)).toEqual(source.split('\n').slice(1));
        muya.undo();
        expect(muya.getMarkdown()).toBe(source);
        muya.setReadOnly(true);
        expect(handle()).toBeNull();
        expect(muya.domNode.querySelectorAll('.mu-column')).toHaveLength(2);
        muya.setContent('Only text');
        expect(muya.domNode.querySelector('.mu-columns')).toBeNull();
    });
});
