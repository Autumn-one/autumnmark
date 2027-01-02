import type { Token } from 'marked';
import type { IChartData } from '../../chartData.js';
import type { IRichGroup } from '../../richBlocks';
import type { ILayoutTable } from './tableLayout';
import { decodeHTMLStrict } from 'entities';
import { chartData, chartType, chartView } from '../../chartData.js';
import { chartPlot } from '../../chartPlot.js';
import { escapeHTML } from '../../index';

function cellText(tokens: Token[]): string {
    let result = '';
    for (const token of tokens) {
        if (token.type === 'html' || token.type === 'image')
            continue;
        if (token.type === 'br')
            result += ' ';
        else if ('tokens' in token && token.tokens)
            result += cellText(token.tokens);
        else if ('text' in token && typeof token.text === 'string')
            result += token.type === 'text' ? decodeHTMLStrict(token.text) : token.text;
    }
    return result;
}

export function readChartTable(table: ILayoutTable): IChartData | undefined {
    if (table.merges?.length)
        return;
    const rows = [table.header, ...table.rows].map(row => row.map(cell => cellText(cell.tokens)));
    return chartData(rows);
}

export function renderTableChart(group: IRichGroup, data: IChartData, table: string): string {
    const type = chartType(group.options.type);
    const view = chartView(group.options.view);
    const title = group.options.title ? `<strong class="mu-chart-title">${escapeHTML(group.options.title)}</strong>` : '';
    return `<div class="mu-rich-group mu-chart mu-chart-type-${type} mu-chart-view-${view}">`
        + `<div class="mu-chart-head">${title}</div>`
        + `<div class="mu-chart-plot">${chartPlot(data, type)}</div>`
        + `<div class="mu-chart-table">${table}</div></div>\n`;
}
