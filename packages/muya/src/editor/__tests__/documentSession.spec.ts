// @vitest-environment happy-dom

import type { ISerializedHistory } from '../../history';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Muya } from '../../muya';
import { getMarkdownToStateOptions, MarkdownToState } from '../../state/markdownToState';
import { rewriteMermaidSvgIds } from '../../utils/diagram/mermaid';
import { DocumentSessionPool } from '../documentSession';

const bootedEditors: Muya[] = [];
let originalVersion: string | undefined;
let hadVersion = false;
let originalDirname: string | undefined;

beforeEach(() => {
    hadVersion = 'MUYA_VERSION' in window;
    originalVersion = window.MUYA_VERSION;
    originalDirname = window.DIRNAME;
    window.MUYA_VERSION = 'test';
});

afterEach(() => {
    while (bootedEditors.length) {
        const muya = bootedEditors.pop()!;
        const host = muya.domNode;
        muya.destroy();
        host.remove();
    }
    document.getSelection()?.removeAllRanges();
    if (hadVersion)
        window.MUYA_VERSION = originalVersion as string;
    else
        delete (window as Partial<Window>).MUYA_VERSION;
    window.DIRNAME = originalDirname;
});

function bootMuya(markdown: string, extraOptions: Partial<ConstructorParameters<typeof Muya>[1]> = {}): Muya {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const muya = new Muya(host, { markdown, ...extraOptions } as ConstructorParameters<typeof Muya>[1]);
    muya.init();
    bootedEditors.push(muya);
    return muya;
}

