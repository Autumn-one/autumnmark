// @vitest-environment jsdom

import type { IPastedSpreadsheet } from '../spreadsheet';
import { describe, expect, it } from 'vitest';
import { MarkdownToState } from '../../state/markdownToState';
import ExportMarkdown from '../../state/stateToMarkdown';
import { withMarkdownSource } from '../markdownSource';
import { readSpreadsheet } from '../spreadsheet';

function read(text: string, html = '', tsv = '') {
    const data: Record<string, string> = { 'text/plain': text, 'text/html': html, 'text/tab-separated-values': tsv };
    return readSpreadsheet({ getData: type => data[type] ?? '', types: Object.keys(data) });
}

function cells(sheet?: IPastedSpreadsheet) {
    return sheet?.table?.children.map(row => row.children.map(cell => cell.text));
}

function roundTrip(sheet: IPastedSpreadsheet) {
    const markdown = new ExportMarkdown().generate([sheet.table!]);
    const states = new MarkdownToState().generate(markdown);
    expect(states).toHaveLength(1);
    expect(states[0].name).toBe('table');
    expect(new ExportMarkdown().generate(states)).toBe(markdown);
    return markdown;
}

describe('spreadsheet HTML', () => {
    it('uses the first data row once and retains cell styles from an Office document', () => {
        const sheet = read('', `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head>
            <style><!--
              .xl65 { font-weight:700; text-align:center; color:red }
              .xl66 { font-style:italic; text-decoration:line-through }
            --></style></head><body link="blue">
            <!--StartFragment--><div><table><colgroup><col width="90"><col></colgroup>
            <tbody><tr>
              <th class="xl65">Name</th>
              <td align="right">Amount</td>
            </tr>
            <tr><td class="xl66">Hello
              world</td><td style="text-align:left">12</td></tr>
            <tr style="display:none"><td width="90"></td><td width="60"></td></tr>
            </tbody></table></div><!--EndFragment--></body></html>`)!;
        expect(cells(sheet)).toEqual([['**Name**', 'Amount'], ['*~~Hello world~~*', '12']]);
        expect(sheet.text).toBe('Name\tAmount\nHello world\t12');
        expect(sheet.table!.children.map(row => row.children.map(cell => cell.meta.align)))
            .toEqual([['center', 'right'], ['none', 'left']]);
        expect(roundTrip(sheet)).toContain('cell-aligns=');
    });

    it('applies each cell style once per line, including equivalent inner tags', () => {
        const sheet = read('', '<style>td.xl1, .xl2 { font-weight:700 !important }'
            + 'th.xl3 { font-style:italic } .xl4 { text-decoration-line:line-through }</style>'
            + '<table><tr><td class="xl1"><b>Bold</b></td><th class="xl3"><i>Italic</i></th>'
            + '<td class="xl4"><del>Gone</del></td></tr><tr>'
            + '<td class="xl2">a<b>b</b>c</td><td style="font-weight:bold"><p>line1</p><p>line2</p></td>'
            + '<td class="xl3">plain</td></tr></table>')!;
        expect(cells(sheet)).toEqual([
            ['**Bold**', '*Italic*', '~~Gone~~'],
            ['**abc**', '**line1**<br/>**line2**', 'plain'],
        ]);
        roundTrip(sheet);
    });

    it('preserves spans, pads short rows and clips a merge to the copied rows', () => {
        const html = '<table><tr><td rowspan="2">A</td><td colspan="2">B</td></tr>'
            + '<tr><td>C</td><td rowspan="5">D</td></tr><tr><td>E</td></tr></table>';
        const sheet = read(html)!;
        expect(cells(sheet)).toEqual([['A', 'B', ''], ['', 'C', 'D'], ['E', '', '']]);
        expect(roundTrip(sheet)).toContain('merge="A1:A2,B1:C1,C2:C3"');
    });

    it('keeps cell breaks, inline text, links, and only sanitized images', () => {
        const sheet = read('', '<table><tr><td>a<br style="mso-data-placement:same-cell">b</td>'
            + '<td><p>first</p><p>second</p></td></tr>'
            + '<tr><td><a href="https://example.org/">link</a>||<code>code</code></td>'
            + '<td><img src="https://example.org/a.png" onerror="alert(1)"><script>bad()</script></td></tr></table>')!;
        expect(cells(sheet)).toEqual([['a<br/>b', 'first<br/>second'], ['[link](https://example.org/)||`code`', '![](https://example.org/a.png)']]);
        expect(sheet.hasImages).toBe(true);
        expect(sheet.text).toContain('a\nb\tfirst\nsecond');
        expect(roundTrip(sheet)).toContain('\\|\\|');
    });

    it('keeps single-row and single-column tables', () => {
        const row = read('', '<table><tr><td>1</td><td>2</td></tr></table>')!;
        const column = read('', '<table><tr><td>1</td></tr><tr><td>2</td></tr></table>')!;
        expect(cells(row)).toEqual([['1', '2']]);
        expect(cells(column)).toEqual([['1'], ['2']]);
        roundTrip(row);
        roundTrip(column);
    });

    it('keeps file transfers with previews on the existing file path', () => {
        const data: Record<string, string> = {
            'text/uri-list': 'file:///tmp/picture.png',
            'text/html': '<table><tr><td>picture.png</td></tr></table>',
        };
        expect(readSpreadsheet({ getData: type => data[type] ?? '', types: Object.keys(data) })).toBeUndefined();
    });

    it('leaves prose, images, nested tables and rich Markdown to their existing paste handlers', () => {
        const table = '<table><tr><td>A</td><td>B</td></tr></table>';
        for (const html of [
            `<p>Introduction</p>${table}`,
            `${table}after`,
            table + table,
            `${table}<img src="image.png">`,
            '<table><tr><td><img src="image.png"></td></tr></table>',
            `<table><tr><td>Other</td><td>${table}</td></tr></table>`,
            '<pre>a\tb\nc\td</pre>',
            withMarkdownSource(table),
        ]) {
            expect(read('a\tb\nc\td', html)).toBeUndefined();
        }
    });

    it('falls back to the original text for huge or overlapping rectangles', () => {
        const huge = '<tr><td colspan="1000">A</td></tr>'.repeat(51);
        const overlap = '<tr><td>A</td><td rowspan="2">B</td></tr><tr><td colspan="2">C</td></tr>';
        for (const body of [huge, overlap]) {
            const sheet = read('original', `<table>${body}</table>`);
            expect(sheet?.table).toBeUndefined();
            expect(sheet?.text).toBe('original');
        }
    });
});

