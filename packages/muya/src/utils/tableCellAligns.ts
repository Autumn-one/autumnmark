import type { ITableState, TTableAlign } from '../state/types';
import { visitMergedCells } from './tableMerges';

const CELL_ALIGN_ENTRY = /^r([1-9]\d*)c([1-9]\d*)(?:-r([1-9]\d*)c([1-9]\d*))?:(left|center|right|none)$/;

export function normalizeTableAlign(value?: string | null): TTableAlign {
    if (value === 'left' || value === 'center' || value === 'right')
        return value;
    return 'none';
}

function coveredCellIndices(table: ITableState, columns: number): Set<number> {
    const covered = new Set<number>();
    if (!table.merges?.length)
        return covered;
    visitMergedCells(table.merges, (r, c, anchor) => {
        if (!anchor)
            covered.add(r * columns + c);
    });
    return covered;
}

export function getTableColumnAligns(table: ITableState): TTableAlign[] {
    const header = table.children[0]?.children ?? [];
    if (table.colAligns && table.colAligns.length === header.length)
        return table.colAligns.map(align => normalizeTableAlign(align));
    return header.map(cell => normalizeTableAlign(cell.meta.align));
}

export function hasCellAlignOverrides(table: ITableState): boolean {
    const rows = table.children;
    const columns = rows[0]?.children.length ?? 0;
    if (!rows.length || !columns)
        return false;
    const colAligns = getTableColumnAligns(table);
    const covered = coveredCellIndices(table, columns);
    for (let r = 0; r < rows.length; r++) {
        const cells = rows[r].children;
        for (let c = 0; c < Math.min(cells.length, columns); c++) {
            if (covered.has(r * columns + c))
                continue;
            if (normalizeTableAlign(cells[c].meta.align) !== colAligns[c])
                return true;
        }
    }
    return false;
}

export function normalizeTableColAligns(table: ITableState): TTableAlign[] | undefined {
    return hasCellAlignOverrides(table) ? getTableColumnAligns(table) : undefined;
}

function canExpandRow(
    row: number,
    startCol: number,
    endCol: number,
    colCount: number,
    align: TTableAlign,
    overrides: ReadonlyMap<number, TTableAlign>,
    visited: ReadonlySet<number>,
): boolean {
    for (let col = startCol; col <= endCol; col++) {
        const key = row * colCount + col;
        if (visited.has(key) || overrides.get(key) !== align)
            return false;
    }
    return true;
}

function collectCellAlignOverrides(table: ITableState): Map<number, TTableAlign> {
    const rows = table.children;
    const rowCount = rows.length;
    const colCount = rows[0]?.children.length ?? 0;
    const overrides = new Map<number, TTableAlign>();
    if (!rowCount || !colCount)
        return overrides;

    const colAligns = getTableColumnAligns(table);
    const covered = coveredCellIndices(table, colCount);

    for (let r = 0; r < rowCount; r++) {
        const cells = rows[r].children;
        for (let c = 0; c < Math.min(cells.length, colCount); c++) {
            const key = r * colCount + c;
            if (covered.has(key))
                continue;
            const align = normalizeTableAlign(cells[c].meta.align);
            if (align !== colAligns[c])
                overrides.set(key, align);
        }
    }
    return overrides;
}

export function serializeCellAligns(table: ITableState): string {
    const rows = table.children;
    const rowCount = rows.length;
    const colCount = rows[0]?.children.length ?? 0;
    const overrides = collectCellAlignOverrides(table);
    if (!overrides.size)
        return '';

    // Greedily pack adjacent cells with identical overrides into maximal rectangles.
    const visited = new Set<number>();
    const entries: string[] = [];

    for (let r = 0; r < rowCount; r++) {
        for (let c = 0; c < colCount; c++) {
            const key = r * colCount + c;
            const align = overrides.get(key);
            if (!align || visited.has(key))
                continue;

            let endCol = c;
            while (endCol + 1 < colCount) {
                const nextKey = r * colCount + endCol + 1;
                if (visited.has(nextKey) || overrides.get(nextKey) !== align)
                    break;
                endCol++;
            }

            let endRow = r;
            while (endRow + 1 < rowCount && canExpandRow(endRow + 1, c, endCol, colCount, align, overrides, visited))
                endRow++;

            for (let row = r; row <= endRow; row++) {
                for (let col = c; col <= endCol; col++)
                    visited.add(row * colCount + col);
            }

            const start = `r${r + 1}c${c + 1}`;
            const address = r === endRow && c === endCol
                ? start
                : `${start}-r${endRow + 1}c${endCol + 1}`;
            entries.push(`${address}:${align}`);
        }
    }

    return entries.join(',');
}

export function parseCellAligns(value: string, rows: number, columns: number): Map<number, TTableAlign> | undefined {
    const aligns = new Map<number, TTableAlign>();
    for (const part of value.split(',')) {
        const match = CELL_ALIGN_ENTRY.exec(part);
        if (!match)
            return;
        const startRow = Number(match[1]) - 1;
        const startCol = Number(match[2]) - 1;
        const hasRange = match[3] !== undefined;
        const endRow = hasRange ? Number(match[3]) - 1 : startRow;
        const endCol = hasRange ? Number(match[4]) - 1 : startCol;
        const align = match[5] as TTableAlign;

        if (![startRow, startCol, endRow, endCol].every(Number.isSafeInteger))
            return;
        if (startRow < 0 || startRow > endRow || endRow >= rows)
            return;
        if (startCol < 0 || startCol > endCol || endCol >= columns)
            return;
        if (hasRange && startRow === endRow && startCol === endCol)
            return;

        for (let r = startRow; r <= endRow; r++) {
            for (let c = startCol; c <= endCol; c++) {
                const key = r * columns + c;
                if (aligns.has(key))
                    return;
                aligns.set(key, align);
            }
        }
    }
    return aligns;
}
