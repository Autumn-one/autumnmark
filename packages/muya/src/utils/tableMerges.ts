import type { ITableCellPosition, ITableSelectionRange as Range } from '../selection/types';

function address(row: number, column: number) {
    let letters = '';
    for (let n = column + 1; n > 0; n = Math.floor((n - 1) / 26))
        letters = String.fromCharCode(65 + (n - 1) % 26) + letters;
    return letters + (row + 1);
}

export function mergeAddress(range: Range) {
    return `${address(range.startRow, range.startColumn)}:${address(range.endRow, range.endColumn)}`;
}

function columnIndex(letters: string) {
    let n = 0;
    for (const letter of letters)
        n = n * 26 + letter.charCodeAt(0) - 64;
    return n - 1;
}

export function intersects(a: Range, b: Range) {
    return a.startRow <= b.endRow && a.endRow >= b.startRow
        && a.startColumn <= b.endColumn && a.endColumn >= b.startColumn;
}

export function containsCell(range: Range, row: number, column: number) {
    return row >= range.startRow && row <= range.endRow && column >= range.startColumn && column <= range.endColumn;
}

export function validMerge(range: Range, rows: number, columns: number) {
    const { startRow, endRow, startColumn, endColumn } = range;
    return [startRow, endRow, startColumn, endColumn].every(Number.isInteger)
        && startRow >= 0 && startRow <= endRow && endRow < rows
        && startColumn >= 0 && startColumn <= endColumn && endColumn < columns
        && (startRow !== endRow || startColumn !== endColumn);
}

// Only the anchor has a span. Other positions stay in the Markdown grid for splitting.
export function visitMergedCells(merges: Range[], visit: (row: number, column: number, anchor?: Range) => void) {
    for (const range of merges) {
        for (let r = range.startRow; r <= range.endRow; r++) {
            for (let c = range.startColumn; c <= range.endColumn; c++)
                visit(r, c, r === range.startRow && c === range.startColumn ? range : undefined);
        }
    }
}

export function parseMerges(value: string, rows: number, columns: number) {
    const merges: Range[] = [];
    const occupied = new Set<number>();
    for (const pair of value.split(',')) {
        const match = /^([A-Z]+)([1-9]\d*):([A-Z]+)([1-9]\d*)$/.exec(pair);
        if (!match)
            return;
        const range = {
            startRow: Number(match[2]) - 1,
            startColumn: columnIndex(match[1]),
            endRow: Number(match[4]) - 1,
            endColumn: columnIndex(match[3]),
        };
        if (!validMerge(range, rows, columns))
            return;
        for (let r = range.startRow; r <= range.endRow; r++) {
            for (let c = range.startColumn; c <= range.endColumn; c++) {
                const index = r * columns + c;
                if (occupied.has(index))
                    return;
                occupied.add(index);
            }
        }
        merges.push(range);
    }
    return merges;
}

// Expanding a selection to include one entire span can bring other spans into range.
export function selectionRange(a: ITableCellPosition, b: ITableCellPosition, merges: Range[] = []) {
    const result = {
        startRow: Math.min(a.row, b.row),
        endRow: Math.max(a.row, b.row),
        startColumn: Math.min(a.column, b.column),
        endColumn: Math.max(a.column, b.column),
    };
    let changed: boolean;
    do {
        changed = false;
        for (const range of merges) {
            if (!intersects(result, range))
                continue;
            if (containsCell(result, range.startRow, range.startColumn) && containsCell(result, range.endRow, range.endColumn))
                continue;
            result.startRow = Math.min(result.startRow, range.startRow);
            result.startColumn = Math.min(result.startColumn, range.startColumn);
            result.endRow = Math.max(result.endRow, range.endRow);
            result.endColumn = Math.max(result.endColumn, range.endColumn);
            changed = true;
        }
    } while (changed);
    return result;
}

export function resizeMerges(merges: Range[], axis: 'row' | 'column', index: number, delta: 1 | -1) {
    const start = axis === 'row' ? 'startRow' : 'startColumn';
    const end = axis === 'row' ? 'endRow' : 'endColumn';
    return merges.flatMap((range) => {
        const next = { ...range };
        if (index < range[start] || (index === range[start] && delta === 1))
            next[start] += delta;
        if (index <= range[end])
            next[end] += delta;
        if (next[start] > next[end] || (next.startRow === next.endRow && next.startColumn === next.endColumn))
            return [];
        return [next];
    });
}

export function moveMerges(merges: Range[], axis: 'row' | 'column', from: number, to: number) {
    const start = axis === 'row' ? 'startRow' : 'startColumn';
    const end = axis === 'row' ? 'endRow' : 'endColumn';
    const result: Range[] = [];
    for (const range of merges) {
        const low = range[start];
        const high = range[end];
        if (low === high && low === from) {
            result.push({ ...range, [start]: to, [end]: to });
            continue;
        }
        // Keep members contiguous and the same cell at the top left.
        if ((from >= low && from <= high)
            || (from < low && to >= low && to < high)
            || (from > high && to > low && to <= high)) {
            return;
        }
        const delta = Number(to <= low && from > high) - Number(from < low && to >= high);
        result.push({ ...range, [start]: low + delta, [end]: high + delta });
    }
    return result;
}
