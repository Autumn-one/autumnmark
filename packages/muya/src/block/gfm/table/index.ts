import type { Muya } from '../../../muya';
import type { ITableSelectionRange, TSelectionState } from '../../../selection/types';
import type { ITableRowState, ITableState, TTableAlign, TTableColumnWidth } from '../../../state/types';
import type { Nullable } from '../../../types';
import type Content from '../../base/content';
import type TableCellContent from '../../content/tableCell';
import type { TBlockPath } from '../../types';
import type TableBodyCell from './cell';
import type TableRow from './row';
import type TableInner from './table';
import { fromEvent } from 'rxjs';
import { SelectionType } from '../../../selection/types';
import { asDoc } from '../../../state';
import { ChangeSource } from '../../../types';
import logger from '../../../utils/logger';
import { getTableColumnAligns, normalizeTableAlign, normalizeTableColAligns } from '../../../utils/tableCellAligns';
import { containsCell, intersects, moveMerges, resizeMerges, selectionRange, validMerge } from '../../../utils/tableMerges';
import { LinkedList } from '../../base/linkedList/linkedList';
import Parent from '../../base/parent';
import { ScrollPage } from '../../scrollPage';
import { selectionAfterTableMove } from './moveSelection';
import { attachTableResize } from './resize';

const debug = logger('table:');

class Table extends Parent {
    override children: LinkedList<TableInner> = new LinkedList();

    merges?: ITableSelectionRange[];

    colAligns?: TTableAlign[];

    static override blockName = 'table';

    static create(muya: Muya, state: ITableState) {
        const table = new Table(muya);

        table.append(ScrollPage.loadBlock('table.inner').create(muya, state));

        table.merges = state.merges;
        table.colAligns = state.colAligns ? [...state.colAligns] : undefined;
        return table;
    }

    static createWithHeader(muya: Muya, header: string[]) {
        const state: ITableState = {
            name: 'table',
            children: [
                {
                    name: 'table.row',
                    children: header.map(c => ({
                        name: 'table.cell',
                        meta: { align: 'none' },
                        text: c,
                    })),
                },
                {
                    name: 'table.row',
                    children: header.map(() => ({
                        name: 'table.cell',
                        meta: { align: 'none' },
                        text: '',
                    })),
                },
            ],
        };

        return this.create(muya, state);
    }

    override get path() {
        const { path: pPath } = this.parent!;
        const offset = this.parent!.offset(this);

        return [...pPath, offset];
    }

    get rowCount() {
        return (this.firstChild as TableInner).length();
    }

    get columnCount() {
        return ((this.firstChild as TableInner).firstChild as TableRow).length();
    }

    constructor(muya: Muya) {
        super(muya);
        this.tagName = 'figure';

        this.classList = ['mu-table'];
        this.createDomNode();
        this._listenDomEvent();
        attachTableResize(this);
    }

    isEmpty() {
        const state = this.getState();

        return state.children.every(row =>
            row.children.every(cell => cell.text === ''),
        );
    }

    private _listenDomEvent() {
        const { domNode } = this;

        // Fix: prevent cursor present at the end of table.
        const mousedownHandler = (event: Event) => {
            if (event.target === domNode) {
                event.preventDefault();
                const cursorBlock = this.visibleCellAt(this.rowCount - 1, this.columnCount - 1)!.firstContentInDescendant()!;
                const offset = cursorBlock.text.length;
                cursorBlock.setCursor(offset, offset, true);
            }
        };

        const mousedownObservable = fromEvent(domNode!, 'mousedown');
        mousedownObservable.subscribe(mousedownHandler);
    }

    queryBlock(path: TBlockPath) {
        // Table's only child at runtime is `TableInner` (the body wrapper),
        // which extends the queryBlock mixin and is always present.
        return (this.firstChild as Parent & { queryBlock: (p: TBlockPath) => Parent | Content | undefined }).queryBlock(path);
    }

    protected override empty() {
        if (this.isEmpty())
            return;

        const table = this.children.head;
        if (table == null)
            return;

        table.forEach((row) => {
            (row as TableRow).forEach((cell) => {
                ((cell as TableBodyCell).firstChild as TableCellContent).text = '';
            });
        });
    }

    visibleCellAt(row: number, column: number) {
        const range = this.merges?.find(item => containsCell(item, row, column));
        return range ? this.cellAt(range.startRow, range.startColumn) : this.cellAt(row, column);
    }

    canMerge(range: ITableSelectionRange) {
        return validMerge(range, this.rowCount, this.columnCount) && !this.merges?.some(item => intersects(item, range));
    }

