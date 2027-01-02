// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { getClipBoardHtml, getSanitizeClipboardHtml } from '../../utils/marked';
import { MarkdownToHtml } from '../markdownToHtml';
import { renderToStaticHTML } from '../renderToStaticHTML';

const timeline = [
    '<!-- timeline layout="alternate" -->',
    '### **Day** 1',
    'Walk [here][trail].',
    '#### Trail map',
    '~~~md\n<!-- /timeline -->\n~~~',
    '### Day 2',
    '> Enjoy the view.',
    '<!-- /timeline -->',
].join('\n\n');

function render(source: string): HTMLElement {
    const html = renderToStaticHTML(source);
    return new DOMParser().parseFromString(html, 'text/html').body;
}

describe('kanban exports', () => {
    const kanban = [
        '<!-- kanban -->',
        '### **Next**',
        '- [ ] Draft\n  - [x] Research\n- [ ] Test',
        '1. Proofread',
        '### Active',
        '### Done',
        '- [x] [Ship](https://example.com)',
        '<!-- /kanban -->',
        'After.',
    ].join('\n\n');

    it('counts only top-level cards, preserves nested tasks and leaves heading anchors unchanged', async () => {
        const { html, headings } = await new MarkdownToHtml(kanban).renderHtmlWithHeadings();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const columns = doc.querySelectorAll('.mu-kanban > .mu-kanban-column');
        expect(headings.map(item => item.slug)).toEqual(['next', 'active', 'done']);
        expect([...columns].map(item => item.querySelector('h3 + .mu-kanban-count')?.textContent)).toEqual(['3', '0', '1']);
        expect(columns[0].querySelector('h3 > strong')?.textContent).toBe('Next');
        expect(columns[0].querySelector('ul ul input:checked')).not.toBeNull();
        expect(columns[0].querySelector(':scope > ol')?.textContent).toContain('Proofread');
        expect(columns[1].querySelector('.mu-kanban-empty')).not.toBeNull();
        expect(columns[2].querySelector('a')?.textContent).toBe('Ship');
        expect(doc.querySelector('.mu-kanban + p')?.textContent).toBe('After.');
    });

    it('copies ordinary lists and headings without board metadata', () => {
        const html = getClipBoardHtml(kanban);
        expect(html).not.toMatch(/mu-kanban|<!-- kanban/);
        expect(html).toContain('Research');
        expect(html).toContain('<h3>Active</h3>');
        expect(html).toContain('<ol>');
    });

    it.each(['#### Active', 'An ordinary paragraph.', '~~~md\n### Active\n~~~'])('preserves unsupported column content (%s)', (body) => {
        const doc = render(kanban.replace('### Active', body));
        expect(doc.querySelector('.mu-kanban')).toBeNull();
        expect(doc.querySelector('li')?.textContent).toContain('Draft');
    });
});

