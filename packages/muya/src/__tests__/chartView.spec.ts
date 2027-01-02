// @vitest-environment happy-dom
import type Parent from '../block/base/parent';
import { afterEach, describe, expect, it } from 'vitest';
import { Muya } from '../muya';
import { mountChart } from '../utils/chartControls.js';
import { chartData } from '../utils/chartData.js';

const table = '| Period | **Income** | Bills |\n| --- | --- | --- |\n| May | 2,500 | 84 |\n| June | 380 | 65 |\n| July | 135 | 200 |';
const source = (options = '', body = table) => `${[`<!-- chart${options} -->`, body, '<!-- /chart -->'].join('\n\n')}\n`;
const instances: Muya[] = [];
function boot(markdown = source()) {
    const host = document.createElement('div');
    window.MUYA_VERSION = 'test';
    document.body.append(host);
    const muya = new Muya(host, { markdown });
    muya.init({ focus: false });
    instances.push(muya);
    return muya;
}

afterEach(() => {
    for (const muya of instances.splice(0))
        muya.destroy();
    document.getSelection()?.removeAllRanges();
});

describe('chart data', () => {
    it('keeps gaps while parsing grouped numbers, signs and percentages without converting prose or malformed fields', () => {
        const data = chartData([
            ['Day', 'Group', 'Rate', 'Sales'],
            ['Mon', 'A', '12.5%', '1,350.33'],
            ['Tue', 'B', '-2％', '−.9'],
            ['Wed', 'C', '1,2', '+3.0'],
            ['', 'D', '3 hours', ''],
        ]);
        expect(data?.labels).toEqual(['Mon', 'Tue', 'Wed', '4']);
        expect(data?.series.map(s => s.values)).toEqual([[12.5, -2, null, null], [1350.33, -0.9, 3, null]]);
        expect(data?.series[0].display[0]).toBe('12.5%');
        expect(chartData([['A', 'B'], ['X', 'NaN'], ['Y', '0x20']])).toBeUndefined();
    });

    it('leaves excessive SVG work as an ordinary table', () => {
        expect(chartData(Array.from({ length: 10002 }, () => ['X', '1']))).toBeUndefined();
    });
});

describe('table chart', () => {
    it('finds a data table wrapped by the desktop editor theme in a mixed document', () => {
        const root = document.createElement('div');
        root.innerHTML = '<div class="mu-chart-head"></div><div class="mu-chart-plot"></div>'
            + '<div class="mu-chart-table"><figure class="mu-table"><table>'
            + '<tr><th>Month</th><th>Sales</th></tr><tr><td>March</td><td>12</td></tr>'
            + '</table></figure></div>';
        const controller = mountChart(root);
        expect(root.querySelector('.mu-chart-point')?.getAttribute('aria-label')).toContain('March');
        controller?.destroy();
    });

    it.each([source('', 'A'), source('', `${table}\n\n${table}`), source('', '| A | B |\n| --- | --- |\n| X | notes |'), source().replace('<!-- /chart -->', '')])('falls back without swallowing the source (%#)', (md) => {
        const muya = boot(md);
        expect(muya.domNode.querySelector('.mu-chart, .mu-rich-marker')).toBeNull();
    });

    it('uses the same native table while switching types and views, including in reading mode', () => {
        const muya = boot(source(' title="Monthly <sales>" view="table"'));
        const root = muya.domNode;
        const click = (name: string) => root.querySelector<HTMLButtonElement>(`button.mu-chart-${name}`)!.click();
        const markdown = muya.getMarkdown();
        const nativeTable = root.querySelector('.mu-table');
        expect(root.querySelector('.mu-chart-title')?.textContent).toBe('Monthly <sales>');
        expect(root.querySelector('.mu-chart.mu-chart-view-table')).toBeTruthy();
        expect(root.querySelector('.mu-chart-point')?.getAttribute('aria-label')).toContain('Income');
        for (const type of ['line', 'area', 'pie', 'radar', 'bar']) {
            click(`type-${type}`);
            expect(root.querySelector(`.mu-chart.mu-chart-type-${type} svg.mu-chart-svg`)).toBeTruthy();
        }
        click('view-chart');
        expect(nativeTable?.classList.contains('mu-rich-hidden')).toBe(true);
        muya.setReadOnly(true);
        click('view-both');
        expect(root.querySelector('.mu-chart-table')).toBe(nativeTable);
        expect(nativeTable?.classList.contains('mu-rich-hidden')).toBe(false);
        expect(muya.getMarkdown()).toBe(markdown);
        expect(muya.getHistory().stack.undo).toHaveLength(0);
    });

    it('reveals the data table on navigation and removes the chart when source is replaced', () => {
        const muya = boot(source(' view=chart'));
        const nativeTable = muya.editor.scrollPage!.find(1) as Parent;
        const cell = nativeTable.firstContentInDescendant()!;
        expect(muya.editor.richBlocks.isHidden(cell)).toBe(true);
        cell.setCursor(0, 0, true);
        expect(muya.editor.richBlocks.isHidden(cell)).toBe(false);
        expect(muya.domNode.querySelector('.mu-chart.mu-chart-view-both')).not.toBeNull();
        muya.setContent('End');
        expect(muya.domNode.querySelector('.mu-chart, .mu-rich-bar')).toBeNull();
    });

    it('keeps unavailable slices and untrusted labels readable as text', () => {
        const muya = boot(source(' type=pie', table.replace('2,500', '-20').replace('June', '&lt;script&gt;')));
        expect(muya.domNode.querySelector('.mu-chart-empty')?.textContent).toContain('positive');
        expect(muya.domNode.querySelector('.mu-chart script')).toBeNull();
        expect(muya.domNode.querySelector('.mu-chart-table')).not.toBeNull();
    });
});
