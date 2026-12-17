// @vitest-environment happy-dom

import type Table from '../../block/gfm/table';
import type TableBodyCell from '../../block/gfm/table/cell';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Muya } from '../../muya';

// Coverage for the restored cross-cell table selection (Phase G). Dragging a
// rectangle of table cells highlights them and makes copy/cut operate on just
// that sub-range (legacy `tableSelectCellsCtrl`). These tests drive the
// `TableRectSelection` controller through real DOM mouse events and the
// `Clipboard` through a synthetic `copy`/`cut` event so the whole path —
// selection -> highlight -> clipboard payload / in-place clear — is exercised.

const bootedHosts: HTMLElement[] = [];
let hadVersion = false;
let originalVersion: string | undefined;

beforeEach(() => {
    hadVersion = 'MUYA_VERSION' in window;
    originalVersion = window.MUYA_VERSION;
    window.MUYA_VERSION = 'test';
});

afterEach(() => {
    while (bootedHosts.length) {
        const host = bootedHosts.pop()!;
        host.remove();
    }
    if (hadVersion)
        window.MUYA_VERSION = originalVersion as string;
    else
        delete (window as Partial<Window>).MUYA_VERSION;
});

const TABLE_MD = [
    '| a1 | b1 | c1 |',
    '| --- | --- | --- |',
    '| a2 | b2 | c2 |',
    '| a3 | b3 | c3 |',
    '',
].join('\n');

function bootMuya(markdown: string): Muya {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const muya = new Muya(host, { markdown } as ConstructorParameters<typeof Muya>[1]);
    muya.init();
    bootedHosts.push(muya.domNode);
    return muya;
}

function firstTable(muya: Muya): Table {
    return muya.editor.scrollPage!.firstContentInDescendant()!.closestBlock('table') as Table;
}

function cellDom(table: Table, row: number, column: number): HTMLElement {
    const cell = table.cellAt(row, column) as TableBodyCell;
    // Fire the event from the editable content node so `closest('td...')`
    // resolves to the cell exactly like a real pointer would.
    return (cell.firstChild as { domNode: HTMLElement }).domNode;
}

function fireMouse(node: HTMLElement, type: string): void {
    const event = new MouseEvent(type, { bubbles: true, button: 0 });
    // happy-dom's MouseEvent omits the `x`/`y` accessors that `isMouseEvent`
    // (`'x' in event`) keys off; define them so the controller treats the
    // synthetic event like a real pointer event (real browsers and the e2e
    // expose `x` natively).
    if (!('x' in event))
        Object.defineProperty(event, 'x', { value: 0, configurable: true });

    node.dispatchEvent(event);
}

function dragSelect(table: Table, r1: number, c1: number, r2: number, c2: number): void {
    fireMouse(cellDom(table, r1, c1), 'mousedown');
    fireMouse(cellDom(table, r2, c2), 'mousemove');
    fireMouse(cellDom(table, r2, c2), 'mouseup');
}

function selectedCount(table: Table): number {
    return table.domNode!.querySelectorAll('.mu-table-cell-selected').length;
}

function dispatchCopy(muya: Muya, type: 'copy' | 'cut') {
    const store = new Map<string, string>();
    const clipboardData = {
        setData: (fmt: string, value: string) => store.set(fmt, value),
        getData: (fmt: string) => store.get(fmt) ?? '',
    };
    const event = new Event(type, { bubbles: true, cancelable: true }) as Event & {
        clipboardData: typeof clipboardData;
    };
    event.clipboardData = clipboardData;
    muya.domNode.dispatchEvent(event);
    return store;
}

