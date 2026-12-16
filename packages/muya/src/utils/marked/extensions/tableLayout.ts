import type { MarkedExtension, Tokens } from 'marked';
import type { ITableState, TTableAlign, TTableColumnWidth } from '../../../state/types';
import { Renderer } from 'marked';
import { parseCellAligns } from '../../tableCellAligns';
import { parseMerges, visitMergedCells } from '../../tableMerges';

export interface ILayoutTable extends Tokens.Table {
    merges?: ITableState['merges'];
}

export interface ISizedTableCell extends Tokens.TableCell {
    width?: TTableColumnWidth;
    minHeight?: number;
    cellAlign?: TTableAlign;
    covered?: boolean;
    rowSpan?: number;
    colSpan?: number;
}

const MARKER = /^ {0,3}<!-- table-layout: ([^\r\n]*?) -->[ \t]*\r?\n(?:[ \t]*\r?\n)*/;
const FIELD = /^(col-widths|row-min-heights|merge|cell-aligns)="([^"]+)"$/;
const ENTRY = /^([1-9]\d*):([1-9]\d*|100%)$/;

function parseLayout(fields: string) {
    let merge: string | undefined;
    let cellAligns: string | undefined;
    const widths = new Map<number, TTableColumnWidth>();
    const heights = new Map<number, number>();
    for (const field of fields.split(/[ \t]+/)) {
        const match = FIELD.exec(field);
        if (!match)
            return;
        if (match[1] === 'merge') {
            if (merge)
                return;
            merge = match[2];
            continue;
        }
        if (match[1] === 'cell-aligns') {
            if (cellAligns)
                return;
            cellAligns = match[2];
            continue;
        }
        const column = match[1] === 'col-widths';
        const sizes = column ? widths : heights;
        if (sizes.size)
            return;
        for (const pair of match[2].split(',')) {
            const entry = ENTRY.exec(pair);
            if (!entry)
                return;
            const index = Number(entry[1]);
            if (!Number.isSafeInteger(index) || sizes.has(index))
                return;
            if (entry[2] === '100%') {
                if (!column || [...widths.values()].includes('100%'))
                    return;
                widths.set(index, '100%');
            }
            else {
                const pixels = Number(entry[2]);
                if (!Number.isSafeInteger(pixels))
                    return;
                sizes.set(index, pixels);
            }
        }
    }
    return { widths, heights, merge, cellAligns };
}

function renderMergedTable(renderer: Renderer, token: Tokens.Table) {
    function row(cells: ISizedTableCell[]) {
        const height = cells[0].minHeight;
        const style = height ? ` style="height:${height}px"` : '';
        return `<tr${style}>\n${cells.map(cell => renderer.tablecell(cell)).join('')}</tr>\n`;
    }
    const header = row(token.header);
    const body = token.rows.map(row).join('');
    // HTML row spans cannot cross a thead/tbody boundary.
    if (token.header.some((cell: ISizedTableCell) => (cell.rowSpan ?? 1) > 1))
        return `<table>\n<tbody>${header}${body}</tbody></table>\n`;
    return `<table>\n<thead>${header}</thead>\n<tbody>${body}</tbody></table>\n`;
}

function tableCellAttributes(cell: ISizedTableCell): string {
    const styles: string[] = [];
    if (typeof cell.width === 'number' && (cell.colSpan ?? 1) === 1) {
        const width = `${cell.width}px`;
        styles.push('box-sizing:border-box', `width:${width}`, `max-width:${width}`, 'overflow-wrap:anywhere');
    }
    if (cell.minHeight && (cell.rowSpan ?? 1) === 1)
        styles.push(`height:${cell.minHeight}px`);
    if (cell.cellAlign && cell.cellAlign !== 'none')
        styles.push(`text-align:${cell.cellAlign}`);
    let attrs = styles.length ? ` style="${styles.join(';')}"` : '';
    if (cell.rowSpan && cell.rowSpan > 1)
        attrs += ` rowspan="${cell.rowSpan}"`;
    if (cell.colSpan && cell.colSpan > 1)
        attrs += ` colspan="${cell.colSpan}"`;
    return attrs;
}

export default function tableLayoutExtension(): MarkedExtension {
    return {
        extensions: [{
            name: 'sizedTable',
            level: 'block',
            tokenizer(src) {
                const marker = MARKER.exec(src);
                if (!marker)
                    return;
                const layout = parseLayout(marker[1]);
                if (!layout)
                    return;
                const table: ILayoutTable | undefined = this.lexer.options.tokenizer?.table(src.slice(marker[0].length));
                if (!table)
                    return;
                if (layout.merge) {
                    const rows: ISizedTableCell[][] = [table.header, ...table.rows];
                    const merges = parseMerges(layout.merge, rows.length, table.header.length);
                    if (!merges)
                        return;
                    table.merges = merges;
                    visitMergedCells(merges, (r, c, anchor) => {
                        const cell = rows[r][c];
                        if (anchor) {
                            cell.rowSpan = anchor.endRow - r + 1;
                            cell.colSpan = anchor.endColumn - c + 1;
                        }
                        else {
                            cell.covered = true;
                        }
                    });
                }
                if (layout.cellAligns) {
                    const rows: ISizedTableCell[][] = [table.header, ...table.rows];
                    const cellAligns = parseCellAligns(layout.cellAligns, rows.length, table.header.length);
                    if (!cellAligns)
                        return;
                    const columns = table.header.length;
                    for (const [index, align] of cellAligns) {
                        const row = Math.floor(index / columns);
                        const column = index % columns;
                        rows[row][column].cellAlign = align;
                    }
                }
                table.raw = marker[0] + table.raw;
                [table.header, ...table.rows].forEach((row, r) => {
                    row.forEach((cell: ISizedTableCell, c) => {
                        cell.width = layout.widths.get(c + 1);
                        cell.minHeight = layout.heights.get(r + 1);
                    });
                });
                return table;
            },
        }],
        renderer: {
            table(token) {
                const header: ISizedTableCell[] = token.header;
                const fill = header.some(cell => cell.width === '100%');
                const merged = (token as ILayoutTable).merges;
                if (!fill && !merged)
                    return false;
                const html = merged ? renderMergedTable(this, token) : Renderer.prototype.table.call(this, token);
                if (!fill && !header.some(cell => cell.width))
                    return html;
                const columns = header.map(({ width }) => {
                    if (merged && typeof width === 'number')
                        return `<col style="width:${width}px">`;
                    return fill && !width ? '<col style="width:1px">' : '<col>';
                }).join('');
                const style = fill ? ' style="width:100%"' : '';
                return html.replace('<table>', `<table${style}><colgroup>${columns}</colgroup>`);
            },
            tablecell(cell: ISizedTableCell) {
                if (cell.covered)
                    return '';
                if (typeof cell.width !== 'number' && !cell.minHeight && !cell.rowSpan && cell.cellAlign === undefined)
                    return false;
                const renderCell = cell.cellAlign !== undefined
                    ? { ...cell, align: cell.cellAlign === 'none' ? null : cell.cellAlign }
                    : cell;
                const html = Renderer.prototype.tablecell.call(this, renderCell);
                const attrs = tableCellAttributes(cell);
                return attrs ? html.replace(/^<(td|th)/, `<$1${attrs}`) : html;
            },
        },
    };
}