    mergeCells(range: ITableSelectionRange) {
        if (!this.muya.canMutate || !this.muya.isBlockInDocument(this) || !this.canMerge(range))
            return;
        this._setMerges([...(this.merges ?? []), { ...range }], range);
    }

    splitCells(range: ITableSelectionRange) {
        if (!this.muya.canMutate || !this.muya.isBlockInDocument(this) || !this.merges)
            return;
        const remaining = this.merges.filter(item => !intersects(item, range));
        if (remaining.length !== this.merges.length)
            this._setMerges(remaining, range);
    }

    private _setMerges(merges: ITableSelectionRange[], range: ITableSelectionRange) {
        const state = this.getState();
        if (merges.length)
            state.merges = merges;
        else
            delete state.merges;
        const position = { row: range.startRow, column: range.startColumn };
        this._replaceTable(state, { kind: SelectionType.TABLE, tablePath: this.path, anchor: position, focus: position });
    }

    // History must restore the grid and spans together. Replaying a row or cell separately
    // would apply its span to the wrong position until that cell was restored.
    private _resizeMerges(before: ITableState, axis: 'row' | 'column', index: number, delta: 1 | -1) {
        if (before.merges) {
            const next = resizeMerges(before.merges, axis, index, delta);
            this.merges = next.length ? next : undefined;
            (this.firstChild as TableInner).renderMerges(next);
        }
        this.transactions.replaceOperation(this.path, asDoc(before), asDoc(this.getState()));
    }

    setColumnWidths(widths: ReadonlyMap<number, TTableColumnWidth | undefined>) {
        if (!this.muya.canMutate || !this.muya.isBlockInDocument(this))
            return;
        const state = this.getState();
        for (const row of state.children) {
            for (const [index, width] of widths) {
                if (width !== undefined)
                    row.children[index].meta.width = width;
                else
                    delete row.children[index].meta.width;
            }
        }
        this._replaceTable(state, this.muya.getSelectionState());
    }

    setRowHeights(heights: ReadonlyMap<number, number | undefined>) {
        if (!this.muya.canMutate || !this.muya.isBlockInDocument(this))
            return;
        const state = this.getState();
        for (const [index, height] of heights) {
            if (height !== undefined)
                state.children[index].minHeight = height;
            else
                delete state.children[index].minHeight;
        }
        this._replaceTable(state, this.muya.getSelectionState());
    }

    move(axis: 'row' | 'column', from: number, to: number) {
        const min = axis === 'row' ? 1 : 0;
        const count = axis === 'row' ? this.rowCount : this.columnCount;
        if (!this.muya.canMutate || !this.muya.isBlockInDocument(this) || from === to
            || from < min || to < min || from >= count || to >= count) {
            return;
        }
        const state = this.getState();
        if (state.merges) {
            const moved = moveMerges(state.merges, axis, from, to);
            if (!moved)
                return;
            state.merges = moved;
        }
        function moveItem<T>(items: T[]) {
            const [item] = items.splice(from, 1);
            items.splice(to, 0, item);
        }
        if (axis === 'row') {
            moveItem(state.children);
        }
        else {
            state.children.forEach(row => moveItem(row.children));
            if (state.colAligns)
                moveItem(state.colAligns);
        }
        const normalizedColAligns = normalizeTableColAligns(state);
        if (normalizedColAligns)
            state.colAligns = normalizedColAligns;
        else
            delete state.colAligns;
        const selection = selectionAfterTableMove(this.muya.getSelectionState(), this.path, axis, from, to);
        this._replaceTable(state, selection);
    }

    private _replaceTable(state: ITableState, selection: TSelectionState | null) {
        const scrollLeft = this.domNode!.scrollLeft;
        this.muya.transact(() => {
            const replacement = Table.create(this.muya, state);
            this.replaceWith(replacement);
            replacement.domNode!.scrollLeft = scrollLeft;
            if (selection)
                this.muya.setSelection(selection, { preventScroll: true });
        });
    }