describe('merged table cells', () => {
    it('merges a reverse drag, copies the span and restores hidden text on split and undo', () => {
        const muya = bootMuya(TABLE_MD);
        const controller = muya.editor.selection.table;
        const table = firstTable(muya);
        dragSelect(table, 2, 2, 1, 1);
        expect(controller.cellAction(cellDom(table, 0, 0))).toBeUndefined();
        const action = controller.cellAction(cellDom(table, 1, 2));
        expect(action?.type).toBe('mergeCells');
        action!.run();
        expect(muya.getMarkdown()).toContain('merge="B2:C3"');
        const merged = firstTable(muya);
        expect(merged.domNode!.querySelectorAll('td[hidden]')).toHaveLength(3);
        expect(merged.domNode!.querySelector('td[colspan="2"][rowspan="2"]')?.textContent).toContain('b2');
        expect(controller.getStateForCopy()?.merges).toEqual([{ startRow: 0, endRow: 1, startColumn: 0, endColumn: 1 }]);
        controller.clear();
        const split = controller.cellAction(cellDom(merged, 1, 1));
        expect(split?.type).toBe('splitCells');
        split!.run();
        expect(muya.getMarkdown()).not.toContain('table-layout');
        expect(firstTable(muya).cellAt(2, 2)?.getState().text).toBe('c3');
        muya.undo();
        expect(muya.getMarkdown()).toContain('merge="B2:C3"');
        muya.redo();
        expect(firstTable(muya).domNode!.querySelectorAll('[hidden]')).toHaveLength(0);
    });

    it('expands selection across intersecting spans and splits only the selected ones', () => {
        const muya = bootMuya(`<!-- table-layout: merge="A1:B1,A2:A3,B2:C2" -->\n\n${TABLE_MD}`);
        const table = firstTable(muya);
        dragSelect(table, 2, 1, 1, 0);
        expect(selectedCount(table)).toBe(6);
        const controller = muya.editor.selection.table;
        const action = controller.cellAction(cellDom(table, 1, 0));
        expect(action?.type).toBe('splitCells');
        action!.run();
        expect(muya.getMarkdown()).toContain('merge="A1:B1"');
    });

    it('keeps a span intact on move and removes it when reduced to one cell', () => {
        const muya = bootMuya(`<!-- table-layout: merge="B2:C2" -->\n\n${TABLE_MD}`);
        firstTable(muya).move('column', 1, 0);
        expect(muya.getMarkdown()).toContain('merge="B2:C2"');
        firstTable(muya).move('column', 0, 2);
        firstTable(muya).move('row', 1, 2);
        expect(muya.getMarkdown()).toContain('merge="A3:B3"');
        firstTable(muya).removeColumn(0);
        muya.flush();
        expect(muya.getMarkdown()).not.toContain('table-layout');
        expect(firstTable(muya).cellAt(2, 0)?.getState().text).toBe('c2');
        expect(firstTable(muya).domNode!.querySelector('[hidden]')).toBeNull();
        muya.undo();
        expect(firstTable(muya).domNode!.querySelector('td[colspan="2"]')?.textContent).toContain('b2');
    });

    it('adjusts the spans in one transaction when inserting and deleting rows and columns', () => {
        const muya = bootMuya(`<!-- table-layout: merge="B2:C3" -->\n\n${TABLE_MD}`);
        const table = firstTable(muya);
        muya.transact(() => {
            table.insertRow(2);
            table.insertColumn(1);
        });
        expect(muya.getMarkdown()).toContain('merge="C2:D4"');
        expect(table.domNode!.querySelectorAll('[hidden]')).toHaveLength(5);
        muya.transact(() => {
            table.removeRow(1);
            table.removeColumn(3);
        });
        expect(muya.getMarkdown()).toContain('merge="C2:C3"');
        muya.undo();
        expect(muya.getMarkdown()).toContain('merge="C2:D4"');
        expect(firstTable(muya).domNode!.querySelectorAll('[hidden]')).toHaveLength(5);
        muya.undo();
        expect(muya.getMarkdown()).toContain('merge="B2:C3"');
        muya.redo();
        expect(firstTable(muya).cellAt(3, 3)?.getState().text).toBe('c3');
    });

    it('marks only merged anchors reaching the last column across column edits', () => {
        const muya = bootMuya(`<!-- table-layout: merge="A1:C1" -->\n\n${TABLE_MD}`);
        const table = firstTable(muya);
        expect(table.cellAt(0, 0)!.domNode!.classList.contains('mu-table-cell-last-column')).toBe(true);

        table.insertColumn(3);
        expect(table.cellAt(0, 0)!.domNode!.classList.contains('mu-table-cell-last-column')).toBe(false);

        table.removeColumn(3);
        expect(table.cellAt(0, 0)!.domNode!.classList.contains('mu-table-cell-last-column')).toBe(true);

        const action = muya.editor.selection.table.cellAction(cellDom(table, 0, 0));
        expect(action?.type).toBe('splitCells');
        action!.run();
        expect(firstTable(muya).domNode!.querySelector('.mu-table-cell-last-column')).toBeNull();
    });
});