describe('documentSessionPool and tab-switch engine optimizations', () => {
    it.each([true, false])('adopts only the prepared viewport blocks and restores live references (complete: %s)', (complete) => {
        const muya = bootMuya('Active');
        const { inlineEngine, documentSessions: pool } = muya.editor;
        const parse = (text: string) => muya.editor.jsonState.markdownToState(text);
        const current = {
            id: 'a',
            context: { id: 'a' },
            readOnly: false,
            markdown: '[current][label]',
            viewport: { key: {}, state: parse('[current][label]'), before: parse('[label]: /current'), after: [] },
        };
        const markdown = '[target][label]\n\n# Second\n\nLast';
        const target = {
            id: 'b',
            context: { id: 'b' },
            readOnly: false,
            markdown,
            viewport: { key: {}, state: parse(markdown), before: [], after: parse('[label]: /target') },
        };
        pool.activate(current);
        const live = muya.editor.scrollPage;
        const labels = inlineEngine.collectReferenceDefinitions();
        const revision = inlineEngine.referenceContextRevision;
        const onDiscard = vi.fn();
        const task = muya.createIdleDocumentPrewarm({ ...target, onDiscard })!;
        const budget = complete ? () => 5 : vi.fn(() => 0).mockReturnValueOnce(5);
        expect(task.advance(budget)).toBe(complete);
        expect(task.ready).toBe(complete);
        expect(inlineEngine.labels).toBe(labels);
        expect(inlineEngine.referenceContextRevision).toBe(revision);
        expect(muya.editor.scrollPage).toBe(live);
        expect(pool.retainedViewportNodes).toBe(0);
        expect(pool.retainedDomCount).toBe(0);
        expect(pool.activate(target).preparedViewport).toBe(complete ? 'dom' : 'partial-dom');
        task.cancel();
        expect(onDiscard).not.toHaveBeenCalled();
        expect(pool.hasRetainedViewport(current.context, false)).toBe(true);
        expect(pool.hasRetainedViewport(current.context, true)).toBe(false);
        expect(pool.hasRetainedViewport({ ...current.context, dirname: '/moved' }, false)).toBe(false);
        expect(muya.domNode.textContent).toContain('Last');
        expect(muya.domNode.querySelector('[href="/target"], [data-href="/target"]')).toBeTruthy();
        expect(pool.activate(current).hotHit).toBe(true);
        expect(muya.editor.scrollPage).toBe(live);
    });

    it('cannot promote an obsolete slice even when the same markdown appears in its replacement', () => {
        const muya = bootMuya('Active');
        const pool = muya.editor.documentSessions;
        const target = {
            id: 'target',
            context: { id: 'target' },
            readOnly: false,
            markdown: 'Identical',
            viewport: { key: {}, state: muya.editor.jsonState.markdownToState('Identical'), before: [], after: [] },
        };
        for (const change of [{ viewport: { ...target.viewport, key: {} } }, { readOnly: true }, { context: { id: 'target', dirname: '/changed' } }]) {
            pool.activate({ id: 'a', context: { id: 'a' }, readOnly: false, markdown: 'Active' });
            const onDiscard = vi.fn();
            const task = muya.createIdleDocumentPrewarm({ ...target, onDiscard })!;
            expect(task.advance(() => 5)).toBe(true);
            expect(pool.activate({ ...target, ...change }).preparedViewport).toBeUndefined();
            expect(task.ready).toBe(false);
            task.cancel();
            expect(onDiscard).toHaveBeenCalledOnce();
        }
    });

    it('never evicts a visited tab for a speculative page, even after construction completes', () => {
        const muya = bootMuya('Active');
        const pool = new DocumentSessionPool(muya, { maxSessions: 1 });
        const tab = (id: string) => ({ id, context: { id }, readOnly: false, markdown: id });
        pool.activate(tab('visited'));
        const visited = muya.editor.scrollPage;
        pool.activate(tab('current'));
        const task = pool.createIdlePrewarm({ ...tab('guess'), speculative: true })!;
        expect(task.advance(() => 5)).toBe(true);
        expect(pool.retainedDomCount).toBe(1);
        expect(pool.hasRetained('guess', 'guess')).toBe(false);
        expect(pool.canActivateRetained(tab('guess'))).toBe(true);
        task.cancel();
        expect(pool.activate(tab('visited')).hotHit).toBe(true);
        expect(muya.editor.scrollPage).toBe(visited);
        pool.dispose();
    });

    it('restores only the same parsed window and never lets an inactive page receive selection', () => {
        const muya = bootMuya('start');
        const open = (id: string, key: object, text = id) => muya.activateDocument({
            id,
            context: { id },
            readOnly: false,
            markdown: text,
            viewport: { key, state: muya.editor.jsonState.markdownToState(text), before: [], after: [] },
        });
        const alpha = {};
        const beta = {};
        open('a', alpha);
        const node = muya.editor.scrollPage?.domNode;
        const state = muya.editor.jsonState.rawState;
        open('b', beta);
        expect(node?.isConnected).toBe(false);
        expect(muya.editor.documentSessions.retainedViewportNodes).toBeGreaterThan(0);
        expect(open('a', alpha).hotHit).toBe(true);
        expect(muya.editor.scrollPage?.domNode).toBe(node);
        expect(muya.editor.jsonState.rawState).toBe(state);
        expect(muya.domNode.querySelectorAll('.mu-container')).toHaveLength(1);
        expect(open('b', {}).hotHit).toBe(false);
        expect(open('a', alpha, 'external').hotHit).toBe(false);
        expect(muya.getMarkdown().trim()).toBe('external');
        muya.setContent('new changes');
        open('b', beta);
        expect(open('a', alpha, 'external').hotHit).toBe(false);
        expect(muya.getMarkdown().trim()).toBe('external');
        muya.evictDocument('b');
        expect(muya.editor.documentSessions.retainedViewportNodes).toBe(0);
    });

    it('drops the old fold snapshot and budget when search rebinds the same slice without retention', () => {
        const muya = bootMuya('start');
        const pool = muya.editor.documentSessions;
        const markdown = '# A\n\nParagraph\n';
        const state = muya.editor.jsonState.markdownToState(markdown);
        const page = { key: {}, state, before: [], after: [] };
        const a = { id: 'a', context: { id: 'a' }, markdown, readOnly: false, viewport: page };
        const b = { ...a, id: 'b', context: { id: 'b' }, viewport: { ...page, key: {} } };
        pool.activate(a);
        muya.domNode.querySelector('.mu-fold-toggle')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        expect(muya.getHeadingFoldState()).toHaveLength(1);
        const original = muya.editor.scrollPage;
        pool.activate(b);
        expect(pool.retainedViewportNodes).toBeGreaterThan(0);
        muya.bindActiveDocument('a', markdown, a.context, true);
        muya.updateViewportContent(state);
        pool.bindViewport();
        expect(pool.retainedViewportNodes).toBe(0);
        expect(muya.getHeadingFoldState()).toHaveLength(0);
        pool.activate(b);
        expect(pool.retainedViewportNodes).toBe(0);
        expect(pool.activate(a).hotHit).toBe(false);
        expect(muya.editor.scrollPage).not.toBe(original);
        expect(muya.getHeadingFoldState()).toHaveLength(0);
    });

    it('uses the outgoing owner for full-document history and non-retainable slices', () => {
        const muya = bootMuya('whole');
        const pool = muya.editor.documentSessions;
        const whole = { id: 'whole', context: { id: 'whole' }, markdown: 'whole', readOnly: false };
        const slice = { id: 'part', context: { id: 'part' }, markdown: 'part', readOnly: false };
        const state = muya.editor.jsonState.markdownToState(slice.markdown);
        muya.bindActiveDocument(whole.id, whole.markdown, whole.context);
        const page = muya.editor.scrollPage;
        muya.domNode.scrollTop = 127;
        const undo = muya.editor.history.exportInternalState().stack.undo;
        pool.activate({ ...slice, viewport: { key: {}, state, before: [], after: [] } });
        expect(pool.retainedViewportNodes).toBe(0);
        expect(pool.hasRetained(whole.id, whole.markdown)).toBe(true);
        pool.bindViewport();
        const result = pool.activate(whole);
        expect(result.hotHit).toBe(true);
        expect(result.restoredScrollTop).toBe(127);
        expect(muya.editor.scrollPage).toBe(page);
        expect(muya.editor.history.exportInternalState().stack.undo).toBe(undo);
        expect(pool.retainedViewportNodes).toBe(0);
        expect(pool.hasRetained(slice.id, slice.markdown)).toBe(false);
        expect(pool.activate(slice).hotHit).toBe(false);
    });

    it('fills gaps and the unbuilt tail around prepared blocks in their original order', () => {
        const muya = bootMuya('start');
        const markdown = 'First\n\n# Second\n\nThird\n\nFourth\n\nFifth\n\nSixth';
        const state = muya.editor.jsonState.markdownToState(markdown);
        const target = { id: 'next', context: { id: 'next' }, markdown, readOnly: false, viewport: { key: {}, state, before: [], after: [] } };
        const task = muya.createIdleDocumentPrewarm({ ...target, selectBlocks: () => new Set([1, 3, 5]) })!;
        let steps = 4;
        expect(task.advance(() => steps-- > 0 ? 4 : 0)).toBe(false);
        expect(muya.domNode.textContent).not.toContain('Second');
        expect(muya.activateDocument(target).preparedViewport).toBe('partial-dom');
        expect(muya.editor.scrollPage!.children.map(block => block.domNode!.textContent?.trim()))
            .toEqual(['First', expect.stringContaining('Second'), 'Third', 'Fourth', 'Fifth', 'Sixth']);
        expect(muya.getMarkdown().trim()).toBe(markdown);
        expect(muya.editor.history.length).toBe(0);
    });

    it('allows six small inactive viewports but releases the least recently used at capacity', () => {
        const muya = bootMuya('start');
        const tabs = Array.from('abcdefgh', id => ({
            id,
            context: { id },
            readOnly: false,
            markdown: id,
            viewport: { key: {}, state: muya.editor.jsonState.markdownToState(id), before: [], after: [] },
        }));
        for (const tab of tabs.slice(0, 7))
            muya.activateDocument(tab);
        for (const tab of tabs.slice(0, 7))
            expect(muya.activateDocument(tab).hotHit).toBe(true);
        muya.activateDocument(tabs[7]!);
        expect(muya.editor.documentSessions.retainedDomCount).toBe(6);
        expect(muya.activateDocument(tabs[0]!).hotHit).toBe(false);
        muya.invalidateDocuments();
        expect(muya.editor.documentSessions.retainedViewportNodes).toBe(0);
    });

    it('observes indented elements only while their fold session is mounted', () => {
        const muya = bootMuya('body');
        const folds = muya.editor.foldBlocks;
        const initial = document.createElement('div');
        const replacement = document.createElement('div');
        const first = folds.exportSessionState();
        first.indented.add(initial);
        const second = folds.exportSessionState();
        second.indented.add(replacement);
        const observe = vi.spyOn(ResizeObserver.prototype, 'observe');
        const unobserve = vi.spyOn(ResizeObserver.prototype, 'unobserve');
        try {
            folds.importSessionState(first);
            expect(observe).toHaveBeenCalledWith(initial);
            folds.importSessionState(second);
            expect(unobserve).toHaveBeenCalledWith(initial);
            folds.exportSessionState();
            expect(unobserve).toHaveBeenCalledWith(replacement);
        }
        finally {
            observe.mockRestore();
            unobserve.mockRestore();
        }
    });

    it('hot-swaps retained documents while preserving B1 controller identities and DOM nodes', () => {
        const docA = '# Alpha\n\nParagraph A';
        const docB = '# Beta\n\nParagraph B';
        const muya = bootMuya(docA);

        const initialJsonState = muya.editor.jsonState;
        const initialHistory = muya.editor.history;
        const initialTransactions = muya.editor.transactions;
        const initialSelection = muya.editor.selection;
        const initialSearch = muya.editor.searchModule;
        const initialCompact = muya.editor.compactBlocks;
        const initialFold = muya.editor.foldBlocks;
        const initialContentTabs = muya.editor.contentTabs;

        muya.bindActiveDocument('tab-a', docA, { id: 'tab-a', pathname: '/a/docA.md', dirname: '/a' });
        const domA = muya.editor.scrollPage!.domNode;

        const firstVisitB = muya.activateDocument({
            id: 'tab-b',
            markdown: docB,
            context: { id: 'tab-b', pathname: '/b/docB.md', dirname: '/b' },
            readOnly: false,
        });
        expect(firstVisitB.hotHit).toBe(false);
        expect(muya.getMarkdown()).toContain('Paragraph B');
        const domB = muya.editor.scrollPage!.domNode;

        const returnToA = muya.activateDocument({
            id: 'tab-a',
            markdown: docA,
            context: { id: 'tab-a', pathname: '/a/docA.md', dirname: '/a' },
            readOnly: false,
        });
        expect(returnToA.hotHit).toBe(true);
        expect(muya.editor.scrollPage!.domNode).toBe(domA);
        expect(muya.getMarkdown()).toContain('Paragraph A');

        const returnToB = muya.activateDocument({
            id: 'tab-b',
            markdown: docB,
            context: { id: 'tab-b', pathname: '/b/docB.md', dirname: '/b' },
            readOnly: false,
        });
        expect(returnToB.hotHit).toBe(true);
        expect(muya.editor.scrollPage!.domNode).toBe(domB);

        expect(muya.editor.jsonState).toBe(initialJsonState);
        expect(muya.editor.history).toBe(initialHistory);
        expect(muya.editor.transactions).toBe(initialTransactions);
        expect(muya.editor.selection).toBe(initialSelection);
        expect(muya.editor.searchModule).toBe(initialSearch);
        expect(muya.editor.compactBlocks).toBe(initialCompact);
        expect(muya.editor.foldBlocks).toBe(initialFold);
        expect(muya.editor.contentTabs).toBe(initialContentTabs);
    });

    it('keeps an oversized pressed page out of the pool and offers it only when fully built', () => {
        const muya = bootMuya('Live');
        const pool = new DocumentSessionPool(muya, { maxChars: 8 });
        pool.bindActive('active', 'Live', { id: 'active' });
        const target = {
            id: 'next',
            context: { id: 'next' },
            markdown: '# Target\n\nNext paragraph',
            readOnly: false,
            keepOversizedForActivation: true,
        };
        const task = pool.createIdlePrewarm(target)!;
        expect(task.advance(() => 0)).toBe(false);
        expect(pool.canActivateRetained(target)).toBe(false);
        expect(task.advance(() => 20)).toBe(true);
        expect(pool.hasRetained(target.id, target.markdown)).toBe(false);
        expect(pool.canActivateRetained(target)).toBe(true);
        expect(pool.canActivateRetained({ ...target, markdown: 'Changed' })).toBe(false);
        expect(pool.canActivateRetained({ ...target, readOnly: true })).toBe(false);
        expect(muya.getMarkdown().trim()).toBe('Live');
        task.cancel();
        expect(pool.canActivateRetained(target)).toBe(false);
        pool.dispose();
    });

    it('can attach a retained reading tab while leaving an editable document', () => {
        const muya = bootMuya('Live');
        muya.bindActiveDocument('active', 'Live', { id: 'active' });
        const target = { id: 'next', context: { id: 'next' }, markdown: '# Heading', readOnly: true };
        muya.prewarmDocument(target);
        expect(muya.isReadOnly).toBe(false);
        expect(muya.canActivateRetainedDocument(target)).toBe(true);
        expect(muya.activateDocument(target).hotHit).toBe(true);
        expect(muya.isReadOnly).toBe(true);
    });

    it('bounds state-only snapshots on both prewarm and switch without evicting ordinary tabs', () => {
        const muya = bootMuya('First document');
        const pool = new DocumentSessionPool(muya, { maxChars: 8 });
        const onEvict = vi.fn();
        const tab = (id: string, markdown = `Large document ${id}`) => ({ id, markdown, context: { id }, readOnly: false, onEvict });
        pool.bindActive('first', 'First document', { id: 'first' });
        muya.replaceContent('Edited document');
        pool.markActiveModified(muya.getMarkdown());
        const edited = tab('first', muya.getMarkdown());
        const small = tab('small', 'OK');
        pool.activate(small);
        pool.prewarm(tab('second'));
        expect(pool.requiresDocumentParsing(edited)).toBe(false);
        pool.prewarm(tab('third'));
        expect(onEvict).toHaveBeenCalledWith('first', expect.objectContaining({ stack: expect.anything() }));
        expect(pool.requiresDocumentParsing(edited)).toBe(true);
        pool.activate(tab('fourth'));
        pool.activate(tab('fifth'));
        expect(pool.requiresDocumentParsing(tab('second'))).toBe(true);
        expect(pool.requiresDocumentParsing(tab('fourth'))).toBe(false);
        expect(pool.activate(small).hotHit).toBe(true);
        pool.dispose();
    });

    it('isolates per-tab undo stacks and serializes evicted history via onEvict', () => {
        const docA = 'Initial A';
        const muya = bootMuya(docA);
        muya.bindActiveDocument('tab-a', docA, { id: 'tab-a' });

        muya.replaceContent('Edited A');
        muya.markActiveDocumentModified(muya.getMarkdown());
        const editedA = muya.getMarkdown();

        // Switch across 9 more tabs so the default 8-session cap evicts tab-a.
        const evicted: Array<{ id: string; history: ISerializedHistory }> = [];
        const onEvict = (id: string, history: ISerializedHistory) => {
            evicted.push({ id, history });
        };

        for (let i = 1; i <= 10; i++) {
            muya.activateDocument({
                id: `tab-${i}`,
                markdown: `Doc ${i}`,
                context: { id: `tab-${i}` },
                readOnly: false,
                onEvict,
            });
        }

        const evictedA = evicted.find(entry => entry.id === 'tab-a');
        expect(evictedA).toBeDefined();
        expect(evictedA!.history.stack.undo.length).toBeGreaterThan(0);

        // Cold re-activation of tab-a can replay the evicted history and undo cleanly.
        const reopenA = muya.activateDocument({
            id: 'tab-a',
            markdown: editedA,
            context: { id: 'tab-a' },
            readOnly: false,
        });
        expect(reopenA.hotHit).toBe(false);
        muya.setHistory(evictedA!.history);
        muya.undo();
        expect(muya.getMarkdown().trim()).toBe('Initial A');
    });

    it('invalidates retained sessions lazily on structural option updates while keeping CSS-only updates hot', () => {
        const docA = 'Alpha';
        const docB = 'Beta';
        const muya = bootMuya(docA);
        muya.bindActiveDocument('tab-a', docA, { id: 'tab-a' });

        muya.activateDocument({ id: 'tab-b', markdown: docB, context: { id: 'tab-b' }, readOnly: false });
        muya.setOptions({ fontSize: 18 }, false);

        const hotReturnToA = muya.activateDocument({ id: 'tab-a', markdown: docA, context: { id: 'tab-a' }, readOnly: false });
        expect(hotReturnToA.hotHit).toBe(true);

        muya.setOptions({ codeBlockLineNumbers: true }, true);
        const coldReturnToB = muya.activateDocument({ id: 'tab-b', markdown: docB, context: { id: 'tab-b' }, readOnly: false });
        expect(coldReturnToB.hotHit).toBe(false);
    });

    it('prewarms an inactive tab using explicit IDocumentContext without touching window.DIRNAME', () => {
        window.DIRNAME = '/active-dir';
        const resolveSpy = vi.fn((_src: string, _pathname?: string) => undefined);
        const docA = 'Active doc';
        const docB = '![diagram](./diagram.excalidraw)';
        const muya = bootMuya(docA, { resolveImagePreview: resolveSpy });
        muya.bindActiveDocument('tab-a', docA, { id: 'tab-a', pathname: '/active-dir/a.md', dirname: '/active-dir' });

        const prewarmed = muya.prewarmDocument({
            id: 'tab-b',
            markdown: docB,
            context: { id: 'tab-b', pathname: '/other-dir/b.md', dirname: '/other-dir' },
            readOnly: false,
        });
        expect(prewarmed).toBe(true);
        expect(window.DIRNAME).toBe('/active-dir');
        expect(resolveSpy).toHaveBeenCalledWith('./diagram.excalidraw', '/other-dir/b.md');
        expect(muya.hasRetainedDocument('tab-b', docB, '/other-dir/b.md')).toBe(true);

        const activated = muya.activateDocument({
            id: 'tab-b',
            markdown: docB,
            context: { id: 'tab-b', pathname: '/other-dir/b.md', dirname: '/other-dir' },
            readOnly: false,
        });
        expect(activated.hotHit).toBe(true);
    });

    it('keeps a partially built idle document out of the pool until completed', () => {
        const active = 'Active\n\nSecond active paragraph';
        const muya = bootMuya(active);
        const livePage = muya.editor.scrollPage;
        const context = { id: 'active', pathname: '/active/a.md', dirname: '/active' };
        muya.bindActiveDocument(context.id, active, context);
        const options = {
            id: 'target',
            context: { id: 'target', pathname: '/target/b.md', dirname: '/target' },
            markdown: '# Target\n\nFirst target paragraph\n\nSecond target paragraph',
            readOnly: false,
        };
        const task = muya.createIdleDocumentPrewarm(options)!;
        const budget = vi.fn(() => 0).mockReturnValueOnce(5);

        expect(task.advance(budget)).toBe(false);
        expect(muya.editor.scrollPage).toBe(livePage);
        expect(muya.editor.documentContext).toBe(context);
        expect(muya.getMarkdown().trim()).toBe(active);
        expect(muya.hasRetainedDocument(options.id, options.markdown, options.context.pathname)).toBe(false);

        expect(task.advance(() => 20)).toBe(true);
        expect(muya.editor.scrollPage).toBe(livePage);
        expect(muya.activateDocument(options).hotHit).toBe(true);
        expect(muya.getMarkdown().trim()).toBe(options.markdown);
    });

    it('releases the detached page and its root listener on cancellation', () => {
        const muya = bootMuya('Active');
        muya.bindActiveDocument('active', 'Active', { id: 'active' });
        const count = muya.eventCenter.events.length;
        const options = {
            id: 'target',
            context: { id: 'target' },
            markdown: '# Target\n\nValue',
            readOnly: false,
        };
        const task = muya.createIdleDocumentPrewarm(options)!;
        expect(task.advance(vi.fn(() => 0).mockReturnValueOnce(5))).toBe(false);
        expect(muya.eventCenter.events.length).toBeGreaterThan(count);
        task.cancel();
        expect(muya.eventCenter.events).toHaveLength(count);
        expect(muya.hasRetainedDocument(options.id, options.markdown)).toBe(false);
        expect(muya.getMarkdown().trim()).toBe('Active');
    });

    it('finishes the matching partial page when the user activates its tab', () => {
        const muya = bootMuya('Active');
        muya.bindActiveDocument('active', 'Active', { id: 'active' });
        const options = {
            id: 'target',
            context: { id: 'target' },
            markdown: '# Target\n\nValue',
            readOnly: false,
        };
        const task = muya.createIdleDocumentPrewarm(options)!;
        expect(task.advance(vi.fn(() => 0).mockReturnValueOnce(5))).toBe(false);
        const parse = vi.spyOn(muya.editor.jsonState, 'markdownToState');
        const result = muya.activateDocument(options);
        expect(result.hotHit).toBe(false);
        expect(parse).not.toHaveBeenCalled();
        expect(muya.getMarkdown().trim()).toBe(options.markdown);
        task.cancel();
        expect(muya.domNode.querySelector('.mu-container h1')?.textContent).toContain('Target');
    });

    it('resumes promoted preparation after switching to another ready tab', () => {
        const active = { id: 'active', context: { id: 'active' }, markdown: 'Active', readOnly: false };
        const ready = { id: 'ready', context: { id: 'ready' }, markdown: 'Ready', readOnly: false };
        const target = {
            id: 'target',
            context: { id: 'target' },
            markdown: '# Target\n\nFirst paragraph\n\nSecond paragraph',
            readOnly: false,
        };
        const muya = bootMuya(active.markdown);
        muya.bindActiveDocument(active.id, active.markdown, active.context);
        muya.prewarmDocument(ready);

        const idle = muya.createIdleDocumentPrewarm(target);
        expect(idle?.advance(vi.fn(() => 0).mockReturnValueOnce(5))).toBe(false);
        const preparation = muya.prepareDocumentActivation(target);
        expect(preparation).toBe(idle);
        expect(muya.activateDocument(ready).hotHit).toBe(true);
        expect(muya.getMarkdown().trim()).toBe(ready.markdown);

        const parse = vi.spyOn(muya.editor.jsonState, 'markdownToState');
        const resumed = muya.prepareDocumentActivation(target);
        expect(resumed).toBe(preparation);
        expect(resumed?.advance(() => 20)).toBe(true);
        expect(muya.getMarkdown().trim()).toBe(ready.markdown);
        muya.activateDocument(target);
        expect(parse).not.toHaveBeenCalled();
        expect(muya.getMarkdown().trim()).toBe(target.markdown);
    });

    it('uses parsed blocks only while their Markdown and parser options still match', () => {
        const muya = bootMuya('Active');
        muya.bindActiveDocument('active', 'Active', { id: 'active' });
        const markdown = '# Parsed heading\n\nParagraph';
        const options = getMarkdownToStateOptions(muya.options);
        const parsedMarkdown = { markdown, options, state: new MarkdownToState(options).generate(markdown) };
        const document = { id: 'next', context: { id: 'next' }, markdown, readOnly: false, parsedMarkdown };
        const parse = vi.spyOn(muya.editor.jsonState, 'markdownToState');

        const prepared = muya.prepareDocumentActivation(document);
        expect(prepared?.advance(() => 20)).toBe(true);
        expect(muya.requiresDocumentParsing(document)).toBe(false);
        muya.activateDocument(document);
        expect(parse).not.toHaveBeenCalled();
        expect(muya.getMarkdown().trim()).toBe(markdown);

        const other = { ...document, id: 'other', context: { id: 'other' } };
        muya.setOptions({ fancyLists: !options.fancyLists });
        const regenerated = muya.prepareDocumentActivation(other);
        expect(regenerated?.advance(() => 20)).toBe(true);
        expect(parse).toHaveBeenCalledWith(markdown);
    });

    it('resolves linked images on first save without remounting an embedded picture', () => {
        const markdown = '![local](./photo.png)\n\n![inline](data:image/png;base64,AAAA)';
        const resolveImagePreview = vi.fn(() => undefined);
        const muya = bootMuya(markdown, { resolveImagePreview, editEmbeddedImage: vi.fn() });
        muya.bindActiveDocument('draft', markdown, { id: 'draft' });
        const picture = muya.domNode.querySelector('.mu-embedded-image img');
        expect(picture).not.toBeNull();
        resolveImagePreview.mockClear();
        muya.updateDocumentContext({ id: 'draft', dirname: '/notes', pathname: '/notes/file.md' });
        expect(resolveImagePreview).toHaveBeenCalledWith('./photo.png', '/notes/file.md');
        expect(muya.domNode.querySelector('.mu-embedded-image img')).toBe(picture);
    });

    it('keeps an untitled note from borrowing the active directory during prewarm', () => {
        window.DIRNAME = '/active-dir';
        const resolvePreview = vi.fn(() => undefined);
        const muya = bootMuya('Active', { resolveImagePreview: resolvePreview });
        muya.bindActiveDocument('saved', 'Active', { id: 'saved', pathname: '/active-dir/a.md', dirname: '/active-dir' });
        const untitled = {
            id: 'untitled',
            context: { id: 'untitled', dirname: '' },
            markdown: '![drawing](./diagram.excalidraw)\n\n<div><img src="./sibling.png"></div>\n',
            readOnly: false,
        };
        expect(muya.prewarmDocument(untitled)).toBe(true);
        expect(muya.hasRetainedDocument(untitled.id, untitled.markdown, undefined, '/active-dir')).toBe(false);
        expect(muya.hasRetainedDocument(untitled.id, untitled.markdown, undefined, '')).toBe(true);
        expect(muya.activateDocument(untitled).hotHit).toBe(true);
        expect(resolvePreview).toHaveBeenCalledWith('./diagram.excalidraw', undefined);
        expect(muya.domNode.querySelector('.mu-html-preview img')?.getAttribute('src')).toBe('file://./sibling.png');
    });

    it('clears stale search highlights on hot-swapped tabs when returning after closing search', () => {
        const docA = 'needle in alpha paragraph';
        const docB = 'other tab content';
        const muya = bootMuya(docA);
        muya.bindActiveDocument('tab-a', docA, { id: 'tab-a' });

        muya.search('needle');
        expect(muya.domNode.querySelectorAll('.mu-highlight, .mu-selection').length).toBeGreaterThan(0);

        muya.activateDocument({ id: 'tab-b', markdown: docB, context: { id: 'tab-b' }, readOnly: false, searchOpen: true });
        muya.setSearchVisible(false);

        const backToA = muya.activateDocument({
            id: 'tab-a',
            markdown: docA,
            context: { id: 'tab-a' },
            readOnly: false,
            searchOpen: false,
        });
        expect(backToA.hotHit).toBe(true);
        expect(muya.domNode.querySelectorAll('.mu-highlight, .mu-selection').length).toBe(0);
    });

    it('resolves setCursorByOffset offscreen without replacing ScrollPage DOM nodes', () => {
        const doc = 'First line\n\nSecond line target';
        const muya = bootMuya(doc);
        const pageBefore = muya.editor.scrollPage;
        const domBefore = pageBefore?.domNode;

        muya.setCursorByOffset({
            anchor: { line: 2, ch: 7 },
            focus: { line: 2, ch: 7 },
        });

        expect(muya.editor.scrollPage).toBe(pageBefore);
        expect(muya.editor.scrollPage?.domNode).toBe(domBefore);
        const sel = muya.getSelectionState();
        expect(sel).not.toBeNull();
    });

    it('rewrites cached Mermaid SVG IDs without prefix collisions', () => {
        const svg = '<svg id="mu-mermaid-1"><style>#mu-mermaid-1 .node{fill:red}#mu-mermaid-10{fill:blue}</style><g id="mu-mermaid-1-node" filter="url(#mu-mermaid-1-shadow)" href="#mu-mermaid-1-def"/></svg>';
        const rewritten = rewriteMermaidSvgIds(svg, 'mu-mermaid-1', 'mu-mermaid-42');

        expect(rewritten).toContain('id="mu-mermaid-42"');
        expect(rewritten).toContain('#mu-mermaid-42 .node');
        expect(rewritten).toContain('#mu-mermaid-10{fill:blue}');
        expect(rewritten).toContain('id="mu-mermaid-42-node"');
        expect(rewritten).toContain('url(#mu-mermaid-42-shadow)');
        expect(rewritten).toContain('href="#mu-mermaid-42-def"');
    });
});