    insertRow(offset: number) {
        const { columnCount } = this;
        const before = this.getState();
        const source = before.merges ? ChangeSource.Api : ChangeSource.User;
        const firstRowState = before.children[0];
        const colAligns = getTableColumnAligns(before);
        const currentRow
            = offset > 0
                ? (this.firstChild as TableInner).find(offset - 1)
                : (this.firstChild as TableInner).find(offset);
        const state = {
            name: 'table.row',
            // eslint-disable-next-line unicorn/no-new-array
            children: [...new Array(columnCount)].map((_, i) => {
                const { width } = firstRowState.children[i].meta;
                return {
                    name: 'table.cell',
                    meta: { align: colAligns[i] ?? 'none', ...(width && { width }) },
                    text: '',
                };
            }),
        };

        const rowBlock = ScrollPage.loadBlock('table.row').create(this.muya, state);

        if (before.merges)
            this.transactions.captureSelection();
        if (offset > 0)
            (this.firstChild as TableInner).insertAfter(rowBlock, currentRow as TableRow, source);
        else
            (this.firstChild as TableInner).insertBefore(rowBlock, currentRow as TableRow, source);

        if (before.merges) {
            this._resizeMerges(before, 'row', offset, 1);
            return this.visibleCellAt(offset, 0)!.firstChild as TableCellContent;
        }
        return rowBlock.firstContentInDescendant();
    }

    insertColumn(offset: number, align = 'none') {
        const tableInner = this.firstChild as TableInner;
        const atomic = Boolean(this.merges || this.colAligns);
        const before = atomic ? this.getState() : undefined;
        if (before)
            this.transactions.captureSelection();
        let firstCellInNewColumn: Nullable<TableBodyCell> = null;

        tableInner.forEach((row) => {
            const state = {
                name: 'table.cell',
                meta: { align },
                text: '',
            };
            const cell = ScrollPage.loadBlock('table.cell').create(this.muya, state);
            const ref = (row as TableRow).find(offset);

            (row as TableRow).insertBefore(cell, ref as TableBodyCell, before ? ChangeSource.Api : ChangeSource.User);
            if (!firstCellInNewColumn)
                firstCellInNewColumn = cell;
        });

        if (this.colAligns) {
            const nextColAligns = [...this.colAligns];
            nextColAligns.splice(offset, 0, normalizeTableAlign(align));
            this.colAligns = nextColAligns;
        }

        if (before) {
            this._resizeMerges(before, 'column', offset, 1);
            if (!before.merges)
                tableInner.updateMinWidth();
            return this.visibleCellAt(0, offset)!.firstChild as TableCellContent;
        }
        tableInner.updateMinWidth();
        return firstCellInNewColumn!.firstChild as TableCellContent;
    }

    removeRow(offset: number): Nullable<Content> {
        const inner = this.firstChild as TableInner;
        const row = inner.find(offset);
        if (row == null)
            return;

        // Capture an attached neighbouring row before detaching the deleted one.
        const survivor = (row.next as TableRow | null) ?? (row.prev as TableRow | null);
        // Also capture a caret fallback outside the table in case the final row is removed.
        const outsideContent
            = this.nextContentInContext() ?? this.previousContentInContext();

        const atomic = Boolean(this.merges || this.colAligns);
        const before = atomic ? this.getState() : undefined;
        if (before)
            this.transactions.captureSelection();
        row.remove(before ? ChangeSource.Api : ChangeSource.User);

        if (survivor == null) {
            this.remove();
            return outsideContent ?? null;
        }

        if (this.colAligns)
            this.colAligns = normalizeTableColAligns(this.getState());

        if (before) {
            this._resizeMerges(before, 'row', offset, -1);
            return this.visibleCellAt(Math.min(offset, this.rowCount - 1), 0)!.firstChild as TableCellContent;
        }
        return (survivor.firstChild as TableBodyCell).firstChild as TableCellContent;
    }

    removeColumn(offset: number): Nullable<Content> {
        const { columnCount } = this;
        if (offset < 0 || offset >= columnCount) {
            debug.warn(`column at ${offset} is not existed.`);
            return;
        }

        const table = this.firstChild as TableInner;
        if (this.columnCount === 1) {
            const outsideContent
                = this.nextContentInContext() ?? this.previousContentInContext();
            this.remove();
            return outsideContent ?? null;
        }

        // Capture a surviving cell before column deletion detaches its neighbour.
        const firstRow = table.firstChild as TableRow;
        const targetCellInFirstRow = firstRow.find(offset) as TableBodyCell | null;
        const neighbourCell
            = (targetCellInFirstRow?.next as TableBodyCell | null)
                ?? (targetCellInFirstRow?.prev as TableBodyCell | null);

        const atomic = Boolean(this.merges || this.colAligns);
        const before = atomic ? this.getState() : undefined;
        if (before)
            this.transactions.captureSelection();
        table.forEach((row) => {
            const cell = (row as TableRow).find(offset);
            if (cell)
                cell.remove(before ? ChangeSource.Api : ChangeSource.User);
        });

        if (this.colAligns) {
            const nextColAligns = [...this.colAligns];
            nextColAligns.splice(offset, 1);
            this.colAligns = nextColAligns;
            this.colAligns = normalizeTableColAligns(this.getState());
        }

        if (before) {
            this._resizeMerges(before, 'column', offset, -1);
            if (!before.merges)
                table.updateMinWidth();
            return this.visibleCellAt(0, Math.min(offset, this.columnCount - 1))!.firstChild as TableCellContent;
        }
        table.updateMinWidth();
        return (neighbourCell?.firstChild as TableCellContent | undefined) ?? null;
    }

