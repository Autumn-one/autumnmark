import type Table from '../block/gfm/table';
import type TableBodyCell from '../block/gfm/table/cell';
import type { Muya } from '../muya';
import type { ITableState, TTableAlign } from '../state/types';
import type { Nullable } from '../types';
import type { ITableRectSelection, ITableSelectionRange } from './types';
import { CLASS_NAMES } from '../config';
import { isMouseEvent } from '../utils';
import { getBlock } from '../utils/dom';
import { containsCell, intersects, selectionRange } from '../utils/tableMerges';
import { SelectionType } from './types';

const SELECTED_CLASS = CLASS_NAMES.MU_TABLE_CELL_SELECTED;
const BORDER_TOP_CLASS = CLASS_NAMES.MU_TABLE_CELL_BORDER_TOP;
const BORDER_RIGHT_CLASS = CLASS_NAMES.MU_TABLE_CELL_BORDER_RIGHT;
const BORDER_BOTTOM_CLASS = CLASS_NAMES.MU_TABLE_CELL_BORDER_BOTTOM;
const BORDER_LEFT_CLASS = CLASS_NAMES.MU_TABLE_CELL_BORDER_LEFT;

interface ICellPosition {
    cell: TableBodyCell;
    row: number;
    column: number;
}

export interface ITableCellContext {
    table: Table;
    range: ITableSelectionRange;
    cellCount: number;
    align: TTableAlign | 'mixed';
    hasOverrides: boolean;
    columnOffset: number;
    columnAlign: TTableAlign | 'mixed';
    mergeAction?: { type: 'mergeCells' | 'splitCells'; run: () => void };
    alignCells: (value: TTableAlign) => void;
    resetAlign: () => void;
    alignColumn: (value: TTableAlign) => void;
}

class TableRectSelection {
    private _table: Nullable<Table> = null;
    private _anchor: Nullable<ICellPosition> = null;
    private _focus: Nullable<ICellPosition> = null;
    private _isSelecting = false;
    private _dragEventIds: string[] = [];

    static create(muya: Muya): TableRectSelection {
        const instance = new TableRectSelection(muya);
        instance._attach();

        return instance;
    }

    constructor(private _muya: Muya) {}

    get hasSelection(): boolean {
        return this._isSelecting && this._table != null && this._anchor != null && this._focus != null;
    }

    get isDragging(): boolean {
        return this._dragEventIds.length > 0;
    }

    get selectedRange(): Nullable<{ table: Table; range: ITableSelectionRange }> {
        if (!this.hasSelection)
            return null;
        return {
            table: this._table!,
            range: this._range(),
        };
    }

    getSelectionRect(): Nullable<DOMRect> {
        if (!this.hasSelection)
            return null;
        const cells = this._table!.cellsInRange(this._range());
        let top = Infinity;
        let left = Infinity;
        let right = -Infinity;
        let bottom = -Infinity;
        for (const cell of cells) {
            const rect = cell.domNode?.getBoundingClientRect();
            if (!rect || (rect.width === 0 && rect.height === 0))
                continue;
            top = Math.min(top, rect.top);
            left = Math.min(left, rect.left);
            right = Math.max(right, rect.right);
            bottom = Math.max(bottom, rect.bottom);
        }
        if (!Number.isFinite(top))
            return null;
        return new DOMRect(left, top, right - left, bottom - top);
    }

    setSelection(selection: ITableRectSelection, { preserveFocus = false } = {}): void {
        const { anchor, focus } = selection;
        const { table, anchorCell, focusCell } = selection.context;
        this._table = table;
        this._anchor = {
            cell: anchorCell,
            ...anchor,
        };
        this._focus = {
            cell: focusCell,
            ...focus,
        };
        this._isSelecting = true;
        if (preserveFocus)
            this._muya.editor.activeContentBlock = null;
        else
            this._freezeNativeSelection();
        this._renderHighlight();
    }

    private _notify(): void {
        const { selection } = this._muya.editor;
        if (!this.hasSelection) {
            selection.syncTableSelection(null);
            return;
        }

        const { row: anchorRow, column: anchorColumn } = this._anchor!;
        const { row: focusRow, column: focusColumn } = this._focus!;
        selection.syncTableSelection({
            kind: SelectionType.TABLE,
            tablePath: [...this._table!.path],
            anchor: {
                row: anchorRow,
                column: anchorColumn,
            },
            focus: {
                row: focusRow,
                column: focusColumn,
            },
        });
    }

    private _range() {
        return selectionRange(this._anchor!, this._focus!, this._table!.merges);
    }

