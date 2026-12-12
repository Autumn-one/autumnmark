// @vitest-environment happy-dom

import type { Muya } from '../../../muya';
import type Content from '../../base/content';
import type TreeNode from '../../base/treeNode';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ScrollPage } from '..';
import { Muya as Editor } from '../../../muya';

const editors: Muya[] = [];

function boot(markdown: string, readOnly = false): Muya {
    const host = document.createElement('div');
    document.body.append(host);
    const muya = new Editor(host, { markdown, readOnly });
    muya.init({ focus: false });
    editors.push(muya);
    return muya;
}

afterEach(() => {
    for (const muya of editors.splice(0)) {
        muya.destroy();
        muya.domNode.remove();
    }
    vi.restoreAllMocks();
});

function contentBlocks(muya: Muya): Content[] {
    const blocks: Content[] = [];
    muya.editor.scrollPage!.depthFirstTraverse((node: TreeNode) => {
        if (node.isContent())
            blocks.push(node as Content);
    });
    return blocks;
}

function firstBlockState(muya: Muya) {
    const block = muya.editor.scrollPage?.firstChild;
    if (!block?.isParent())
        throw new Error('Expected a root block');
    return block.getState();
}

describe('scrollPage.updateState rebuild', () => {
    it('retains matching nodes when an editable viewport moves over them', () => {
        const muya = boot('alpha\n\nbeta\n\ngamma\n');
        const root = muya.editor.scrollPage!.domNode!;
        const beta = root.children[1];
        const gamma = root.children[2];
        const next = muya.editor.jsonState.markdownToState('beta\n\ngamma\n\ndelta\n');

        muya.updateViewportContent(next, { previous: 1, next: 0 });

        expect(root.children[0]).toBe(beta);
        expect(root.children[1]).toBe(gamma);
        expect(muya.getMarkdown()).toBe('beta\n\ngamma\n\ndelta\n');
    });

    it('inserts new edges before reclaiming old siblings and shares only the verified snapshot', () => {
        const muya = boot('alpha\n\nbeta\n\ngamma\n');
        const state = muya.editor.jsonState;
        const root = state.rawState;
        const original = state.captureMarkdown();
        const next = state.markdownToState('delta\n\nbeta\n\nepsilon\n');
        const page = muya.editor.scrollPage!;
        const beta = page.find(1);
        const insert = vi.spyOn(page, 'insertBefore');
        const remove = vi.spyOn(page.firstChild!, 'remove');
        muya.updateViewportContent(next, { previous: 1, next: 1, unchanged: { root, count: 1 } });

        expect(insert.mock.invocationCallOrder[1]).toBeLessThan(remove.mock.invocationCallOrder[0]);
        expect(page.find(1)).toBe(beta);
        expect(page.map(block => block.domNode!.textContent)).toEqual(['delta', 'beta', 'epsilon']);
        expect(state.rawState).not.toBe(root);
        expect(state.rawState[1]).toBe(root[1]);
        expect(state.rawState[0]).not.toBe(next[0]);
        expect(state.rawState[2]).not.toBe(next[2]);
        expect(original()).toBe('alpha\n\nbeta\n\ngamma\n');
        expect(muya.getMarkdown()).toBe('delta\n\nbeta\n\nepsilon\n');

        const fresh = state.markdownToState('unrelated\n');
        muya.updateViewportContent(fresh, { previous: 0, next: 0, unchanged: { root, count: 1 } });
        expect(muya.getMarkdown()).toBe('unrelated\n');
        expect(original()).toBe('alpha\n\nbeta\n\ngamma\n');
    });

    it('defers serialization using the list settings at the time of the snapshot', () => {
        const muya = boot('- a\n  - b\n');
        const original = muya.editor.jsonState.captureMarkdown();
        muya.setListIndentation(4);
        expect(muya.getMarkdown()).toBe('- a\n     - b\n');
        expect(original()).toBe('- a\n  - b\n');
    });

    it('keeps shared blocks when code containing a definition-like marker leaves the viewport', () => {
        const muya = boot('~~~ts\n[info]: value\n~~~\n\nshared\n', true);
        const root = muya.editor.scrollPage!.domNode!;
        const shared = root.children[1];
        const next = muya.editor.jsonState.markdownToState('shared\n\nlog[0]: value\n');
        muya.updateViewportContent(next, { previous: 1, next: 0 });
        expect(root.children[0]).toBe(shared);
        muya.updatePreviewContent(muya.editor.jsonState.markdownToState('shared\n\nlog[1]: value\n'));
        expect(root.children[0]).toBe(shared);
        expect(root.textContent).toContain('log[1]: value');
    });

    it('refreshes retained links when a nested definition or its external replacement changes', () => {
        const muya = boot('see [ref]\n\n> [ref]: https://first.test\n');
        const root = muya.editor.scrollPage!.domNode!;
        const next = muya.editor.jsonState.markdownToState('see [ref]\n\n> [ref]: https://second.test\n');
        expect(root.querySelector('a')?.getAttribute('href')).toBe('https://first.test');
        muya.updateViewportContent(next, { previous: 0, next: 0 });
        expect(root.querySelector('a')?.getAttribute('href')).toBe('https://second.test');
        const before = muya.editor.jsonState.markdownToState('[ref]: https://external.test\n');
        muya.updateViewportContent(next, { previous: 0, next: 0 }, { before, after: [] });
        expect(root.querySelector('a')?.getAttribute('href')).toBe('https://external.test');
    });

    it('resolves a link whose definition is outside the mounted viewport', () => {
        const muya = boot('before\n');
        const state = muya.editor.jsonState.markdownToState('see [ref]\n\n[ref]: https://example.com\n');
        muya.updateViewportContent(state.slice(0, 1), undefined, { before: [], after: state.slice(1) });
        const link = muya.domNode.querySelector('a[href="https://example.com"]');
        expect(link).not.toBeNull();
        expect(muya.getMarkdown()).not.toContain('[ref]:');
    });

    it('retains links as their definitions move across either edge of the viewport', () => {
        const muya = boot('before\n');
        const state = muya.editor.jsonState.markdownToState('> [a]: /a\n\nsee [a] and [b]\n\n[b]: /b\n');
        muya.updateViewportContent(state);
        const links = muya.domNode.querySelectorAll('a');
        expect([...links].map(link => link.getAttribute('href'))).toEqual(['/a', '/b']);

        muya.updateViewportContent(state.slice(1, 2), { previous: 1, next: 0 }, { before: [state[0]], after: [state[2]] });
        expect(muya.domNode.querySelector('a[href="/a"]')).toBe(links[0]);
        expect(muya.domNode.querySelector('a[href="/b"]')).toBe(links[1]);
        muya.updateViewportContent(state, { previous: 0, next: 1 });
        expect(muya.domNode.querySelector('a[href="/a"]')).toBe(links[0]);
        expect(muya.domNode.querySelector('a[href="/b"]')).toBe(links[1]);
    });

    it('refreshes retained text when a winning definition or its title changes', () => {
        const muya = boot('see [ref]\n');
        const parse = (text: string) => muya.editor.jsonState.markdownToState(text);
        const state = parse('see [ref]\n\n[ref]: /mounted\n');
        const before = parse('[REF]: /first "first"\n');
        const after = parse('[ref]: /last\n');
        const overlap = { previous: 0, next: 0 };
        const link = () => muya.domNode.querySelector('a');
        muya.updateViewportContent(state, undefined, { before, after });
        expect(link()?.getAttribute('href')).toBe('/first');
        muya.updateViewportContent(state, overlap, { before: parse('[ref]: /first "changed"\n'), after });
        expect(link()?.getAttribute('title')).toBe('changed');
        muya.updateViewportContent(state, overlap, { before: [], after });
        expect(link()?.getAttribute('href')).toBe('/mounted');
        muya.updateViewportContent(state.slice(0, 1), overlap, { before: [], after });
        expect(link()?.getAttribute('href')).toBe('/last');
        muya.updateViewportReferenceDefinitions({ before: [], after: parse('[ref]: /late\n') });
        expect(link()?.getAttribute('href')).toBe('/late');
    });

    it('retains the table header and shared body rows when scrolling in both directions', () => {
        const header = '| Name | Value |\n| --- | --- |\n';
        const rows = ['alpha', 'beta', 'gamma', 'delta'].map(name => `| ${name} | 1 |\n`);
        const muya = boot(header + rows.slice(0, 3).join(''));
        const previous = muya.getState();
        const next = muya.editor.jsonState.markdownToState(header + rows.slice(1).join(''));
        const table = muya.domNode.querySelector('table')!;
        const heading = table.rows[0];
        const beta = table.rows[2];

        muya.updateViewportContent(next, { unit: 'row', previous: 1, next: 0 });
        expect(table.rows[0]).toBe(heading);
        expect(table.rows[1]).toBe(beta);
        expect(firstBlockState(muya)).toEqual(next[0]);

        muya.updateViewportContent(previous, { unit: 'row', previous: 0, next: 1 });
        expect(table.rows[2]).toBe(beta);
        expect(firstBlockState(muya)).toEqual(previous[0]);
    });

    it.each(['row', 'item'] as const)('keeps the same %s across changes to outer siblings', (unit) => {
        const render = (labels: string[]) => unit === 'row'
            ? `| Name |\n| --- |\n${labels.map(label => `| ${label} |\n`).join('')}`
            : labels.map(label => `- ${label}\n`).join('');
        const muya = boot(`Before\n\n${render(['alpha', 'beta', 'gamma'])}`);
        const page = muya.editor.scrollPage!;
        const tableOrList = page.find(1)!;
        const block = tableOrList.domNode!;
        const body = () => Array.from(block.querySelectorAll(unit === 'row' ? 'tr' : 'li')).slice(unit === 'row' ? 1 : 0);
        const beta = body()[1];
        const before = muya.getState();
        const after = muya.editor.jsonState.markdownToState(`${render(['beta', 'gamma', 'delta'])}\nAfter\n`);
        muya.updateViewportContent(after, { unit, previous: 1, next: 0, container: { previous: 1, next: 0 } });
        expect(page.firstChild).toBe(tableOrList);
        expect(body()[0]).toBe(beta);
        expect(page.lastChild?.domNode?.textContent).toBe('After');
        expect(firstBlockState(muya)).toEqual(after[0]);

        muya.updateViewportContent(before, { unit, previous: 0, next: 1, container: { previous: 0, next: 1 } });
        expect(page.lastChild).toBe(tableOrList);
        expect(body()[1]).toBe(beta);
        expect(page.firstChild?.domNode?.textContent).toBe('Before');
        expect(body()).toHaveLength(3);
    });

    it('keeps overlapping rows as the prose around a clipped table enters and leaves the viewport', () => {
        const header = '| Name | Value |\n| --- | --- |\n';
        const rows = ['alpha', 'beta', 'gamma', 'delta'].map(name => `| ${name} | 1 |\n`);
        const muya = boot(`before\n\n${header}${rows.slice(0, 3).join('')}`);
        const previous = muya.getState();
        const next = muya.editor.jsonState.markdownToState(`${header}${rows.slice(1).join('')}\nafter\n`);
        const table = muya.domNode.querySelector('table')!;
        const beta = table.rows[2];

        muya.updateViewportContent(next, { unit: 'row', previous: 1, next: 0, container: { previous: 1, next: 0 } });
        expect(muya.domNode.querySelector('table')).toBe(table);
        expect(table.rows[1]).toBe(beta);
        expect(firstBlockState(muya)).toEqual(next[0]);
        expect(muya.domNode.querySelector('p')?.textContent).toBe('after');

        muya.updateViewportContent(previous, { unit: 'row', previous: 0, next: 1, container: { previous: 0, next: 1 } });
        expect(muya.domNode.querySelector('table')).toBe(table);
        expect(table.rows[2]).toBe(beta);
        expect(muya.domNode.querySelector('p')?.textContent).toBe('before');
        expect(muya.editor.scrollPage!.queryBlock([1, 'children', 2, 'children', 0])?.domNode).toBe(beta.cells[0]);
    });

    it('rebuilds shared rows when a surrounding reference definition changes', () => {
        const header = '| Name | Value |\n| --- | --- |\n';
        const muya = boot(`[ref]: https://old.example\n\n${header}| alpha | 1 |\n| [ref] | 2 |\n`);
        const next = muya.editor.jsonState.markdownToState(`${header}| [ref] | 2 |\n| gamma | 3 |\n\n[ref]: https://new.example\n`);

        muya.updateViewportContent(next, { unit: 'row', previous: 1, next: 0, container: { previous: 1, next: 0 } });
        expect(muya.domNode.querySelector('td a')?.getAttribute('href')).toBe('https://new.example');
        expect(firstBlockState(muya)).toEqual(next[0]);
    });

    it('updates ordered list numbering without replacing the items that are still visible', () => {
        const muya = boot('1. alpha\n2. beta\n3. gamma\n');
        const next = muya.editor.jsonState.markdownToState('2. beta\n3. gamma\n4. delta\n');
        const beta = muya.domNode.querySelectorAll('li')[1];

        muya.updateViewportContent(next, { unit: 'item', previous: 1, next: 0 });
        expect(muya.domNode.querySelector('li')).toBe(beta);
        expect(muya.domNode.querySelector('ol')?.start).toBe(2);
        expect(firstBlockState(muya)).toEqual(next[0]);
    });

    it('only releases the old preview scope after a candidate tree is committed', () => {
        const muya = boot('alpha');
        const page = muya.editor.scrollPage!;
        const original = page.previewScope!;
        const paragraph = page.firstChild!.domNode!;
        const state = muya.getState();
        vi.spyOn(ScrollPage.loadBlock('paragraph'), 'create').mockImplementationOnce(() => {
            throw new Error('construction failed');
        });

        expect(() => page.updateState(state)).toThrow('construction failed');
        expect(page.previewScope).toBe(original);
        expect(original.canCommit(paragraph)).toBe(true);

        page.updateState(state);
        expect(page.previewScope).not.toBe(original);
        expect(original.canCommit(paragraph)).toBe(false);
        expect(page.previewScope?.canCommit(page.firstChild!.domNode!)).toBe(true);
    });

    it('creates the next tree before swapping, and drops stray container nodes', () => {
        const muya = boot('alpha\n\nbeta\n');
        const page = muya.editor.scrollPage!;
        const container = page.domNode!;
        const stray = document.createElement('span');
        stray.dataset.stray = 'yes';
        container.append(stray);
        const Paragraph = ScrollPage.loadBlock('paragraph');
        const create = Paragraph.create;
        const duringCreate: number[] = [];
        vi.spyOn(Paragraph, 'create').mockImplementation((...args) => {
            duringCreate.push(container.childElementCount);
            return create(...args as Parameters<typeof create>);
        });
        const replaceChildren = vi.spyOn(container, 'replaceChildren');

        page.updateState(muya.getState());

        expect(duringCreate.length).toBeGreaterThan(0);
        expect(duringCreate.every(count => count > 0)).toBe(true);
        expect(replaceChildren).toHaveBeenCalledTimes(1);
        expect(replaceChildren.mock.calls[0]).toHaveLength(2);
        expect(container.querySelector('[data-stray]')).toBeNull();
        expect([...container.children].map(node => node.className)).toEqual(['mu-paragraph', 'mu-paragraph']);
    });

    it('does not repaint the mounted reference tree while rebuilding, and still refreshes after a mounted edit', () => {
        const muya = boot('[ref]: https://example.com\n\nsee [ref]\n\nsee [ref] again\n');
        const page = muya.editor.scrollPage!;
        const oldBlocks = contentBlocks(muya);
        const updates = oldBlocks.map(block => vi.spyOn(block, 'update'));
        muya.domNode.style.overflow = 'auto';
        muya.domNode.style.height = '40px';
        muya.domNode.scrollTop = 120;

        page.updateState(muya.getState());

        expect(updates.every(spy => spy.mock.calls.length === 0)).toBe(true);
        expect(muya.domNode.scrollTop).toBe(120);
        const mounted = contentBlocks(muya);
        const definition = mounted.find(block => block.text.startsWith('[ref]:'));
        const usage = mounted.find(block => block.text === 'see [ref]');
        if (!definition || !usage)
            throw new Error('Expected a definition and a reference');
        const usageUpdate = vi.spyOn(usage, 'update');
        definition.text = '[ref]: https://example.com/edited';
        definition.update();
        expect(usageUpdate).toHaveBeenCalled();
        expect(muya.domNode.scrollTop).toBe(120);
    });

    it('clears detached fold parents and lets the host restore them', () => {
        const markdown = '# A\n\nalpha\n\n# B\n';
        const muya = boot(markdown);
        muya.domNode.querySelectorAll('.mu-fold-toggle')[0]
            .dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        const folds = muya.getHeadingFoldState();
        expect(folds.length).toBeGreaterThan(0);
        expect(muya.domNode.querySelectorAll('.mu-folded-content').length).toBeGreaterThan(0);

        muya.editor.scrollPage!.updateState(muya.getState());

        expect(muya.getHeadingFoldState()).toEqual([]);
        expect(muya.domNode.querySelectorAll('.mu-folded-content')).toHaveLength(0);
        muya.setHeadingFoldState(folds);
        expect(muya.getHeadingFoldState()).toEqual(folds);
        expect(muya.domNode.querySelectorAll('.mu-folded-content').length).toBeGreaterThan(0);
    });

    it('clears the container when the next state is empty', () => {
        const muya = boot('alpha\n\nbeta\n');
        const container = muya.editor.scrollPage!.domNode!;
        muya.editor.scrollPage!.updateState([]);
        expect(container.childElementCount).toBe(0);
    });

    it('still rebuilds a read-only document from the host', () => {
        const muya = boot('old', true);
        expect(muya.replaceContent('new')).toBe(true);
        expect(muya.getMarkdown()).toContain('new');
        expect(muya.domNode.querySelector('[contenteditable="true"]')).toBeNull();
    });
});
