// @vitest-environment happy-dom
import type { Muya } from '../../muya';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { columnTracks } from '../../utils/richBlocks';
import { columnSeparator } from '../columnResize';

function setup(initial = [1, 1], index = 0) {
    const editor = { isEditable: true, i18n: { t: (text: string) => text }, hideAllFloatTools: vi.fn() };
    const root = document.createElement('div');
    root.style.gridTemplateColumns = columnTracks(initial);
    root.style.columnGap = '40px';
    root.getBoundingClientRect = () => new DOMRect(0, 0, 800 + (initial.length - 1) * 40, 200);
    const commit = vi.fn<(widths: number[]) => void>();
    const handle = columnSeparator(editor as unknown as Muya, root, index, initial, commit);
    root.append(handle);
    document.body.append(root);
    const pointer = (type: string, clientX: number, pointerId = 1) => {
        handle.dispatchEvent(new PointerEvent(type, { clientX, pointerId, bubbles: true, cancelable: true }));
    };
    const key = (key: string, shiftKey = false) => {
        handle.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true }));
    };
    return { editor, root, handle, commit, pointer, key };
}

afterEach(() => {
    document.body.replaceChildren();
});

describe('column separator', () => {
    it('previews the adjacent tracks, discounts gaps, and commits only on release', () => {
        const { root, handle, commit, pointer } = setup([2, 1, 1], 1);
        expect(handle.getAttribute('role')).toBe('separator');
        pointer('pointerdown', 650);
        expect(document.activeElement).toBe(handle);
        pointer('pointermove', 750);
        expect(root.style.gridTemplateColumns).toBe(columnTracks([4, 3, 1]));
        expect(handle.querySelector('.mu-column-ratio')?.textContent).toBe('3 : 1');
        expect(handle.getAttribute('aria-valuenow')).toBe('75');
        pointer('pointerup', 650, 2);
        expect(commit).not.toHaveBeenCalled();
        pointer('pointerup', 750);
        pointer('lostpointercapture', 750);
        expect(commit).toHaveBeenCalledExactlyOnceWith([4, 3, 1]);
        expect(handle.classList.contains('mu-column-dragging')).toBe(false);
    });

    it.each(['Escape', 'pointercancel', 'lostpointercapture'])('cancels on %s without touching Markdown', (action) => {
        const { root, commit, pointer, key } = setup();
        pointer('pointerdown', 300);
        pointer('pointermove', 500);
        if (action === 'Escape')
            key(action);
        else
            pointer(action, 500);
        pointer('pointerup', 500);
        expect(root.style.gridTemplateColumns).toBe(columnTracks([1, 1]));
        expect(commit).not.toHaveBeenCalled();
    });

    it('keeps a near-even drag readable and uses integer percentages between simple ratios', () => {
        const near = setup([2, 1]);
        near.pointer('pointerdown', 533);
        near.pointer('pointerup', 401);
        expect(near.commit).toHaveBeenCalledExactlyOnceWith([1, 1]);
        const offset = setup();
        offset.pointer('pointerdown', 400);
        offset.pointer('pointerup', 409);
        expect(offset.commit).toHaveBeenCalledExactlyOnceWith([51, 49]);
    });

    it('supports keyboard steps and bounds, with a double-click to balance the pair', () => {
        const { commit, key } = setup();
        key('ArrowRight');
        expect(commit).toHaveBeenLastCalledWith([13, 12]);
        key('ArrowLeft', true);
        expect(commit).toHaveBeenLastCalledWith([2, 3]);
        key('Home');
        expect(commit).toHaveBeenLastCalledWith([3, 22]);
        key('End');
        expect(commit).toHaveBeenLastCalledWith([22, 3]);
        const other = setup([1, 1, 3, 1], 1);
        other.handle.dispatchEvent(new MouseEvent('dblclick'));
        expect(other.commit).toHaveBeenCalledExactlyOnceWith([1, 2, 2, 1]);
    });

    it('keeps manually authored narrow pairs adjustable and produces valid integer ratios', () => {
        const small = setup([12, 14, 74]);
        small.handle.dispatchEvent(new MouseEvent('dblclick'));
        expect(small.commit).toHaveBeenCalledExactlyOnceWith([13, 13, 74]);
        const large = setup([9999, 7001, 3000]);
        large.key('ArrowRight');
        const widths = large.commit.mock.calls[0][0];
        const sum = widths.reduce((a, b) => a + b);
        expect(widths.every(width => Number.isInteger(width) && width <= 10000 && width * 100 >= 12 * sum)).toBe(true);
    });

    it('ignores clicks, read-only transitions, and obsolete controls', () => {
        const { commit, pointer, editor, key, handle } = setup();
        pointer('pointerdown', 100);
        pointer('pointerup', 100);
        pointer('pointerdown', 100);
        pointer('pointermove', 200);
        editor.isEditable = false;
        pointer('pointerup', 200);
        key('ArrowRight');
        editor.isEditable = true;
        handle.remove();
        key('ArrowLeft');
        expect(commit).not.toHaveBeenCalled();
    });
});
