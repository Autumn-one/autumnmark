import type { ITableState } from '../state/types';
import { hasMarkdownSource } from './markdownSource';
import { escapeCellText, MAX_PASTE_CELLS, spreadsheetCell } from './spreadsheetCells';
import { readHtmlTable } from './spreadsheetHtml';

export interface IPastedSpreadsheet {
    text: string;
    table?: ITableState;
    hasImages?: boolean;
}

// Excel quotes a whole field if it contains a tab, a line break or a quote.
function tsvField(text: string, start: number) {
    if (text[start] !== '"') {
        let end = start;
        while (end < text.length && text[end] !== '\t' && text[end] !== '\n')
            end++;
        return { value: text.slice(start, end), end };
    }
    let end = start + 1;
    while (end < text.length) {
        if (text[end] !== '"') {
            end++;
            continue;
        }
        if (text[end + 1] === '"') {
            end += 2;
            continue;
        }
        if (end + 1 < text.length && text[end + 1] !== '\t' && text[end + 1] !== '\n')
            return;
        return { value: text.slice(start + 1, end).replace(/""/g, '"'), end: end + 1 };
    }
}

function tsvRows(text: string) {
    const rows: string[][] = [];
    let row: string[] = [];
    let cells = 0;
    let start = 0;
    while (start <= text.length) {
        const field = tsvField(text, start);
        if (!field)
            return;
        const { value, end } = field;
        cells++;
        if (cells > MAX_PASTE_CELLS)
            return;
        row.push(value);
        start = end + 1;
        if (text[end] === '\t')
            continue;
        if (row.length < 2 || (rows.length && rows[0].length !== row.length))
            return;
        rows.push(row);
        if (start >= text.length)
            break;
        row = [];
    }
    return rows;
}

function readTsv(raw: string, explicit: boolean, textOnly = false): IPastedSpreadsheet | undefined {
    if (!raw.includes('\t') || (!explicit && !/[\r\n]/.test(raw)))
        return;
    const text = raw.replace(/\r\n?/g, '\n');
    if (/^(?: *\|)?[\t ]*:?-+:?[\t ]*\|[\t :|-]*$/m.test(text))
        return;
    const rows = tsvRows(text);
    if (!rows || !rows.some(row => row.some(value => value.trim())))
        return;
    // A uniformly empty first column is indistinguishable from tab-indented code.
    if (!explicit && (rows.length < 2 || !rows.some(row => row[0].trim())))
        return;
    if (textOnly)
        return { text };
    const table: ITableState = {
        name: 'table',
        children: rows.map(values => ({
            name: 'table.row',
            children: values.map(value => spreadsheetCell(escapeCellText(value))),
        })),
    };
    return { text, table };
}

export function readSpreadsheet(
    transfer: Pick<DataTransfer, 'getData' | 'types'>,
    options: { text?: string; html?: string; textOnly?: boolean } = {},
): IPastedSpreadsheet | undefined {
    if (transfer.types?.includes('text/uri-list') && /^file:\/\//im.test(transfer.getData('text/uri-list')))
        return;
    const text = options.text ?? transfer.getData('text/plain');
    const html = options.html ?? transfer.getData('text/html');
    if (html.trim()) {
        if (!/<table\b/i.test(html) || hasMarkdownSource(html))
            return;
        return readHtmlTable(html, text, options.textOnly);
    }
    if (/^\s*<table\b/i.test(text))
        return readHtmlTable(text, '', options.textOnly);
    const tsv = transfer.types?.includes('text/tab-separated-values') ? transfer.getData('text/tab-separated-values') : '';
    return readTsv(tsv || text, !!tsv, options.textOnly);
}

// Source-mode context menus only have the native clipboard's text flavor.
export function spreadsheetText(input: DataTransfer | string): string | undefined {
    const sheet = typeof input === 'string'
        ? readTsv(input, false, true)
        : readSpreadsheet(input, { textOnly: true });
    return sheet?.text;
}
