import type { MarkedExtension, Parser, Token, Tokens } from 'marked';
import type { IChartData } from '../../chartData.js';
import type { IRichGroup } from '../../richBlocks';
import { walkTokens } from 'marked';
import { contentTabsMarker } from '../../contentTabs';
import { foldBlockMarker } from '../../foldBlocks';
import { escapeHTML } from '../../index';
import { columnRatios, columnTracks, findRichGroups, isColumnSeparator, progressValue, richBlockMarker, timelineClasses } from '../../richBlocks';
import { quizList, renderQuiz } from './quiz';
import { readChartTable, renderTableChart } from './tableChart';

interface IRichToken {
    type: 'richBlock';
    raw: string;
    group: IRichGroup;
    tokens: Token[];
    chart?: IChartData;
}

function taskCounts(tokens: Token[]) {
    let total = 0;
    let checked = 0;
    walkTokens(tokens, (token) => {
        if (token.type === 'list_item' && token.task) {
            total++;
            if (token.checked)
                checked++;
        }
    });
    return { total, checked, complete: total > 0 && total === checked };
}

function progressSummary(tokens: Token[]): string {
    const { total, checked, complete } = taskCounts(tokens);
    const count = `${checked} / ${total}`;
    return `<div class="mu-progress-summary${complete ? ' mu-progress-complete' : ''}">`
        + `<span class="mu-progress-count">${count}</span>`
        + `<progress max="${total || 1}" value="${checked}" aria-label="${count}"></progress>`
        + `<strong class="mu-progress-percent">${progressValue(checked, total)}%</strong></div>`;
}

function imageTokens(token: Token): Tokens.Image[] | undefined {
    if (token.type !== 'paragraph' || !token.tokens || !token.raw.trimStart().startsWith('!['))
        return;
    const images: Tokens.Image[] = [];
    for (const child of token.tokens) {
        if (child.type === 'br' || !child.raw.trim())
            continue;
        if (child.type !== 'image' || !child.href)
            return;
        images.push(child as Tokens.Image);
    }
    return images;
}

function renderImages(group: IRichGroup, tokens: Token[], parser: Parser): string {
    const compare = group.kind === 'compare';
    const figures = tokens.flatMap(token => imageTokens(token) ?? []).map((image, index) => {
        const fallback = compare ? ['Before', 'After'][index] : '';
        const label = image.title || parser.parseInline(image.tokens, parser.textRenderer) || fallback;
        return `<figure class="mu-${group.kind}-item">${parser.parseInline([image])}<figcaption>${escapeHTML(label)}</figcaption></figure>`;
    });
    if (compare)
        return `<div class="mu-rich-group mu-compare">${figures.join('')}</div>\n`;
    const { layout, columns } = group.options;
    const mode = ['masonry', 'carousel', 'filmstrip'].includes(layout) ? layout : 'grid';
    const width = /^[1-6]$/.test(columns) ? columns : '3';
    return `<div class="mu-rich-group mu-gallery mu-gallery-${mode} mu-gallery-cols-${width}"><div class="mu-gallery-list">${figures.join('')}</div></div>\n`;
}

function renderColumns(group: IRichGroup, tokens: Token[], parser: Parser, clipboard: boolean): string {
    let start = 0;
    const columns = [...group.separators, group.end].map((boundary) => {
        const end = boundary - group.start - 1;
        const body = parser.parse(tokens.slice(start, end));
        start = end + 1;
        return clipboard ? body : `<div class="mu-column">${body}</div>`;
    });
    if (clipboard)
        return columns.join('');
    const tracks = columnTracks(columnRatios(group));
    return `<div class="mu-rich-group mu-columns" style="grid-template-columns: ${tracks}">${columns.join('')}</div>\n`;
}

function renderKanban(group: IRichGroup, tokens: Token[], parser: Parser): string {
    const columns = group.headings.map((heading, index) => {
        const offset = heading - group.start - 1;
        const end = (group.headings[index + 1] ?? group.end) - group.start - 1;
        const title = parser.parse([tokens[offset]]);
        const lists = tokens.slice(offset + 1, end);
        const count = lists.reduce((sum, list) => sum + (list.type === 'list' ? list.items.length : 0), 0);
        const body = count ? parser.parse(lists) : '<div class="mu-kanban-empty" aria-hidden="true"></div>';
        // Keep the count outside the heading so it cannot change exported anchors or TOC labels.
        return `<div class="mu-kanban-column">${title}<span class="mu-kanban-count">${count}</span>${body}</div>`;
    });
    return `<div class="mu-rich-group mu-kanban">${columns.join('')}</div>\n`;
}