    cellContext(target: EventTarget | null): ITableCellContext | undefined {
        if (!this._muya.canMutate || !(target instanceof Element))
            return;
        const td = target.closest('td.mu-table-cell');
        const block = td ? getBlock(td) : null;
        if (block?.blockName !== 'table.cell' || block.muya !== this._muya)
            return;
        const cell = block as TableBodyCell;
        const { table, rowOffset: row, columnOffset: column } = cell;
        const selected = this.hasSelection && table === this._table ? this._range() : null;
        const range = selected && containsCell(selected, row, column)
            ? selected
            : selectionRange({ row, column }, { row, column }, table.merges);

        const cells = table.cellsInRange(range);
        const { align, hasOverrides } = table.cellsAlignmentState(range);
        const { align: columnAlign } = table.columnAlignmentState(column);

        let mergeAction: ITableCellContext['mergeAction'];
        if (table.merges?.some(item => intersects(item, range)))
            mergeAction = { type: 'splitCells', run: () => table.splitCells(range) };
        else if (table.canMerge(range))
            mergeAction = { type: 'mergeCells', run: () => table.mergeCells(range) };

        return {
            table,
            range,
            cellCount: cells.length,
            align,
            hasOverrides,
            columnOffset: column,
            columnAlign,
            mergeAction,
            alignCells: (value: TTableAlign) => table.alignCells(range, value, { toggle: false }),
            resetAlign: () => table.resetCellsAlign(range),
            alignColumn: (value: TTableAlign) => table.alignColumn(column, value, { toggle: false }),
        };
    }

    cellAction(target: EventTarget | null) {
        return this.cellContext(target)?.mergeAction;
    }

    isSingleCellSelected(): boolean {
        return this.hasSelection && this._anchor!.cell === this._focus!.cell;
    }

    isWholeTableSelected(): boolean {
        if (!this.hasSelection)
            return false;

        const { startRow: minRow, endRow: maxRow, startColumn: minColumn, endColumn: maxColumn } = this._range();

        return (
            minRow === 0
            && minColumn === 0
            && maxRow === this._table!.rowCount - 1
            && maxColumn === this._table!.columnCount - 1
        );
    }

    selectTable(table: Table): void {
        this.clear();

        const anchorCell = table.cellAt(0, 0);
        const focusCell = table.cellAt(table.rowCount - 1, table.columnCount - 1);
        if (anchorCell == null || focusCell == null)
            return;

        this._table = table;
        this._anchor = {
            cell: anchorCell,
            row: anchorCell.rowOffset,
            column: anchorCell.columnOffset,
        };
        this._focus = {
            cell: focusCell,
            row: focusCell.rowOffset,
            column: focusCell.columnOffset,
        };
        this._isSelecting = true;
        this._freezeNativeSelection();
        this._renderHighlight();
    }

    selectWholeTable(): void {
        const table = this._table;
        if (table)
            this.selectTable(table);
    }

    selectSingleCell(cell: TableBodyCell): void {
        this.clear();

        this._table = cell.table;
        const position: ICellPosition = {
            cell,
            row: cell.rowOffset,
            column: cell.columnOffset,
        };
        this._anchor = position;
        this._focus = position;
        this._isSelecting = true;
        this._freezeNativeSelection();
        this._renderHighlight();
    }

    private _attach(): void {
        const { eventCenter, domNode } = this._muya;
        eventCenter.attachDOMEvent(domNode, 'mousedown', this._onMouseDown);
    }

    private _activeCellAnchor(table: Table): Nullable<ICellPosition> {
        if (this.hasSelection && this._table === table && this._anchor)
            return this._anchor;
        const activeBlock = this._muya.editor.activeContentBlock
            ?? this._muya.editor.selection.getTextSelection()?.anchor.block;
        const cellBlock = activeBlock?.closestBlock('table.cell') as TableBodyCell | null;
        if (!cellBlock || cellBlock.table !== table)
            return null;
        return {
            cell: cellBlock,
            row: cellBlock.rowOffset,
            column: cellBlock.columnOffset,
        };
    }

    private _onMouseDown = (event: Event): void => {
        if (!isMouseEvent(event))
            return;
        if (event.button === 2) {
            if (this.hasSelection && event.target instanceof Element && event.target.closest(`.${SELECTED_CLASS}`))
                event.preventDefault();
            return;
        }

        const position = this._cellPositionFromEvent(event);
        if (event.button === 0 && event.shiftKey && position) {
            const anchor = this._activeCellAnchor(position.cell.table);
            if (anchor && anchor.cell !== position.cell) {
                event.preventDefault();
                this._detachDragEvents();
                this._table = position.cell.table;
                this._anchor = anchor;
                this._focus = position;
                this._isSelecting = true;
                this._freezeNativeSelection();
                this._renderHighlight();
                this._muya.editor.selection.flush();
                return;
            }
        }

        // A fresh interaction exits the frozen rectangle so caret editing can resume.
        this.clear();

        if (position == null)
            return;

        this._table = position.cell.table;
        this._anchor = position;
        this._focus = position;
        this._isSelecting = false;

        const { eventCenter } = this._muya;
        this._dragEventIds.push(
            eventCenter.attachDOMEvent(document, 'mousemove', this._onMouseMove),
            eventCenter.attachDOMEvent(document, 'mouseup', this._onMouseUp),
        );
    };