    columnAlign(column: number): TTableAlign {
        if (this.colAligns && column >= 0 && column < this.colAligns.length)
            return normalizeTableAlign(this.colAligns[column]);
        return normalizeTableAlign(this.cellAt(0, column)?.align);
    }

    columnAlignmentState(column: number): { align: TTableAlign | 'mixed'; defaultAlign: TTableAlign; hasOverrides: boolean } {
        const defaultAlign = this.columnAlign(column);
        let unified: TTableAlign | null = null;
        let mixed = false;
        let hasOverrides = false;

        for (let r = 0; r < this.rowCount; r++) {
            const visible = this.visibleCellAt(r, column);
            if (!visible || visible.rowOffset !== r || visible.columnOffset !== column)
                continue;
            const align = normalizeTableAlign(visible.align);
            if (align !== defaultAlign)
                hasOverrides = true;
            if (unified === null)
                unified = align;
            else if (unified !== align)
                mixed = true;
        }

        return {
            align: mixed ? 'mixed' : (unified ?? defaultAlign),
            defaultAlign,
            hasOverrides,
        };
    }

    cellsInRange(range: ITableSelectionRange): TableBodyCell[] {
        const normalized = selectionRange(
            { row: Math.max(0, Math.min(this.rowCount - 1, range.startRow)), column: Math.max(0, Math.min(this.columnCount - 1, range.startColumn)) },
            { row: Math.max(0, Math.min(this.rowCount - 1, range.endRow)), column: Math.max(0, Math.min(this.columnCount - 1, range.endColumn)) },
            this.merges,
        );
        const cells: TableBodyCell[] = [];
        const seen = new Set<TableBodyCell>();
        for (let r = normalized.startRow; r <= normalized.endRow; r++) {
            for (let c = normalized.startColumn; c <= normalized.endColumn; c++) {
                const cell = this.visibleCellAt(r, c);
                if (cell && !seen.has(cell)) {
                    seen.add(cell);
                    cells.push(cell);
                }
            }
        }
        return cells;
    }

    cellsAlignmentState(range: ITableSelectionRange): { align: TTableAlign | 'mixed'; hasOverrides: boolean } {
        const cells = this.cellsInRange(range);
        if (!cells.length)
            return { align: 'none', hasOverrides: false };
        let unified: TTableAlign | null = null;
        let mixed = false;
        let hasOverrides = false;
        for (const cell of cells) {
            const align = normalizeTableAlign(cell.align);
            if (align !== this.columnAlign(cell.columnOffset))
                hasOverrides = true;
            if (unified === null)
                unified = align;
            else if (unified !== align)
                mixed = true;
        }
        return {
            align: mixed ? 'mixed' : (unified ?? 'none'),
            hasOverrides,
        };
    }

    alignCells(range: ITableSelectionRange, value: TTableAlign, { toggle = true } = {}) {
        if (!this.muya.canMutate || !this.muya.isBlockInDocument(this))
            return;
        const cells = this.cellsInRange(range);
        if (!cells.length)
            return;
        const requested = normalizeTableAlign(value);
        const { align: currentAlign } = this.cellsAlignmentState(range);
        const target: TTableAlign = toggle && requested !== 'none' && currentAlign === requested ? 'none' : requested;

        const before = this.getState();
        const colAligns = getTableColumnAligns(before);
        let changed = false;
        for (const cell of cells) {
            if (normalizeTableAlign(cell.align) !== target) {
                cell.align = target;
                changed = true;
            }
        }
        if (!changed)
            return;

        this.colAligns = normalizeTableColAligns({ ...this.getState(), colAligns });
        this.transactions.replaceOperation(this.path, asDoc(before), asDoc(this.getState()));
    }