describe('cross-cell table selection — highlight', () => {
    it('highlights the dragged rectangle of cells', () => {
        const muya = bootMuya(TABLE_MD);
        const table = firstTable(muya);
        dragSelect(table, 0, 0, 1, 1); // 2x2 rectangle => 4 cells
        expect(selectedCount(table)).toBe(4);
        expect(muya.editor.selection.table.hasSelection).toBe(true);
    });

    it('keeps the table selection exclusive of any text selection', () => {
        const muya = bootMuya(TABLE_MD);
        const table = firstTable(muya);
        dragSelect(table, 0, 0, 1, 1);
        // The rectangle is the only selection: no model-level text caret and
        // no native range survive alongside it.
        expect(muya.editor.selection.table.hasSelection).toBe(true);
        expect(muya.editor.activeContentBlock).toBe(null);
        expect(document.getSelection()?.rangeCount).toBe(0);
    });

    it('does not start a selection when the pointer stays in one cell', () => {
        const muya = bootMuya(TABLE_MD);
        const table = firstTable(muya);
        fireMouse(cellDom(table, 0, 0), 'mousedown');
        fireMouse(cellDom(table, 0, 0), 'mouseup');
        expect(selectedCount(table)).toBe(0);
        expect(muya.editor.selection.table.hasSelection).toBe(false);
    });

    it('clears the previous selection on a new mousedown', () => {
        const muya = bootMuya(TABLE_MD);
        const table = firstTable(muya);
        dragSelect(table, 0, 0, 1, 1);
        expect(selectedCount(table)).toBe(4);
        fireMouse(cellDom(table, 2, 2), 'mousedown');
        expect(selectedCount(table)).toBe(0);
    });

    it('cancels the selection when the pointer is released outside the table', () => {
        const muya = bootMuya(TABLE_MD);
        const table = firstTable(muya);
        // Start a drag inside the table, then move/release outside it.
        fireMouse(cellDom(table, 0, 0), 'mousedown');
        fireMouse(cellDom(table, 0, 1), 'mousemove'); // selection arms + highlights
        expect(selectedCount(table)).toBeGreaterThan(0);
        fireMouse(muya.domNode, 'mousemove'); // pointer leaves the table
        fireMouse(muya.domNode, 'mouseup'); // released outside
        expect(selectedCount(table)).toBe(0);
        expect(muya.editor.selection.table.hasSelection).toBe(false);
    });
});

describe('cross-cell table selection — copy', () => {
    it('copies a multi-cell rectangle as GFM table markdown', () => {
        const muya = bootMuya(TABLE_MD);
        const table = firstTable(muya);
        dragSelect(table, 0, 0, 1, 1);

        const store = dispatchCopy(muya, 'copy');
        const text = store.get('text/plain')!;
        // a1/b1 header row + a2/b2 body row, serialised as a table.
        expect(text).toContain('a1');
        expect(text).toContain('b1');
        expect(text).toContain('a2');
        expect(text).toContain('b2');
        expect(text).not.toContain('c1'); // the un-selected column is excluded
        expect(text).not.toContain('a3'); // the un-selected row is excluded
        expect(text).toMatch(/\|\s*-+/);
    });

    it('copies a single selected cell as plain text (no table, no html)', () => {
        const muya = bootMuya(TABLE_MD);
        const table = firstTable(muya);
        // A genuine 1x1 selection: start the drag on a2, move onto a neighbour
        // (so selecting begins), then shrink the focus back to the anchor cell.
        fireMouse(cellDom(table, 1, 0), 'mousedown');
        fireMouse(cellDom(table, 1, 1), 'mousemove'); // starts selecting
        fireMouse(cellDom(table, 1, 0), 'mousemove'); // shrink back to anchor
        fireMouse(cellDom(table, 1, 0), 'mouseup');

        const store = dispatchCopy(muya, 'copy');
        expect(store.get('text/plain')).toBe('a2');
        expect(store.get('text/html')).toBe('');
    });
});

describe('cross-cell table selection — cut', () => {
    it('empties only the selected cells, leaving the rest intact', async () => {
        const muya = bootMuya(TABLE_MD);
        const table = firstTable(muya);
        dragSelect(table, 0, 0, 1, 1);

        dispatchCopy(muya, 'cut');

        await vi.waitFor(() => {
            const md = muya.getMarkdown();
            expect(md).not.toMatch(/\ba1\b/);
            expect(md).not.toMatch(/\bb2\b/);
            expect(md).toContain('c1');
            expect(md).toContain('a3');
        });
        expect(muya.editor.selection.table.hasSelection).toBe(false);
    });
});
