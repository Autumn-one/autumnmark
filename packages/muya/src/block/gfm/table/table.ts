import type { Muya } from '../../../muya';
import type { ITableState } from '../../../state/types';
import type TableRow from './row';
import { mixins } from '../../../utils';
import { visitMergedCells } from '../../../utils/tableMerges';
import { LinkedList } from '../../base/linkedList/linkedList';
import Parent from '../../base/parent';
import IContainerQueryBlock from '../../mixins/containerQueryBlock';
import { ScrollPage } from '../../scrollPage';

@mixins(IContainerQueryBlock)
class TableInner extends Parent {
    override children: LinkedList<TableRow> = new LinkedList();

    static override blockName = 'table.inner';

    static create(muya: Muya, state: ITableState) {
        const table = new TableInner(muya, state);

        table.append(
            ...state.children.map(child =>
                ScrollPage.loadBlock('table.row').create(muya, child),
            ),
        );
        if (state.merges)
            table.renderMerges(state.merges);
        else
            table.updateMinWidth();
        return table;
    }

    override get path() {
        return [...this.parent!.path, 'children'];
    }

    constructor(muya: Muya, _state: ITableState) {
        super(muya);
        this.tagName = 'table';

        this.classList = ['mu-table-inner'];
        this.createDomNode();
    }

    renderMerges(merges: NonNullable<ITableState['merges']>) {
        const grid = this.domNode as HTMLTableElement;
        grid.querySelector(':scope > colgroup')?.remove();
        for (const cell of grid.querySelectorAll<HTMLTableCellElement>('.mu-table-cell:is([hidden], [colspan], [rowspan], .mu-table-cell-last-column)')) {
            cell.removeAttribute('rowspan');
            cell.removeAttribute('colspan');
            cell.removeAttribute('inert');
            cell.classList.remove('mu-table-cell-last-column');
            cell.hidden = false;
        }
        const columnCount = grid.rows[0]?.cells.length ?? 0;
        if (merges.length) {
            const columns = document.createElement('colgroup');
            for (let c = 0; c < columnCount; c++)
                columns.append(document.createElement('col'));
            grid.prepend(columns);
        }
        visitMergedCells(merges, (r, c, anchor) => {
            const cell = grid.rows[r].cells[c];
            if (!anchor) {
                cell.hidden = true;
                cell.setAttribute('inert', '');
                return;
            }
            if (anchor.endRow > r)
                cell.rowSpan = anchor.endRow - r + 1;
            if (anchor.endColumn > c)
                cell.colSpan = anchor.endColumn - c + 1;
            if (anchor.endColumn === columnCount - 1)
                cell.classList.add('mu-table-cell-last-column');
        });
        this.updateMinWidth();
    }

    updateMinWidth(widths = this.children.head?.children.map(cell => cell.meta.width) ?? []) {
        // Column sizing also covers drag previews. Sliding body rows should not invalidate the table's width rules.
        this.domNode!.classList.toggle('mu-table-sized', widths.some(width => typeof width === 'number'));
        this.domNode!.classList.toggle('mu-table-fill', widths.includes('100%'));
        this.domNode!.querySelectorAll<HTMLTableColElement>(':scope > colgroup > col').forEach((col, index) => {
            const width = widths[index];
            col.style.width = typeof width === 'number' ? `${width}px` : '';
        });
        const style = this.domNode!.style;
        if (!widths.length || !widths.every(width => typeof width === 'number')) {
            style.minWidth = '';
            return;
        }
        // A narrow viewport can compress pixel widths down to the same scrolling threshold as an automatic table.
        const total = widths.reduce((sum, width) => sum + width, 0);
        style.minWidth = `min(${total}px, calc(${widths.length} * var(--mu-cell-auto-min-width)))`;
    }

    override getState(): ITableState {
        const state: ITableState = {
            name: 'table',
            children: this.map(node => (node as TableRow).getState()),
        };

        return state;
    }
}

export default TableInner;