describe('table chart exports', () => {
    const table = [
        '| **Route** | [Gain](https://example.com) | Hours |',
        '| --- | ---: | ---: |',
        '| Hill &amp; vale | **230** | <b>4</b> |',
        '| Path | `125` | 2 |',
        '| Lake | N/A | 3 |',
    ].join('\n');

    function chart(body = table, options = '') {
        return `<!-- chart ${options} -->\n\n${body}\n\n<!-- /chart -->`;
    }

    it.each(['bar', 'line', 'area', 'pie', 'radar'])('retains the static %s SVG and source data', (type) => {
        const group = render(chart(table, `type="${type}" view="chart"`)).querySelector(`.mu-chart-type-${type}.mu-chart-view-chart`)!;
        expect(group.querySelector('.mu-chart-plot svg')).not.toBeNull();
        expect(group.querySelector('.mu-chart-plot .mu-chart-point[tabindex][aria-label]')).not.toBeNull();
        expect(group.querySelectorAll('.mu-chart-table table tbody tr')).toHaveLength(3);
        expect(group.querySelector('.mu-chart-table table strong')?.textContent).toBe('Route');
        expect(group.querySelector('script')).toBeNull();
    });

    it('keeps layout hints and limits plot labels to displayed text', async () => {
        const body = `<!-- table-layout: col-widths="2:128" -->\n\n${table}`;
        const markdown = chart(body, 'type="invalid" view="bogus" title="Climbs <script> & terrain"');
        const html = await new MarkdownToHtml(markdown).renderHtml();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const group = doc.querySelector('.mu-chart-type-bar.mu-chart-view-both')!;
        expect(group.querySelector('.mu-chart-title')?.textContent).toBe('Climbs <script> & terrain');
        expect(group.querySelector('.mu-chart-table th[style]')?.getAttribute('style')).toContain('128px');
        const points = [...group.querySelectorAll('.mu-chart-point')].map(node => node.getAttribute('aria-label')).join(' ');
        expect(points).toContain('Hill & vale');
        expect(points).toContain('Gain');
        expect(points).toContain('230');
        expect(points).not.toMatch(/https:|\*\*|<script>|<b>/);
        expect(group.querySelector('script')).toBeNull();
    });

    it('copies the original table without SVGs, controls, or extension markers', () => {
        const html = getClipBoardHtml(chart());
        expect(html).not.toMatch(/<!-- chart|mu-chart|<svg/);
        expect(html).toContain('<table>');
        expect(html).toContain('N/A');
    });

    it.each([
        chart('| Labels | Notes |\n| --- | --- |\n| A | not a value |'),
        chart(`${table}\n\n${table}`),
        chart(`<!-- table-layout: merge="A2:B2" -->\n\n${table}`),
        chart(`Extra text\n\n${table}`),
        chart().replace('<!-- /chart -->', ''),
    ])('preserves invalid chart data as an ordinary table', (markdown) => {
        const doc = render(markdown);
        expect(doc.querySelector('.mu-chart, svg')).toBeNull();
        expect(doc.querySelector('table')).not.toBeNull();
    });
});

describe('column exports', () => {
    const columns = [
        'Before.',
        '<!-- columns ratio="2:1:1" -->',
        '## First',
        '---',
        '~~~md\n<!-- column -->\n~~~',
        '<!-- column -->',
        '- [x] Done',
        '<!-- col -->',
        '## Last',
        '[Map][ref]',
        '<!-- /columns -->',
        'After.',
        '[ref]: /ridge',
    ].join('\n\n');

    it('keeps column contents and document heading targets intact', async () => {
        const { html, headings } = await new MarkdownToHtml(columns).renderHtmlWithHeadings();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const group = doc.querySelector<HTMLElement>('.mu-columns')!;
        expect(group.style.gridTemplateColumns).toMatch(/2fr.*1fr.*1fr/);
        expect(group.children).toHaveLength(3);
        expect(group.children[0].querySelector('hr')).not.toBeNull();
        expect(group.children[0].querySelector('code')?.textContent).toContain('<!-- column -->');
        expect(group.children[1].querySelector('input:checked')).not.toBeNull();
        expect(group.children[2].querySelector('a')?.getAttribute('href')).toBe('/ridge');
        expect(headings.map(heading => heading.slug)).toEqual(['first', 'last']);
        expect(group.nextElementSibling?.textContent).toBe('After.');
    });

    it('never interpolates untrusted ratio strings into styles', () => {
        const doc = render(columns.replace('2:1:1', '2:1:1;color:red'));
        expect(doc.querySelector('.mu-columns')?.getAttribute('style')).not.toContain('color');
    });

    it('copies ordinary content in source order without layout comments', () => {
        const html = getClipBoardHtml(columns);
        expect(html).not.toMatch(/<!-- col|mu-column|grid-template/);
        expect(html).toMatch(/Before[\s\S]*First[\s\S]*Done[\s\S]*Last[\s\S]*After/);
    });

    it.each(['Before', '<!-- column -->\n\nRight', 'Left\n\n<!-- col -->', 'Left\n\n<!-- col -->\n\n<!-- col -->\n\nRight'])(
        'keeps an incomplete group readable (%s)',
        (body) => {
            const doc = render(`<!-- columns -->\n\n${body}\n\n<!-- /columns -->`);
            expect(doc.querySelector('.mu-columns')).toBeNull();
            expect(doc.querySelector('p')).not.toBeNull();
        },
    );
});

