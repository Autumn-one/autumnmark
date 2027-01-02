// @vitest-environment happy-dom
import type { TChartType } from '../chartData.js';
import { describe, expect, it } from 'vitest';
import { chartData } from '../chartData.js';
import { chartPlot } from '../chartPlot.js';

const types: TChartType[] = ['bar', 'line', 'area', 'pie', 'radar'];

function plot(rows: string[][], type: TChartType, compact = false): HTMLElement {
    const container = document.createElement('div');
    container.innerHTML = chartPlot(chartData(rows)!, type, compact, 'Invalid & <unsupported>');
    return container;
}

describe('chart geometry', () => {
    it.each(types)('escapes labels and retains full values for keyboard users in %s', (type) => {
        const name = '<script>alert("x")</script>';
        const category = 'Long \'name\' & <img src=bad> '.repeat(6);
        const root = plot([
            ['Time', name, 'Costs'],
            [category, '16.0%', '10.2%'],
            ['Tue', '25%', ''],
            ['Wed', '34%', '19%'],
            ['Thu', '25%', '12%'],
        ], type, true);
        expect(root.querySelector('script, img, [onclick], [onload], [href], [src]')).toBeNull();
        const marks = root.querySelectorAll('.mu-chart-point[tabindex="0"]');
        expect(marks).toHaveLength(type === 'pie' ? 4 : 7);
        expect(marks[0].getAttribute('aria-label')).toBe(`${name} · ${category.trim()} · 16.0%`);
        expect(root.querySelector('svg')?.textContent).not.toContain(category);
        expect(root.querySelector('svg')?.textContent).toContain('%');
        expect(root.querySelectorAll('.mu-chart-legend > span')).toHaveLength(type === 'pie' ? 4 : 2);
    });

    it('draws positive and negative columns on opposite sides of zero', () => {
        const root = plot([['t', 'change'], ['A', '2'], ['B', '-3'], ['C', '0']], 'bar');
        const [up, down, zero] = root.querySelectorAll('.mu-chart-point');
        expect(Number(up.getAttribute('y')) + Number(up.getAttribute('height'))).toBeCloseTo(Number(down.getAttribute('y')));
        expect(root.querySelector('.mu-chart-base')).not.toBeNull();
        expect(Number(zero.getAttribute('height'))).toBeGreaterThan(0);
    });

    it.each(['line', 'area'] as const)('keeps missing intervals disconnected in %s', (type) => {
        const root = plot([['t', 'n'], ['A', '2'], ['B', '3'], ['C', ''], ['D', '0'], ['E', '-2']], type);
        const d = root.querySelector('.mu-chart-line')?.getAttribute('d');
        expect(d?.match(/M/g)).toHaveLength(2);
        if (type === 'area')
            expect(root.querySelector('.mu-chart-area')?.getAttribute('d')?.match(/Z/g)).toHaveLength(2);
    });

    it('uses only the first series for the ring and rejects negative or empty totals', () => {
        for (const value of ['0', '-3']) {
            const root = plot([['t', 'n', 'v'], ['A', value, '7'], ['B', '0', '2']], 'pie');
            expect(root.textContent).toBe('Invalid & <unsupported>');
            expect(root.querySelector('svg, unsupported')).toBeNull();
        }
        const root = plot([['t', 'n', 'v'], ['A', '7', '-2'], ['B', '0', '2']], 'pie');
        expect(root.querySelectorAll('.mu-chart-point')).toHaveLength(1);
        expect(root.querySelector('.mu-chart-point')?.getAttribute('d')?.match(/A/g)).toHaveLength(4);
        expect(root.querySelector('.mu-chart-total')?.textContent).toBe('7');
    });

    it('keeps extreme and zero-only coordinates finite', () => {
        const huge = Number.MAX_VALUE;
        for (const values of [[huge, -huge], [0, 0], [Number.MIN_VALUE, 0], [huge, huge]]) {
            const data = { labels: ['A', 'B'], series: [{ name: 'n', values, display: values.map(String) }] };
            for (const type of types)
                expect(chartPlot(data, type)).not.toMatch(/NaN|Infinity|undefined/);
        }
    });
});
