// @vitest-environment happy-dom

import type Format from '../format';
import { afterEach, expect, it, vi } from 'vitest';
import { bootMuya, useMuyaHarness } from '../../../__tests__/muyaHarness';
import { getNodeAndOffset } from '../../../selection/dom';

afterEach(() => vi.restoreAllMocks());
useMuyaHarness();

function moveNativeCaret(block: Format, offset: number) {
    const point = getNodeAndOffset(block.domNode!, offset);
    document.getSelection()!.collapse(point.node, point.offset);
    block.muya.editor.selection.syncTextSelection();
}

it('still detects a token exit after reading the current native selection', () => {
    const muya = bootMuya('**hello**bar\n');
    const block = muya.editor.scrollPage!.firstContentInDescendant()! as Format;
    block.setCursor(6, 6, true);
    moveNativeCaret(block, 12);
    const state = muya.getSelectionState();
    expect(state?.kind).toBe('text');
    if (state?.kind === 'text')
        expect(state.anchor.offset).toBe(12);

    vi.spyOn(block.domNode!, 'querySelector').mockImplementation(() => {
        throw new Error('Render decisions must not inspect the DOM');
    });
    expect(block.checkNeedRender()).toBe(true);
});

it('repaints on keyup after native synchronization and then advances the applied endpoints', () => {
    const muya = bootMuya('**hello**bar\n');
    const block = muya.editor.scrollPage!.firstContentInDescendant()! as Format;
    block.setCursor(6, 6, true);
    moveNativeCaret(block, 12);
    const update = vi.spyOn(block, 'update');

    block.keyupHandler();

    expect(update).toHaveBeenCalledTimes(1);
    expect(block.checkNeedRender()).toBe(false);
});

it('does not repaint a plain-text caret movement', () => {
    const muya = bootMuya('hello world\n');
    const block = muya.editor.scrollPage!.firstContentInDescendant()! as Format;
    block.setCursor(6, 6, true);
    moveNativeCaret(block, 11);
    const update = vi.spyOn(block, 'update');

    block.keyupHandler();

    expect(update).not.toHaveBeenCalled();
    expect(block.getCursor()?.anchor.offset).toBe(11);
});

it('keeps a rendered heading caret across keyups until the marker or selection changes', () => {
    const muya = bootMuya('# Title\n');
    const block = muya.editor.scrollPage!.firstContentInDescendant()! as Format;
    block.setCursor(1, 1, true);
    const update = vi.spyOn(block, 'update');

    block.keyupHandler();
    block.keyupHandler();
    expect(update).not.toHaveBeenCalled();

    const marker = block.domNode!.firstChild!;
    marker.replaceWith(marker.cloneNode(true));
    moveNativeCaret(block, 1);
    block.keyupHandler();
    expect(update).toHaveBeenCalledTimes(1);

    moveNativeCaret(block, block.text.length);
    block.keyupHandler();
    expect(update).toHaveBeenCalledTimes(2);
    expect(block.domNode!.querySelector('.mu-hide')?.textContent).toBe('#');
});

it.each([
    ['plain text', false, false],
    ['inside $x$ now', true, false],
    ['inside \\(x\\) now', true, false],
    ['inside `x` now', false, true],
    ['inside `$x$` now', false, true],
] as const)('uses the inline context at the insertion point in %s', (text, math, code) => {
    const muya = bootMuya('plain\n');
    muya.options.texMathSingleBackslash = true;
    const block = muya.editor.scrollPage!.firstContentInDescendant()! as Format;
    const pair = vi.spyOn(block, 'autoPair');
    block.domNode!.textContent = text;
    moveNativeCaret(block, text.indexOf('x') + 1);

    block.inputHandler(new InputEvent('input', { inputType: 'insertText', data: 'x' }));

    expect(pair.mock.calls[0].slice(4, 6)).toEqual([math, code]);
});