describe('comparison exports', () => {
    const pair = '<!-- compare -->\n\n![](a.jpg)\n![After][second]\n\n<!-- /compare -->\n\n[second]: b.jpg "Late <sun>"';

    it('renders exactly two ordinary images with captions before any script runs', () => {
        const doc = render(pair);
        const figures = doc.querySelectorAll('.mu-compare > figure.mu-compare-item');
        expect(figures).toHaveLength(2);
        expect([...figures].map(item => item.querySelector('figcaption')?.textContent)).toEqual(['Before', 'Late <sun>']);
        expect(doc.querySelector('sun, script, .mu-compare-handle')).toBeNull();
        expect(doc.querySelectorAll('.mu-compare img')).toHaveLength(2);
        expect(getClipBoardHtml(pair)).not.toMatch(/<!-- compare|mu-compare/);
    });

    it.each([
        ['![](a.jpg)', 1],
        ['![](a.jpg)\n\n![](b.jpg)\n![](c.jpg)', 3],
        ['![](a.jpg) note\n![](b.jpg)', 2],
    ])('keeps invalid input as ordinary content (%s)', (body, count) => {
        const doc = render(`<!-- compare -->\n\n${body}\n\n<!-- /compare -->`);
        expect(doc.querySelector('.mu-compare')).toBeNull();
        expect(doc.querySelectorAll('img')).toHaveLength(count);
    });
});

describe('gallery exports', () => {
    const gallery = [
        '<!-- gallery columns="2" layout="filmstrip" -->',
        '![Ridge](/ridge.png "Morning <path>")\n![**Peak**][peak]  \n![Night](data:image/png;base64,iVBORw0KGgo=)',
        '![Dusk](/dusk.png)',
        '<!-- /gallery -->',
        '[peak]: /peak.jpg',
    ].join('\n\n');

    it('retains image order and plain captions, including soft and hard breaks and reference images', async () => {
        const html = await new MarkdownToHtml(gallery).renderHtml();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const list = doc.querySelector('.mu-gallery-filmstrip.mu-gallery-cols-2 > .mu-gallery-list');
        expect(list?.querySelectorAll('figure.mu-gallery-item > img')).toHaveLength(4);
        expect([...list!.querySelectorAll('figcaption')].map(node => node.textContent)).toEqual(['Morning <path>', 'Peak', 'Night', 'Dusk']);
        expect(list?.querySelector('figcaption path')).toBeNull();
        expect(list?.querySelector('img[alt="Night"]')?.getAttribute('src')).toBe('data:image/png;base64,iVBORw0KGgo=');
        expect(list?.querySelector('button')).toBeNull();
    });

    it('limits interpolated classes to supported layouts and columns', () => {
        const doc = render(gallery.replace('columns="2" layout="filmstrip"', 'columns="13" layout="carousel invalid"'));
        expect(doc.querySelector('.mu-gallery-grid.mu-gallery-cols-3')).not.toBeNull();
        expect(doc.querySelector('.invalid')).toBeNull();
    });

    it.each(['Caption', '![a](one.png) Details', '![invalid][missing]', '<img src="b.png">'])('retains unsupported content (%s)', (extra) => {
        const doc = render(gallery.replace('<!-- /gallery -->', `${extra}\n\n<!-- /gallery -->`));
        expect(doc.querySelector('.mu-gallery')).toBeNull();
        expect(doc.querySelector('img[alt="Ridge"]')).not.toBeNull();
    });

    it('copies ordinary images without control markup', () => {
        const html = getSanitizeClipboardHtml(gallery);
        expect(html).not.toMatch(/mu-gallery|<figure|<!-- gallery/);
        expect(html.match(/<img /g)).toHaveLength(4);
    });
});