    private _onMouseMove = (event: Event): void => {
        if (!isMouseEvent(event) || this._anchor == null || this._table == null)
            return;

        const position = this._cellPositionFromEvent(event);
        const overSameTable
            = position != null && position.cell.table === this._table;

        // Begin selecting only once the pointer leaves the anchor cell — within
        // a single cell the user is just placing/extending a text caret.
        if (
            overSameTable
            && position.cell !== this._anchor.cell
            && !this._isSelecting
        ) {
            this._isSelecting = true;
            this._freezeNativeSelection();
        }

        if (!this._isSelecting)
            return;

        this._suppressNativeRange();

        // Off-table moves null the focus, so releasing outside the table
        // cancels the selection rather than freezing a 1×1 anchor-cell range.
        this._focus = overSameTable ? position : null;
        this._renderHighlight();
    };

    private _onMouseUp = (): void => {
        this._detachDragEvents();

        if (!this._isSelecting || this._focus == null)
            this.clear();
        this._muya.editor.selection.flush();
    };

    private _freezeNativeSelection(): void {
        document.getSelection()?.removeAllRanges();
        this._muya.domNode.focus();
        this._muya.editor.activeContentBlock = null;
    }

    private _suppressNativeRange(): void {
        document.getSelection()?.removeAllRanges();
    }

    private _detachDragEvents(): void {
        const { eventCenter } = this._muya;
        for (const id of this._dragEventIds)
            eventCenter.detachDOMEvent(id);

        this._dragEventIds = [];
    }

    private _cellPositionFromEvent(event: MouseEvent): Nullable<ICellPosition> {
        const { target } = event;
        if (!(target instanceof Element))
            return null;

        const cellDom = target.closest('td.mu-table-cell');
        if (cellDom == null)
            return null;

        const block = getBlock(cellDom);
        if (block == null || block.blockName !== 'table.cell')
            return null;

        const cell = block as TableBodyCell;

        return {
            cell,
            row: cell.rowOffset,
            column: cell.columnOffset,
        };
    }

    private _renderHighlight(): void {
        this._clearHighlight();
        this._notify();
        if (this._table == null || this._anchor == null || this._focus == null)
            return;

        const { startRow: minRow, endRow: maxRow, startColumn: minColumn, endColumn: maxColumn } = this._range();

        for (let r = minRow; r <= maxRow; r++) {
            for (let c = minColumn; c <= maxColumn; c++) {
                const cell = this._table.cellAt(r, c);
                if (!cell?.domNode)
                    continue;
                const { classList } = cell.domNode;

                classList.add(SELECTED_CLASS);
                if (r === minRow)
                    classList.add(BORDER_TOP_CLASS);
                if (c + cell.colSpan - 1 === maxColumn)
                    classList.add(BORDER_RIGHT_CLASS);
                if (r + cell.rowSpan - 1 === maxRow)
                    classList.add(BORDER_BOTTOM_CLASS);
                if (c === minColumn)
                    classList.add(BORDER_LEFT_CLASS);
            }
        }
    }

    private _clearHighlight(): void {
        const dom = this._table?.domNode;
        if (dom == null)
            return;

        for (const cell of dom.querySelectorAll(`.${SELECTED_CLASS}`)) {
            cell.classList.remove(
                SELECTED_CLASS,
                BORDER_TOP_CLASS,
                BORDER_RIGHT_CLASS,
                BORDER_BOTTOM_CLASS,
                BORDER_LEFT_CLASS,
            );
        }
    }

    // Selected sub-table, or null without a frozen selection.
    getStateForCopy(): Nullable<ITableState> {
        if (!this.hasSelection)
            return null;

        const { startRow, startColumn, endRow, endColumn } = this._range();
        return this._table!.getSubTableState(startRow, startColumn, endRow, endColumn);
    }

    // Clear text while keeping the rectangle selected. Return whether any cell changed
    // so keyboard deletion can remove structure only on a subsequent press.
    emptySelectedCells(): boolean {
        if (!this.hasSelection)
            return false;

        const { startRow: minRow, endRow: maxRow, startColumn: minColumn, endColumn: maxColumn } = this._range();

        let hadContent = false;
        for (let r = minRow; r <= maxRow; r++) {
            for (let c = minColumn; c <= maxColumn; c++) {
                const content = this._table!.cellAt(r, c)?.firstChild;
                if (content && content.isContent() && !content.isInert && content.text !== '') {
                    hadContent = true;
                    content.text = '';
                    // The text setter does not refresh non-anchor cells' DOM.
                    content.update();
                }
            }
        }

        return hadContent;
    }

    clearSelectedCells(): void {
        if (!this.hasSelection)
            return;

        const anchorContent = this._anchor!.cell.firstChild;
        this.emptySelectedCells();
        this.clear();
        if (anchorContent && anchorContent.isContent())
            anchorContent.setCursor(0, 0, true);
    }

    clear(): void {
        this._detachDragEvents();
        this._clearHighlight();
        this._table = null;
        this._anchor = null;
        this._focus = null;
        this._isSelecting = false;
        this._notify();
    }
}

export default TableRectSelection;
