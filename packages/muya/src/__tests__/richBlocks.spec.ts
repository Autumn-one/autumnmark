// @vitest-environment happy-dom
import type Parent from '../block/base/parent';
import { afterEach, describe, expect, it } from 'vitest';
import { replaceBlockByLabel } from '../block/blockTransforms';
import { Muya } from '../muya';
import { progressValue, richBlockMarker } from '../utils/richBlocks';

const source = `${['<!-- timeline -->', '### One', 'Early', '### Two', 'Late', '<!-- /timeline -->'].join('\n\n')}\n`;
const instances: Muya[] = [];
const steps = source.replaceAll('timeline', 'steps');

function boot(markdown = source) {
    window.MUYA_VERSION = 'test';
    const host = document.createElement('div');
    document.body.append(host);
    const muya = new Muya(host, { markdown });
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

describe('task progress', () => {
    const progress = (body: string) => `<!-- progress -->\n\n${body}\n\n<!-- /progress -->\n`;

    it.each([
        ['fold', 'fold-block', '<!-- fold open -->\n\n### Outer', '.mu-fold-block-toggle'],
        ['tabs', 'content-tabs', '<!-- tabs -->\n\n#### | Outer', '.mu-content-tabs-bar'],
    ])('inserts /%s after progress while keeping it inside the outer container', (kind, label, outer, selector) => {
        const tasks = '- [x] First\n- [ ] Last';
        const initial = `${outer}\n\n${progress(`${tasks}\n\n/${kind}`)}\n<!-- /${kind} -->\n`;
        const muya = boot(initial);
        const block = muya.editor.scrollPage!.find(4) as Parent;
        expect(block.firstContentInDescendant()?.text).toBe(`/${kind}`);
        replaceBlockByLabel({ muya, block, label });
        const inserted = muya.getMarkdown();
        expect(inserted).toContain(`${progress(tasks)}\n<!-- ${kind} -->`);
        expect(inserted.endsWith(`<!-- /${kind} -->\n\n<!-- /${kind} -->\n`)).toBe(true);
        expect(muya.domNode.querySelectorAll(selector)).toHaveLength(2);
        expect(muya.domNode.querySelector('.mu-progress-count')?.textContent).toBe('1 / 2');
        muya.undo();
        expect(muya.getMarkdown()).toBe(initial);
        muya.redo();
        expect(muya.getMarkdown()).toBe(inserted);
        expect(muya.domNode.querySelectorAll(selector)).toHaveLength(2);
    });

    it('counts real nested tasks without counting raw text, code, or adjacent lists', () => {
        const body = '- [x] A\n  - [ ] B\n  - [x] C\n\n~~~md\n- [x] Ignore\n~~~\n\n`- [ ]`';
        const muya = boot(`- [x] Before\n\n${progress(body)}\n- [ ] After\n`);
        const initial = muya.getMarkdown();
        const meter = muya.domNode.querySelector('progress')!;
        expect([meter.value, meter.max]).toEqual([2, 3]);
        expect(muya.domNode.querySelector('.mu-progress-percent')?.textContent).toBe('67%');
        click(muya, '.mu-rich-source');
        expect(meter.parentElement?.hidden).toBe(true);
        click(muya, '.mu-rich-source');
        expect(meter.parentElement?.hidden).toBe(false);
        expect(muya.getMarkdown()).toBe(initial);
        expect(muya.getHistory().stack.undo).toHaveLength(0);
    });

    it('can close the source of an empty group without placing the caret in its closing marker', () => {
        const muya = boot('<!-- progress -->\n\n<!-- /progress -->\n');
        const first = (muya.editor.scrollPage!.find(0) as Parent).firstContentInDescendant()!;
        first.setCursor(4, 4, true);
        click(muya, '.mu-rich-source');
        expect(muya.domNode.querySelector('.mu-block-source-open')).toBeNull();
        expect(muya.domNode.querySelector('.mu-progress-count')?.textContent).toBe('0 / 0');
    });

    it('distinguishes empty lists, completed lists, and missing boundaries', () => {
        const muya = boot(`${progress('No tasks yet.')}\n${progress('- [x] All done')}\n<!-- progress -->\n\n- [x] Missing end`);
        const summaries = muya.domNode.querySelectorAll('.mu-progress-summary');
        expect(summaries).toHaveLength(2);
        expect(summaries[0].querySelector('progress')?.value).toBe(0);
        expect(summaries[0].querySelector('.mu-progress-count')?.textContent).toBe('0 / 0');
        expect(summaries[0].classList.contains('mu-progress-complete')).toBe(false);
        expect(summaries[1].classList.contains('mu-progress-complete')).toBe(true);
        expect([progressValue(0, 0), progressValue(1, 301), progressValue(300, 301), progressValue(301, 301)]).toEqual([0, 1, 99, 100]);
    });
});

describe('step guides', () => {
    it('toggles steps independently of task lists and keeps completion out of undo and Markdown', () => {
        const markdown = steps.replace('Late', '- [x] Done');
        const muya = boot(markdown);
        const count = () => muya.domNode.querySelector('.mu-steps-count')?.textContent;
        const buttons = muya.domNode.querySelectorAll<HTMLButtonElement>('.mu-step-toggle');
        expect([...buttons].map(button => button.dataset.step)).toEqual(['1', '2']);
        expect(count()).toBe('1 / 2');
        expect(buttons[1].getAttribute('aria-pressed')).toBe('true');
        buttons[0].click();
        expect(count()).toBe('2 / 2');
        click(muya, '.mu-rich-source');
        expect(muya.domNode.querySelector('.mu-step-toggle, .mu-step-done')).toBeNull();
        click(muya, '.mu-rich-source');
        expect(count()).toBe('2 / 2');
        muya.setReadOnly(true);
        buttons[1].click();
        expect(count()).toBe('1 / 2');
        expect(muya.domNode.querySelector<HTMLInputElement>('li input')?.checked).toBe(true);
        expect(muya.getMarkdown()).toBe(markdown);
        expect(muya.getHistory().stack.undo).toHaveLength(0);
    });

    it('isolates multiple guides and does not decorate overlapping or incomplete steps', () => {
        const muya = boot(`${steps}\n${steps}`);
        click(muya, '.mu-step-toggle');
        const counts = () => [...muya.domNode.querySelectorAll('.mu-steps-count')].map(node => node.textContent);
        expect(counts()).toEqual(['1 / 2', '0 / 2']);
        muya.setContent(steps.replace('Early', source));
        expect(counts()).toEqual([]);
        muya.setContent(steps.replace('<!-- /steps -->', ''));
        expect(counts()).toEqual([]);
    });

    it('retains reading choices with the right tab and removes obsolete buttons', () => {
        const muya = boot(steps);
        const first = { id: 'one', context: { id: 'one' }, markdown: steps, readOnly: false };
        const second = { id: 'two', context: { id: 'two' }, markdown: steps, readOnly: true };
        muya.bindActiveDocument(first.id, steps, first.context);
        click(muya, '.mu-step-toggle');
        muya.prewarmDocument(second);
        muya.activateDocument(second);
        expect(muya.domNode.querySelector('.mu-step-done')).toBeNull();
        muya.activateDocument(first);
        expect(muya.domNode.querySelectorAll('.mu-step-done')).toHaveLength(1);
        expect(muya.getTOC().map(item => item.content)).toEqual(['One', 'Two']);
        muya.setContent(source);
        expect(muya.domNode.querySelector('.mu-step-toggle, .mu-step-done')).toBeNull();
    });
});

describe('timeline', () => {
    it('ignores unknown fields without turning extra text, malformed fields or closing options into controls', () => {
        expect(richBlockMarker(' <!-- timeline title="Hello world" layout=alternate -->\r\n')?.options).toEqual({ layout: 'alternate' });
        for (const bad of ['<!-- timeline -->tail', '<!-- timeline --> <!-- /timeline -->', '<!-- /timeline layout=x -->', '<!-- timeline layout=" -->', '<!-- constructor -->'])
            expect(richBlockMarker(bad)).toBeUndefined();
    });

    it.each([
        source.replace('<!-- /timeline -->', ''),
        source.replace('### Two', '#### Two'),
        source.replace('Early', '<!-- fold -->'),
        source.replace('Early', '<!-- timeline -->\n\n<!-- /timeline -->'),
        source.replace('### One', 'Plain text'),
        ['\x60\x60\x60md', source, '\x60\x60\x60'].join('\n'),
    ])('leaves incomplete or ambiguous inputs alone (%#)', (markdown) => {
        const muya = boot(markdown);
        expect(muya.domNode.querySelector('.mu-rich-marker, .mu-rich-bar')).toBeNull();
    });

    it('keeps real headings in the outline and restores ordinary document blocks in source mode', () => {
        const muya = boot();
        expect(muya.domNode.querySelectorAll('h3.mu-timeline-heading')).toHaveLength(2);
        expect(muya.getTOC().map(item => item.content)).toEqual(['One', 'Two']);
        click(muya, '.mu-rich-layout');
        expect(muya.domNode.querySelectorAll('.mu-timeline-left')).toHaveLength(2);
        click(muya, '.mu-rich-source');
        expect(muya.domNode.querySelectorAll('.mu-block-source-open')).toHaveLength(2);
        expect(muya.domNode.querySelector('.mu-timeline-item')).toBeNull();
        muya.setReadOnly(true);
        click(muya, '.mu-rich-source');
        expect(muya.domNode.querySelector('.mu-block-source-open')).toBeNull();
        expect(muya.domNode.querySelectorAll('.mu-timeline-right')).toHaveLength(2);
        expect(muya.getMarkdown()).toBe(source);
        expect(muya.getHistory().stack.undo).toHaveLength(0);
    });

    it('reveals a hidden comment on navigation and drops stale controls on replace', () => {
        const muya = boot();
        const first = (muya.editor.scrollPage!.find(0) as Parent).firstContentInDescendant()!;
        expect(muya.editor.richBlocks.isHidden(first)).toBe(true);
        first.setCursor(4, 4, true);
        expect(muya.editor.richBlocks.isHidden(first)).toBe(false);
        muya.setContent('Plain text');
        expect(muya.domNode.querySelector('.mu-rich-bar, .mu-timeline-item')).toBeNull();
    });

    it('restores a backwards document selection without opening markers or closing manually opened source', () => {
        const muya = boot(`${source}\n${steps}`);
        click(muya, '.mu-rich-bar[data-kind="steps"] .mu-rich-source');
        expect(muya.setCursorByOffset({ anchor: 'end', focus: 'start' })).toBe(true);
        expect(muya.domNode.querySelectorAll('.mu-block-source-open')).toHaveLength(2);
        expect(muya.domNode.querySelectorAll('.mu-timeline-heading')).toHaveLength(2);
        expect(muya.getSelectedMarkdown()).toBe(muya.getMarkdown());
        expect(muya.getHistory().stack.undo).toHaveLength(0);
    });

    it('still exposes a marker when a range starts inside its source text', () => {
        const muya = boot();
        expect(muya.setCursorByOffset({ anchor: { line: 0, ch: 5 }, focus: 'end' })).toBe(true);
        expect(muya.domNode.querySelectorAll('.mu-block-source-open')).toHaveLength(2);
        expect(muya.getMarkdown()).toBe(source);
    });

    it('restores a viewport caret at visible document edges but still reaches a position inside a comment', () => {
        const muya = boot();
        const start = { line: 0, ch: 0 };
        expect(muya.setCursorByOffset({ anchor: start, focus: start }, { preventScroll: true })).toBe(true);
        expect(muya.editor.selection.getTextSelection()?.anchor.block.text).toBe('### One');
        expect(muya.setCursorByOffset({ anchor: 'end', focus: 'end' })).toBe(true);
        expect(muya.editor.selection.getTextSelection()?.anchor.block.text).toBe('Late');
        expect(muya.domNode.querySelector('.mu-block-source-open')).toBeNull();
        const inside = { line: 0, ch: 5 };
        expect(muya.setCursorByOffset({ anchor: inside, focus: inside })).toBe(true);
        expect(muya.domNode.querySelectorAll('.mu-block-source-open')).toHaveLength(2);
    });

    it('owns view choices per page, including detached tab preparation', () => {
        const one = { id: 'one', context: { id: 'one' }, markdown: source, readOnly: false };
        const two = { id: 'two', context: { id: 'two' }, markdown: source, readOnly: true };
        const muya = boot();
        muya.bindActiveDocument(one.id, one.markdown, one.context);
        click(muya, '.mu-rich-layout');
        muya.prewarmDocument(two);
        const activated = muya.activateDocument(two);
        expect(activated.hotHit).toBe(true);
        expect(muya.domNode.querySelectorAll('.mu-rich-bar')).toHaveLength(1);
        expect(muya.domNode.querySelector('.mu-timeline-right')).toBeNull();
        muya.activateDocument(one);
        expect(muya.domNode.querySelectorAll('.mu-timeline-right')).toHaveLength(2);
        expect(muya.domNode.querySelectorAll('.mu-rich-bar')).toHaveLength(1);
    });
});