describe('progress exports', () => {
    function progress(body: string): string {
        return `<!-- progress -->\n\n${body}\n\n<!-- /progress -->`;
    }

    it('counts nested tasks without including examples, raw checkboxes or unrelated lists', async () => {
        const body = [
            '## Packing',
            '- [x] Boots\n  - [ ] Socks\n- [x] Jacket',
            '~~~md\n- [x] Example\n~~~',
            '<input type="checkbox" checked>',
        ].join('\n\n');
        const { html, headings } = await new MarkdownToHtml(`${progress(body)}\n\n- [ ] Outside`).renderHtmlWithHeadings();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const bar = doc.querySelector<HTMLProgressElement>('.mu-progress > .mu-progress-summary > progress');
        expect(headings.map(item => item.slug)).toEqual(['packing']);
        expect(bar?.value).toBe(2);
        expect(bar?.max).toBe(3);
        expect(bar?.getAttribute('aria-label')).toBe('2 / 3');
        expect(doc.querySelector('.mu-progress-count')?.textContent).toBe('2 / 3');
        expect(doc.querySelector('.mu-progress-percent')?.textContent).toBe('67%');
        expect(doc.querySelector('.mu-progress pre')?.textContent).toContain('- [x] Example');
    });

    it('distinguishes zero tasks from a completed group and avoids rounding incomplete work to 100%', () => {
        const partial = `${'- [x] Ready\n'.repeat(200)}- [ ] Pending`;
        const doc = render([progress('Notes.'), progress('- [x] Done'), progress(partial)].join('\n\n'));
        expect([...doc.querySelectorAll('.mu-progress-percent')].map(item => item.textContent)).toEqual(['0%', '100%', '99%']);
        expect(doc.querySelectorAll('.mu-progress-complete')).toHaveLength(1);
        expect(doc.querySelector('.mu-progress-complete .mu-progress-count')?.textContent).toBe('1 / 1');
        expect(doc.querySelector('progress[max="1"][value="0"]')?.getAttribute('aria-label')).toBe('0 / 0');
    });

    it('preserves the task list without synthetic progress metadata when copied', () => {
        const html = getSanitizeClipboardHtml(progress('- [x] Ready\n- [ ] Pending'));
        expect(html).not.toMatch(/progress|<!--/);
        expect(html).toContain('Ready');
        expect(html).toContain('Pending');
        expect(html).toContain('checked');
    });
});

const steps = [
    '<!-- steps -->',
    '## Start',
    '- [x] Prepared\n  - [x] Inner',
    '## Assemble',
    '- [x] Frame\n  - [ ] Seat',
    '### Check bolts',
    '## Finish',
    'Ride away.',
    '<!-- /steps -->',
].join('\n\n');

