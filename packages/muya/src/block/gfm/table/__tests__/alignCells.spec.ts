// @vitest-environment happy-dom

import type Table from '../index';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Muya } from '../../../../muya';
import { InlineFormatToolbar } from '../../../../ui/inlineFormatToolbar';
import { TableColumnToolbar } from '../../../../ui/tableColumnToolbar';
import { TableSelectionToolbar } from '../../../../ui/tableSelectionToolbar';

const bootedEditors: Muya[] = [];
let originalVersion: string | undefined;
let hadVersion = false;

beforeEach(() => {
    hadVersion = 'MUYA_VERSION' in window;
    originalVersion = window.MUYA_VERSION;
    window.MUYA_VERSION = 'test';
});

afterEach(() => {
    while (bootedEditors.length) {
        const muya = bootedEditors.pop()!;
        muya.destroy();
        muya.domNode.remove();
    }
    document.getSelection()?.removeAllRanges();
    if (hadVersion)
        window.MUYA_VERSION = originalVersion as string;
    else
        delete (window as Partial<Window>).MUYA_VERSION;
});

function bootMuya(markdown: string, plugins = false): Muya {
    const host = document.createElement('div');
    document.body.appendChild(host);
    if (plugins) {
        Muya.use(TableColumnToolbar);
        Muya.use(TableSelectionToolbar);
        Muya.use(InlineFormatToolbar);
    }
    const muya = new Muya(host, { markdown } as ConstructorParameters<typeof Muya>[1]);
    muya.init();
    bootedEditors.push(muya);
    return muya;
}

function firstTable(muya: Muya): Table {
    return muya.editor.scrollPage!.firstContentInDescendant()!.closestBlock('table') as Table;
}

const GRID_MD = [
    '| A | B | C |',
    '| :--- | :---: | ---: |',
    '| a1 | b1 | c1 |',
    '| a2 | b2 | c2 |',
    '',
].join('\n');