    resetCellsAlign(range: ITableSelectionRange) {
        if (!this.muya.canMutate || !this.muya.isBlockInDocument(this))
            return;
        const cells = this.cellsInRange(range);
        if (!cells.length)
            return;
        const before = this.getState();
        const colAligns = getTableColumnAligns(before);
        let changed = false;
        for (const cell of cells) {
            const colDefault = colAligns[cell.columnOffset] ?? 'none';
            if (normalizeTableAlign(cell.align) !== colDefault) {
                cell.align = colDefault;
                changed = true;
            }
        }
        if (!changed)
            return;

        this.colAligns = normalizeTableColAligns({ ...this.getState(), colAligns });
        this.transactions.replaceOperation(this.path, asDoc(before), asDoc(this.getState()));
    }

    alignColumn(offset: number, value: string, { toggle = true } = {}) {
        if (!this.muya.canMutate || !this.muya.isBlockInDocument(this))
            return;
        const { columnCount } = this;
        if (offset < 0 || offset >= columnCount) {
            debug.warn(`Column at ${offset} is not existed.`);
            return;
        }

        const before = this.getState();
        const colAligns = getTableColumnAligns(before);
        const requested = normalizeTableAlign(value);
        const { align: currentAlign } = this.columnAlignmentState(offset);
        const nextAlign: TTableAlign = toggle && currentAlign === requested ? 'none' : requested;

        const table = this.firstChild as TableInner;
        table.forEach((row) => {
            const cell = (row as TableRow).find(offset) as TableBodyCell | null;
            if (cell)
                cell.align = nextAlign;
        });

        colAligns[offset] = nextAlign;
        this.colAligns = normalizeTableColAligns({ ...this.getState(), colAligns });
        this.transactions.replaceOperation(this.path, asDoc(before), asDoc(this.getState()));
    }

    // Zero-based row/column lookup; return null outside the table.
    cellAt(row: number, column: number): Nullable<TableBodyCell> {
        const rowBlock = (this.firstChild as TableInner).find(row) as TableRow | undefined;
        if (rowBlock == null)
            return null;

        return (rowBlock.find(column) as TableBodyCell | undefined) ?? null;
    }

    /**
     * Build an `ITableState` for the rectangular block of cells bounded by
     * (`startRow`, `startColumn`) and (`endRow`, `endColumn`) inclusive. The
     * bounds may be passed in any order — they are normalised — and are clamped
     * to the table's dimensions, so a copied cell rectangle round-trips to GFM
     * table markdown via `StateToMarkdown`. The first selected row becomes the
     * header
     * row of the resulting sub-table, preserving each cell's alignment.
     */
    getSubTableState(
        startRow: number,
        startColumn: number,
        endRow: number,
        endColumn: number,
    ): ITableState {
        const { rowCount, columnCount } = this;
        const minRow = Math.max(0, Math.min(startRow, endRow));
        const maxRow = Math.min(rowCount - 1, Math.max(startRow, endRow));
        const minColumn = Math.max(0, Math.min(startColumn, endColumn));
        const maxColumn = Math.min(columnCount - 1, Math.max(startColumn, endColumn));

        const children: ITableState['children'] = [];
        for (let r = minRow; r <= maxRow; r++) {
            const cells: ITableRowState['children'] = [];
            for (let c = minColumn; c <= maxColumn; c++) {
                const cell = this.cellAt(r, c);
                if (cell)
                    cells.push(cell.getState());
            }
            const minHeight = this.cellAt(r, minColumn)?.row.minHeight;
            children.push({ name: 'table.row', ...(minHeight && { minHeight }), children: cells });
        }

        const merges = this.merges?.filter(range => range.startRow >= minRow && range.endRow <= maxRow
            && range.startColumn >= minColumn && range.endColumn <= maxColumn).map(range => ({
            startRow: range.startRow - minRow,
            endRow: range.endRow - minRow,
            startColumn: range.startColumn - minColumn,
            endColumn: range.endColumn - minColumn,
        }));
        const subTable: ITableState = { name: 'table', children, ...(merges?.length && { merges }) };
        const slicedColAligns = getTableColumnAligns(this.getState()).slice(minColumn, maxColumn + 1);
        const normalizedColAligns = normalizeTableColAligns({ ...subTable, colAligns: slicedColAligns });
        if (normalizedColAligns)
            subTable.colAligns = normalizedColAligns;
        return subTable;
    }

    override getState(): ITableState {
        const state = (this.firstChild as TableInner).getState();
        if (this.merges)
            state.merges = this.merges.map(range => ({ ...range }));
        const colAligns = this.colAligns
            ? normalizeTableColAligns({ ...state, colAligns: this.colAligns })
            : normalizeTableColAligns(state);
        if (colAligns)
            state.colAligns = colAligns;
        return state;
    }
}

export default Table;
