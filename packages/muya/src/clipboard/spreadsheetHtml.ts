import type { ITableSelectionRange } from '../selection/types';
import type { ITableCellState, ITableState } from '../state/types';
import type { IPastedSpreadsheet } from './spreadsheet';
import { PREVIEW_DOMPURIFY_CONFIG } from '../config';
import purify from '../utils/dompurify';
import { cellConverter, cellStyles, cellText, MAX_PASTE_CELLS, spreadsheetCell } from './spreadsheetCells';

function isElement(node: Node): node is Element {
    return node.nodeType === Node.ELEMENT_NODE;
}

function onlyTable(body: Element) {
    const table = body.querySelector('table');
    if (!table || table.querySelector('table') || table.caption?.textContent.trim())
        return;
    // Wrappers from Office and Sheets are harmless. Prose and sibling media
    // belong to the document paste path, which keeps their original order.
    let child: Element = table;
    while (child !== body) {
        const parent = child.parentElement;
        if (!parent)
            return;
        for (const sibling of parent.childNodes) {
            if (sibling === child || sibling.nodeType === Node.COMMENT_NODE)
                continue;
            if (isElement(sibling) ? !sibling.matches('br, meta, link') : sibling.textContent?.trim())
                return;
        }
        child = parent;
    }
    return table;
}

function tableState(visibleRows: HTMLTableRowElement[], styles: ReturnType<typeof cellStyles>): ITableState | undefined {
    const height = visibleRows.length;
    if (!height || height > MAX_PASTE_CELLS)
        return;
    const grid: ITableCellState[][] = Array.from({ length: height }, () => []);
    const merges: ITableSelectionRange[] = [];
    const convert = cellConverter(styles);
    let width = 0;
    for (const [r, row] of visibleRows.entries()) {
        let c = 0;
        for (const cell of Array.from(row.cells)) {
            while (grid[r][c])
                c++;
            const columns = cell.colSpan;
            const rows = Math.min(cell.rowSpan || height, height - r);
            width = Math.max(width, c + columns);
            if (height * width > MAX_PASTE_CELLS)
                return;
            if (columns > 1 || rows > 1) {
                for (let y = r; y < r + rows; y++) {
                    for (let x = c; x < c + columns; x++) {
                        if (grid[y][x])
                            return;
                        grid[y][x] = spreadsheetCell('');
                    }
                }
                merges.push({ startRow: r, startColumn: c, endRow: r + rows - 1, endColumn: c + columns - 1 });
            }
            grid[r][c] = convert(cell);
            c += columns;
        }
    }
    if (!width)
        return;
    return {
        name: 'table',
        ...(merges.length && { merges }),
        children: grid.map(row => ({
            name: 'table.row',
            children: Array.from({ length: width }, (_, c) => row[c] ?? spreadsheetCell('')),
        })),
    };
}

export function readHtmlTable(html: string, plain: string, textOnly = false): IPastedSpreadsheet | undefined {
    const root = purify(html, { ...PREVIEW_DOMPURIFY_CONFIG, FORBID_TAGS: ['style'], RETURN_DOM: true });
    if (!root || !isElement(root))
        return;
    const table = onlyTable(root);
    if (!table || !table.rows.length || !table.textContent.trim())
        return;
    // Excel can append an invisible sizing row when column widths differ.
    const rows = Array.from(table.rows).filter(row => row.style.display !== 'none' || row.textContent.trim());
    const text = plain.replace(/\r\n?/g, '\n') || rows.map(row => Array.from(row.cells, cellText).join('\t')).join('\n');
    if (textOnly)
        return { text };
    const state = tableState(rows, cellStyles(html));
    return { text, table: state, hasImages: !!table.querySelector('img[src]') };
}
