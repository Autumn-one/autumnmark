import type Parent from '../block/base/parent';
import type { Muya } from '../muya';
import type { IChartData, TChartView } from '../utils/chartData.js';
import type { IRichGroup } from '../utils/richBlocks';
import { parseInline } from '../inline/parser/lexer';
import { tokensToPlainText } from '../inline/projection';
import { mountChart } from '../utils/chartControls.js';
import { chartData, chartType, chartView } from '../utils/chartData.js';

const cache = new WeakMap<Parent, { rows: string[][]; data?: IChartData }>();

export function tableData(table: Parent): IChartData | undefined {
    const state = table.getState();
    if (state.name !== 'table' || state.merges?.length)
        return;
    const rows = state.children.map(row => row.children.map(cell => cell.text));
    const last = cache.get(table);
    if (last && last.rows.length === rows.length && rows.every((row, i) =>
        last.rows[i].length === row.length && row.every((cell, j) => cell === last.rows[i][j]))) {
        return last.data;
    }
    const { options } = table.muya;
    const data = chartData(rows.map(row => row.map(text => /[\x60*_[&<~]/.test(text)
        ? tokensToPlainText(parseInline(text, { options }))
        : text)));
    cache.set(table, { rows, data });
    return data;
}

export class Chart {
    readonly root = document.createElement('div');
    private readonly _title = document.createElement('strong');
    private _controller?: ReturnType<typeof mountChart>;
    private _data?: IChartData;
    private _table?: Parent;
    private _defaults = '';
    private _source = false;

    constructor(private _muya: Muya) {
        this.root.contentEditable = 'false';
        this.root.className = 'mu-block-chrome mu-chart';
        const head = document.createElement('div');
        head.className = 'mu-chart-head';
        this._title.className = 'mu-chart-title';
        head.append(this._title);
        const plot = document.createElement('div');
        plot.className = 'mu-chart-plot';
        this.root.append(head, plot);
    }

    get hidesTable(): boolean {
        return !this._source && this._controller?.view === 'chart';
    }

    revealTable(): void {
        this._controller?.setView('both');
    }

    private _show(view: TChartView): void {
        const hide = !this._source && view === 'chart';
        this._table?.domNode?.classList.toggle('mu-rich-hidden', hide);
        const { editor } = this._muya;
        if (hide && editor.activeContentBlock?.outMostBlock === this._table) {
            editor.activeContentBlock = null;
            editor.selection.clear();
        }
    }

    refresh(group: IRichGroup, table: Parent, source: boolean): void {
        if (this._table !== table) {
            this._table?.domNode?.classList.remove('mu-rich-hidden');
            this._table = table;
        }
        this._source = source;
        const data = tableData(table);
        if (!data)
            return;
        const { i18n } = this._muya;
        const title = group.options.title ?? '';
        if (this._title.textContent !== title)
            this._title.textContent = title;
        const type = chartType(group.options.type);
        const view = chartView(group.options.view);
        if (!this._controller || this._defaults !== type + view) {
            this._controller?.destroy();
            this._defaults = type + view;
            this._controller = mountChart(this.root, {
                type,
                view,
                data,
                changeView: next => this._show(next),
                labels: {
                    bar: i18n.t('Bar chart'),
                    line: i18n.t('Line chart'),
                    area: i18n.t('Area chart'),
                    pie: i18n.t('Pie chart'),
                    radar: i18n.t('Radar chart'),
                    chart: i18n.t('Chart only'),
                    both: i18n.t('Chart and table'),
                    table: i18n.t('Table only'),
                    unavailable: i18n.t('Use non-negative values with a positive total.'),
                },
            });
        }
        else if (data !== this._data) {
            this._controller.update(data);
        }
        this._data = data;
        this._show(this._controller?.view ?? view);
    }

    dispose(): void {
        this._controller?.destroy();
        this._table?.domNode?.classList.remove('mu-rich-hidden');
        this.root.remove();
    }
}