function groupRichTokens(tokens: Token[]): void {
    if (!tokens.some(token => token.type === 'html' && richBlockMarker(token.raw)))
        return;

    const blocks = tokens.filter(token => token.type !== 'space');
    const charts = new Map<Token, IChartData>();
    for (const [index, token] of blocks.entries()) {
        if (token.type !== 'table' || blocks[index - 1]?.type !== 'html')
            continue;
        const opener = richBlockMarker(blocks[index - 1].raw);
        if (opener?.kind === 'chart' && !opener.closing) {
            const data = readChartTable(token as Tokens.Table);
            if (data)
                charts.set(token, data);
        }
    }
    const groups = findRichGroups(blocks.map((token, index) => ({
        marker: token.type === 'html' ? richBlockMarker(token.raw) : undefined,
        boundary: token.type === 'html' && Boolean(contentTabsMarker(token.raw) || foldBlockMarker(token.raw)),
        separator: token.type === 'html' && isColumnSeparator(token.raw),
        heading: token.type === 'heading' ? token.depth : undefined,
        images: imageTokens(token)?.length,
        cards: token.type === 'list' ? token.items.length : undefined,
        paragraph: token.type === 'paragraph' && Boolean(token.text.trim()),
        ...(blocks[index - 1]?.type === 'heading' ? quizList(token) : undefined),
        chart: charts.has(token),
    })));
    if (!groups.length)
        return;

    // Leave the original token array in place so marked retains its reference definitions.
    const starts = new Map(groups.map(group => [blocks[group.start], group]));
    const result: Token[] = [];
    let closing: Token | undefined;
    for (const token of tokens) {
        if (closing) {
            if (token === closing)
                closing = undefined;
            continue;
        }
        const group = starts.get(token);
        if (group) {
            result.push({
                type: 'richBlock',
                raw: token.raw,
                group,
                tokens: blocks.slice(group.start + 1, group.end),
                chart: charts.get(blocks[group.start + 1]),
            });
            closing = blocks[group.end];
        }
        else {
            result.push(token);
        }
    }
    tokens.length = 0;
    for (const token of result)
        tokens.push(token);
}

export default function richBlocksExtension(clipboard = false): MarkedExtension {
    return {
        hooks: {
            processAllTokens(tokens) {
                groupRichTokens(tokens);
                return tokens;
            },
        },
        extensions: [{
            name: 'richBlock',
            childTokens: ['tokens'],
            renderer(token) {
                const { group, tokens, chart } = token as IRichToken;
                if (group.kind === 'columns')
                    return renderColumns(group, tokens, this.parser, clipboard);
                if (group.kind === 'quiz')
                    return renderQuiz(group, tokens, this.parser, clipboard);
                if (clipboard)
                    return this.parser.parse(tokens);
                if (group.kind === 'kanban')
                    return renderKanban(group, tokens, this.parser);
                if (group.kind === 'chart')
                    return chart ? renderTableChart(group, chart, this.parser.parse(tokens)) : this.parser.parse(tokens);
                if (group.kind === 'progress')
                    return `<div class="mu-rich-group mu-progress">${progressSummary(tokens)}${this.parser.parse(tokens)}</div>\n`;
                if (group.kind === 'gallery' || group.kind === 'compare')
                    return renderImages(group, tokens, this.parser);

                const steps = group.kind === 'steps';
                let section = -1;
                const items = tokens.map((child, offset) => {
                    const index = group.start + offset + 1;
                    if (index === group.headings[section + 1])
                        section++;
                    const classes = timelineClasses(group, index, section);
                    let toggle = '';
                    if (steps && index === group.headings[section]) {
                        const next = group.headings[section + 1] ?? group.end;
                        const { complete } = taskCounts(tokens.slice(offset + 1, next - group.start - 1));
                        if (complete)
                            classes.push('mu-step-done');
                        const number = section + 1;
                        toggle = `<button type="button" disabled class="mu-step-toggle" data-step="${number}" aria-label="${number}" aria-pressed="${complete}"></button>`;
                    }
                    return `<div class="${classes.join(' ')}">${toggle}${this.parser.parse([child])}</div>`;
                });
                return `<div class="mu-rich-group mu-timeline${steps ? ' mu-steps' : ''}">${items.join('')}</div>\n`;
            },
        }],
    };
}