describe('steps exports', () => {
    it('numbers peer headings and derives completion from every real task within each step', () => {
        const doc = render(steps);
        const buttons = [...doc.querySelectorAll<HTMLButtonElement>('.mu-steps > .mu-step-heading > .mu-step-toggle')];
        expect(buttons.map(button => button.dataset.step)).toEqual(['1', '2', '3']);
        expect(buttons.map(button => button.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false']);
        expect(buttons.every(button => button.disabled)).toBe(true);
        expect(doc.querySelectorAll('.mu-step-done')).toHaveLength(1);
        expect(doc.querySelector('.mu-step-done > h2')?.textContent).toBe('Start');
        expect(doc.querySelector('h3')?.textContent).toBe('Check bolts');
        expect(doc.querySelectorAll('.mu-steps input:checked')).toHaveLength(3);
    });

    it('copies only the original tasks and headings', () => {
        const html = getClipBoardHtml(steps);
        expect(html).not.toMatch(/mu-step|<button|<!-- steps/);
        expect(html).toContain('<h2>Start</h2>');
        expect(html).toContain('Ride away.');
    });

    it('limits step metadata to valid, positive numbers on step buttons', () => {
        const doc = render('<div data-step="1"><button data-step="2"></button><button class="mu-step-toggle" data-step="bogus"></button></div>');
        expect(doc.querySelector('[data-step]')).toBeNull();
    });
});

describe('timeline exports', () => {
    it('retains inline content, anchors and reference definitions with one node per peer heading', async () => {
        const source = `Intro.\n\n${timeline}\n\nAfter.\n\n[trail]: /ridge`;
        const { html, headings } = await new MarkdownToHtml(source).renderHtmlWithHeadings();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        expect(headings.map(item => item.slug)).toEqual(['day-1', 'trail-map', 'day-2']);
        expect(doc.querySelectorAll('.mu-rich-group.mu-timeline .mu-timeline-heading')).toHaveLength(2);
        expect(doc.querySelector('.mu-timeline-first.mu-timeline-left > #day-1 strong')?.textContent).toBe('Day');
        expect(doc.querySelector('.mu-timeline-left > #trail-map')).not.toBeNull();
        expect(doc.querySelector('.mu-timeline-left a')?.getAttribute('href')).toBe('/ridge');
        expect(doc.querySelector('.mu-timeline-left code')?.textContent).toContain('<!-- /timeline -->');
        expect(doc.querySelector('.mu-timeline-last.mu-timeline-right blockquote')?.textContent).toContain('Enjoy the view.');
        expect(doc.querySelector('.mu-timeline')?.nextElementSibling?.textContent).toBe('After.');
    });

    it('handles multiple groups, Setext headings, and literal markup in code', () => {
        const setext = '<!-- timeline -->\n\nMorning\n===\n\nEvening\n===\n\n<!-- /timeline -->';
        const doc = render(`${setext}\n\n${timeline}\n\n~~~md\n${setext}\n~~~`);
        expect(doc.querySelectorAll('.mu-timeline')).toHaveLength(2);
        expect(doc.querySelectorAll('.mu-timeline-heading h1')).toHaveLength(2);
        expect(doc.querySelectorAll('.mu-timeline-left h1')).toHaveLength(0);
        expect(doc.querySelector(':scope > pre')?.textContent).toContain(setext);
    });

    it('keeps a self-contained timeline inside a disclosure or tab without capturing unrelated boundaries', () => {
        const fold = render(`<!-- fold -->\n\n## Notes\n\n${timeline}\n\n<!-- /fold -->`);
        expect(fold.querySelector('.mu-export-fold .mu-timeline')).not.toBeNull();
        const tabs = render(`<!-- tabs -->\n\n## | Notes\n\n${timeline}\n\n<!-- /tabs -->`);
        expect(tabs.querySelector('.mu-timeline')).not.toBeNull();
        const crossing = render(timeline.replace('### Day 2', '<!-- tabs -->\n\n### Day 2'));
        expect(crossing.querySelector('.mu-timeline')).toBeNull();
    });

    it.each([getClipBoardHtml, getSanitizeClipboardHtml])('copies ordinary headings and body without layout comments', (copy) => {
        const html = copy(timeline);
        expect(html).not.toContain('<!-- timeline');
        expect(html).not.toContain('mu-timeline');
        expect(html).toContain('<h3><strong>Day</strong> 1</h3>');
        expect(html).toContain('Enjoy the view.');
    });

    it.each([
        timeline.replace(/<!-- \/timeline -->$/, ''),
        timeline.replace('### Day 2', '#### Day 2'),
        timeline.replace('### Day 2', '<!-- timeline -->\n\n### Day 2'),
    ])('keeps invalid input readable without layout wrappers', (source) => {
        const doc = render(source);
        expect(doc.querySelector('.mu-timeline')).toBeNull();
        expect(doc.querySelector('h3 strong')?.textContent).toBe('Day');
        expect(doc.querySelector('blockquote')?.textContent).toContain('Enjoy the view.');
    });
});