describe('tab-separated clipboard data', () => {
    it('honors quoted fields, multiline values, trailing empty columns and CRLF', () => {
        const sheet = read('\tQ1\tQ2\r\nNorth\t"one\ttwo"\t\r\nSouth\t"line\r\n""two"""\t3\r\n')!;
        expect(cells(sheet)).toEqual([['', 'Q1', 'Q2'], ['North', 'one\ttwo', ''], ['South', 'line<br/>"two"', '3']]);
        roundTrip(sheet);
        expect(cells(read('a\tb\nc\t'))).toEqual([['a', 'b'], ['c', '']]);
    });

    it('accepts a single row only for explicit tab-separated data', () => {
        expect(read('a\tb\r\n')).toBeUndefined();
        expect(cells(read('', '', 'a\tb\r\n'))).toEqual([['a', 'b']]);
    });

    it('keeps literal text across saving and reopening', () => {
        const sheet = read('Name\tNote\nA||B\t<T>\nx\\|y\t**bold**\n1\t<img src="src">')!;
        const md = roundTrip(sheet);
        expect(md).toContain('A\\|\\|B');
        expect(md).toContain('\\<T\\>');
        expect(md).toContain('x\\\\\\|y');
        expect(md).toContain('\\*\\*bold\\*\\*');
        expect(md).toContain('\\<img src="src"\\>');
    });

    it.each([
        'a,b\nc,d',
        'a\nb',
        'a\tb\nc',
        'a\tb\nc\td\te',
        'a\tb\n"unclosed\tc',
        'a\tb\n"bad"quote\tc',
        '\tfoo();\n\tbar();',
        '\t\n\t',
        '| a\t| b |\n| ---\t| --- |\n| c\t| d |',
    ])('declines ambiguous or malformed clipboard text %j', (input) => {
        expect(read(input)).toBeUndefined();
    });
});
