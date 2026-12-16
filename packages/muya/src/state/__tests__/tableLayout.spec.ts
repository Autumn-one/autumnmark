// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { getClipBoardHtml } from '../../utils/marked';
import { MarkdownToState } from '../markdownToState';
import { renderToStaticHTML } from '../renderToStaticHTML';
import ExportMarkdown from '../stateToMarkdown';

const marker = '<!-- table-layout: col-widths="2:144" row-min-heights="2:64" -->';
const table = '| A | B |\n| --- | ---: |\n| *a* | b |';
const source = [marker, '', table].join('\n');

describe('table layout annotations', () => {
    it.each([source, source.split('\n').map(line => `> ${line}`).join('\n'), `1. item\n\n${source.split('\n').map(line => `   ${line}`).join('\n')}`])('round-trips dimensions with their table', (markdown) => {
        const parser = new MarkdownToState();
        const state = parser.generate(markdown);
        const saved = new ExportMarkdown().generate(state);
        expect(saved).toContain(marker);
        expect(parser.generate(saved)).toEqual(state);
    });

    it.each([renderToStaticHTML, getClipBoardHtml])('exports dimensions, formatting and alignment together', (render) => {
        const host = document.createElement('div');
        host.innerHTML = render(source);
        const grid = host.querySelector('table')!;
        expect(grid.rows[0].cells[0].style.width).toBe('');
        expect(grid.rows[0].cells[1].style.width).toBe('144px');
        expect(grid.rows[0].cells[1].style.minWidth).toBe('');
        expect(grid.rows[1].cells[1].style.height).toBe('64px');
        expect(grid.rows[1].cells[0].querySelector('em')?.textContent).toBe('a');
        expect(grid.rows[0].cells[1].getAttribute('align')).toBe('right');
    });

    it('round-trips a fill column and exports a full-width table', () => {
        const full = source.replace('2:144', '2:100%');
        const state = new MarkdownToState().generate(full);
        expect(new ExportMarkdown().generate(state)).toContain('col-widths="2:100%" row-min-heights="2:64"');
        for (const render of [renderToStaticHTML, getClipBoardHtml]) {
            const host = document.createElement('div');
            host.innerHTML = render(full);
            const grid = host.querySelector('table')!;
            expect(grid.style.width).toBe('100%');
            expect(grid.querySelectorAll('col')).toHaveLength(2);
            expect(grid.rows[1].cells[1].style.height).toBe('64px');
        }
    });

    it.each([marker.replace('2:144', 'malformed'), marker.replace('2:64', '2:100%'), marker.replace('2:144', '2:50%'), marker.replace('2:144', '1:100%,2:100%'), '<!-- ordinary -->'])('preserves unrelated or malformed comments', (comment) => {
        const state = new MarkdownToState().generate(`${comment}\n\n${table}`);
        expect(state.map(node => node.name)).toEqual(['html-block', 'table']);
        expect(new ExportMarkdown().generate(state)).toContain(comment);
    });
    it.each([renderToStaticHTML, getClipBoardHtml])('preserves covered data only in Markdown and spans the header boundary', (render) => {
        const layout = '<!-- table-layout: col-widths="2:144" merge="A1:B2" -->';
        const markdown = `${layout}\n${table}`;
        const parser = new MarkdownToState();
        const state = parser.generate(markdown);
        const saved = new ExportMarkdown().generate(state);
        expect(saved).toContain(layout);
        expect(saved).toContain('*a*');
        expect(parser.generate(saved)).toEqual(state);
        const host = document.createElement('div');
        host.innerHTML = render(saved);
        expect(host.querySelector('tbody th[rowspan="2"][colspan="2"]')?.textContent).toBe('A');
        expect(host.querySelectorAll('td,th')).toHaveLength(1);
        expect(host.querySelector('em')).toBeNull();
    });

    it('combines multiple spans beyond Z with column widths and row heights', () => {
        const marker = '<!-- table-layout: col-widths="1:100%,27:120" row-min-heights="3:68" merge="A1:C1,AA2:AC3" -->';
        const row = `|${Array.from({ length: 29 }, (_, i) => i).join('|')}|`;
        const markdown = [marker, '', row, `|${'---|'.repeat(29)}`, row, row].join('\n');
        const state = new MarkdownToState().generate(markdown);
        const saved = new ExportMarkdown().generate(state);
        expect(saved).toContain(marker);
        const host = document.createElement('div');
        host.innerHTML = renderToStaticHTML(saved);
        expect(host.querySelector('thead th[colspan="3"]')?.textContent).toBe('0');
        expect(host.querySelector('tbody td[rowspan="2"][colspan="3"]')?.textContent).toBe('26');
        expect(host.querySelector('table')!.rows[2].style.height).toBe('68px');
    });

    it.each(['A1:A1', 'A2:A1', 'A1:C1', 'A1:B2,B1:B2', 'A0:B1', 'A1:', 'A1:B1,'])('preserves invalid merge %s as a comment', (merge) => {
        const comment = `<!-- table-layout: merge="${merge}" -->`;
        const state = new MarkdownToState().generate(`${comment}\n\n${table}`);
        expect(state.map(node => node.name)).toEqual(['html-block', 'table']);
        expect(new ExportMarkdown().generate(state)).toContain(comment);
    });

    it('requires the marker to immediately precede its table', () => {
        const state = new MarkdownToState().generate(`${marker}\n\ntext\n\n${table}`);
        expect(state.map(node => node.name)).toEqual(['html-block', 'paragraph', 'table']);
    });

    it('round-trips per-cell alignment overrides including header cells, ranges, and explicit none', () => {
        const alignMarker = '<!-- table-layout: cell-aligns="r1c1:center,r2c2-r3c3:left,r3c1:none" -->';
        const grid = [
            '| A | B | C |',
            '| ---: | :---: | ---: |',
            '| 1 | 2 | 3 |',
            '| 4 | 5 | 6 |',
        ].join('\n');
        const markdown = `${alignMarker}\n\n${grid}`;
        const parser = new MarkdownToState();
        const state = parser.generate(markdown);
        const saved = new ExportMarkdown().generate(state);
        expect(saved).toContain(alignMarker);
        expect(saved).toMatch(/\|\s*-+:\s*\|\s*:-+:\s*\|\s*-+:\s*\|/);
        expect(parser.generate(saved)).toEqual(state);
    });

    it.each([renderToStaticHTML, getClipBoardHtml])('exports per-cell alignment overrides in HTML', (render) => {
        const alignMarker = '<!-- table-layout: cell-aligns="r1c1:center,r2c2:none" -->';
        const markdown = `${alignMarker}\n\n${table}`;
        const host = document.createElement('div');
        host.innerHTML = render(markdown);
        const grid = host.querySelector('table')!;
        expect(grid.rows[0].cells[0].getAttribute('align')).toBe('center');
        expect(grid.rows[0].cells[0].style.textAlign).toBe('center');
        expect(grid.rows[0].cells[1].getAttribute('align')).toBe('right');
        expect(grid.rows[1].cells[1].getAttribute('align')).toBeNull();
        expect(grid.rows[1].cells[1].style.textAlign).toBe('');
    });

    it('combines cell-aligns with col-widths, row-min-heights, and merge', () => {
        const combined = '<!-- table-layout: col-widths="2:144" row-min-heights="2:64" cell-aligns="r1c1:right" merge="A2:B2" -->';
        const markdown = `${combined}\n\n${table}`;
        const parser = new MarkdownToState();
        const state = parser.generate(markdown);
        const saved = new ExportMarkdown().generate(state);
        expect(saved).toContain(combined);
        expect(parser.generate(saved)).toEqual(state);
    });

    it.each(['r0c1:left', 'r1c0:left', 'r9c1:left', 'r1c9:left', 'r2c1-r1c1:left', 'r1c1-r1c1:left', 'r1c1:left,r1c1:right', 'r1c1:justify', 'bad'])('preserves invalid cell-aligns %s as a comment', (invalid) => {
        const comment = `<!-- table-layout: cell-aligns="${invalid}" -->`;
        const state = new MarkdownToState().generate(`${comment}\n\n${table}`);
        expect(state.map(node => node.name)).toEqual(['html-block', 'table']);
        expect(new ExportMarkdown().generate(state)).toContain(comment);
    });
});