describe('table per-cell and multi-cell alignment', () => {
    it('aligns a single header cell without altering the column default delimiter', () => {
        const muya = bootMuya(GRID_MD);
        const table = firstTable(muya);

        table.alignCells({ startRow: 0, endRow: 0, startColumn: 0, endColumn: 0 }, 'center');
        muya.flush();

        expect(table.cellAt(0, 0)!.align).toBe('center');
        expect(table.cellAt(1, 0)!.align).toBe('left');
        expect(table.columnAlignmentState(0)).toEqual({
            align: 'mixed',
            defaultAlign: 'left',
            hasOverrides: true,
        });

        const saved = muya.getMarkdown();
        expect(saved).toContain('<!-- table-layout: cell-aligns="r1c1:center" -->');
        expect(saved).toMatch(/\|\s*:-{3,}\s*\|\s*:-{3,}:\s*\|\s*-{3,}:\s*\|/);
    });

    it('aligns a rectangular selection as a compressed range and supports single-step undo/redo', () => {
        const muya = bootMuya(GRID_MD);
        const table = firstTable(muya);

        table.alignCells({ startRow: 1, endRow: 2, startColumn: 1, endColumn: 2 }, 'left');
        muya.flush();

        expect(muya.getMarkdown()).toContain('<!-- table-layout: cell-aligns="r2c2-r3c3:left" -->');
        expect(table.cellAt(1, 1)!.domNode!.dataset.align).toBe('left');
        expect(table.cellAt(2, 2)!.domNode!.dataset.align).toBe('left');
        expect(table.cellAt(0, 1)!.align).toBe('center');

        muya.undo();
        expect(muya.getMarkdown()).not.toContain('table-layout');
        expect(firstTable(muya).cellAt(1, 1)!.align).toBe('center');
        expect(firstTable(muya).cellAt(2, 2)!.align).toBe('right');

        muya.redo();
        expect(muya.getMarkdown()).toContain('<!-- table-layout: cell-aligns="r2c2-r3c3:left" -->');
    });

    it('toggles alignment to none when called twice with the same value and resets to column defaults', () => {
        const muya = bootMuya(GRID_MD);
        const table = firstTable(muya);
        const range = { startRow: 1, endRow: 1, startColumn: 2, endColumn: 2 };

        table.alignCells(range, 'center');
        muya.flush();
        expect(table.cellAt(1, 2)!.align).toBe('center');

        table.alignCells(range, 'center');
        muya.flush();
        expect(table.cellAt(1, 2)!.align).toBe('none');
        expect(muya.getMarkdown()).toContain('cell-aligns="r2c3:none"');

        table.resetCellsAlign(range);
        muya.flush();
        expect(table.cellAt(1, 2)!.align).toBe('right');
        expect(muya.getMarkdown()).not.toContain('table-layout');
    });

    it('unifies a mixed column and clears its overrides on alignColumn', () => {
        const muya = bootMuya(GRID_MD);
        const table = firstTable(muya);

        table.alignCells({ startRow: 0, endRow: 0, startColumn: 1, endColumn: 1 }, 'left');
        muya.flush();
        expect(table.columnAlignmentState(1).align).toBe('mixed');

        table.alignColumn(1, 'left');
        muya.flush();
        expect(table.columnAlignmentState(1)).toEqual({
            align: 'left',
            defaultAlign: 'left',
            hasOverrides: false,
        });
        expect(muya.getMarkdown()).not.toContain('table-layout');
    });

    it('inherits column default alignment (not header overrides) on insertRow and tracks column/row edits', () => {
        const muya = bootMuya(GRID_MD);
        const table = firstTable(muya);

        table.alignCells({ startRow: 0, endRow: 0, startColumn: 0, endColumn: 0 }, 'right');
        muya.flush();

        table.insertRow(1);
        muya.flush();
        expect(table.cellAt(1, 0)!.align).toBe('left');
        expect(muya.getMarkdown()).toContain('cell-aligns="r1c1:right"');

        table.insertColumn(0);
        muya.flush();
        expect(muya.getMarkdown()).toContain('cell-aligns="r1c2:right"');

        table.move('column', 1, 2);
        muya.flush();
        expect(muya.getMarkdown()).toContain('cell-aligns="r1c3:right"');

        const sub = firstTable(muya).getSubTableState(0, 2, 2, 2);
        expect(sub.colAligns).toEqual(['left']);
        expect(sub.children[0].children[0].meta.align).toBe('right');
        expect(sub.children[1].children[0].meta.align).toBe('left');
    });

    it('supports Shift+Click rectangular selection and cellContext alignment actions', () => {
        const muya = bootMuya(GRID_MD);
        const table = firstTable(muya);
        const startCell = table.cellAt(1, 0)!;
        const endCell = table.cellAt(2, 1)!;

        startCell.firstContentInDescendant()!.setCursor(0, 0, true);
        const shiftDown = new MouseEvent('mousedown', {
            bubbles: true,
            cancelable: true,
            button: 0,
            shiftKey: true,
        });
        if (!('x' in shiftDown))
            Object.defineProperty(shiftDown, 'x', { value: 0, configurable: true });
        endCell.domNode!.dispatchEvent(shiftDown);

        expect(muya.editor.selection.table.hasSelection).toBe(true);
        const ctx = muya.editor.selection.table.cellContext(endCell.domNode!)!;
        expect(ctx.cellCount).toBe(4);
        expect(ctx.align).toBe('mixed');
        expect(ctx.hasOverrides).toBe(false);

        ctx.alignCells('right');
        muya.flush();
        expect(muya.getMarkdown()).toContain('cell-aligns="r2c1-r3c2:right"');

        const updatedCtx = muya.editor.selection.table.cellContext(endCell.domNode!)!;
        expect(updatedCtx.align).toBe('right');
        expect(updatedCtx.hasOverrides).toBe(true);

        updatedCtx.resetAlign();
        muya.flush();
        expect(muya.getMarkdown()).not.toContain('table-layout');
    });

    it('shows TableSelectionToolbar on rectangular selection and applies alignment', () => {
        const muya = bootMuya(GRID_MD, true);
        const table = firstTable(muya);
        const cellA = table.cellAt(1, 0)!;
        const cellB = table.cellAt(2, 1)!;

        cellA.domNode!.getBoundingClientRect = () => new DOMRect(10, 40, 80, 30);
        cellB.domNode!.getBoundingClientRect = () => new DOMRect(90, 70, 80, 30);
        table.cellAt(1, 1)!.domNode!.getBoundingClientRect = () => new DOMRect(90, 40, 80, 30);
        table.cellAt(2, 0)!.domNode!.getBoundingClientRect = () => new DOMRect(10, 70, 80, 30);

        muya.editor.selection.table.selectSingleCell(cellA);
        muya.editor.selection.flush();

        const toolbar = document.querySelector('.mu-table-selection-tools')!;
        expect(toolbar).not.toBeNull();
        expect(toolbar.querySelector('li.item.left')?.classList.contains('active')).toBe(true);
        expect(toolbar.querySelector('li.item.reset')?.classList.contains('disabled')).toBe(true);

        toolbar.querySelector<HTMLElement>('li.item.right')!.click();
        muya.flush();

        expect(cellA.align).toBe('right');
        expect(toolbar.querySelector('li.item.right')?.classList.contains('active')).toBe(true);
        expect(toolbar.querySelector('li.item.reset')?.classList.contains('disabled')).toBe(false);

        toolbar.querySelector<HTMLElement>('li.item.reset')!.click();
        muya.flush();
        expect(cellA.align).toBe('left');
    });

    it('shows cell alignment buttons in InlineFormatToolbar only when selecting text in a table cell', () => {
        const muya = bootMuya(`${GRID_MD}\nHello world\n`, true);
        const table = firstTable(muya);
        const cell = table.cellAt(1, 0)!;
        const content = cell.firstContentInDescendant()!;
        content.setCursor(0, 2, true);
        muya.editor.selection.flush();

        const picker = document.querySelector('.mu-format-picker')!;
        const centerBtn = picker.querySelector<HTMLElement>('li.item.cell-align.center');
        expect(centerBtn).not.toBeNull();

        centerBtn!.click();
        muya.flush();
        expect(cell.align).toBe('center');
        expect(picker.querySelector('li.item.cell-align.center')?.classList.contains('active')).toBe(true);

        const para = table.next!.firstContentInDescendant()!;
        para.setCursor(0, 5, true);
        muya.editor.selection.flush();
        expect(picker.querySelector('li.item.cell-align')).toBeNull();
    });
});
