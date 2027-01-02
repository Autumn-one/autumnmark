import type { TState } from '../state/types';
import { contentTabsMarker } from './contentTabs';
import { foldBlockMarker } from './foldBlocks';

const attributes = {
    timeline: ['layout'],
    steps: [],
    progress: [],
    gallery: ['layout', 'columns'],
    compare: [],
    columns: ['ratio'],
    chart: ['type', 'title', 'view'],
    kanban: [],
    quiz: ['type'],
} as const;

export type TRichBlockName = keyof typeof attributes;

export function isRichBlockName(value: string): value is TRichBlockName {
    return Object.hasOwn(attributes, value);
}

export interface IRichMarker {
    kind: TRichBlockName;
    closing: boolean;
    options: Record<string, string>;
}

export interface IRichDescriptor {
    marker?: IRichMarker;
    heading?: number;
    boundary?: boolean;
    space?: boolean;
    images?: number;
    separator?: boolean;
    chart?: boolean;
    cards?: number;
    quiz?: boolean;
    correct?: number;
    paragraph?: boolean;
}

export interface IRichGroup {
    kind: TRichBlockName;
    options: Record<string, string>;
    start: number;
    end: number;
    headings: number[];
    separators: number[];
}

export function isColumnSeparator(source: string): boolean {
    return /^ {0,3}<!--[ \t]*col(?:umn)?[ \t]*-->[ \t]*(?:\r?\n)*$/.test(source);
}

export const MIN_COLUMN_PERCENT = 12;

export function columnRatios(group: IRichGroup): number[] {
    const parts = group.options.ratio?.split(':') ?? [];
    const n = group.separators.length + 1;
    const equal = Array.from<number>({ length: n }).fill(1);
    if (parts.length !== n || parts.some(part => !/^[1-9]\d{0,4}$/.test(part)))
        return equal;
    const values = parts.map(Number);
    const sum = values.reduce((a, b) => a + b, 0);
    return values.every(width => width <= 10000 && width * 100 >= sum * MIN_COLUMN_PERCENT) ? values : equal;
}

export function columnTracks(widths: readonly number[]): string {
    return widths.map(width => `minmax(0, ${width}fr)`).join(' ');
}

const fieldPattern = /[ \t]+([a-z][\w-]*)=(?:"([^"]*)"|'([^']*)'|([^\s"'<>]+))/y;

export function columnSource(source: string, widths: number[]): string {
    const ratio = widths.join(':');
    const fields = new RegExp(fieldPattern);
    fields.lastIndex = source.indexOf('columns') + 'columns'.length;
    let result: string | undefined;
    for (;;) {
        const field = fields.exec(source);
        if (!field)
            break;
        if (field[1] === 'ratio') {
            const previous = field[2] ?? field[3] ?? field[4];
            const end = fields.lastIndex - (field[4] === undefined ? 1 : 0);
            result = source.slice(0, end - previous.length) + ratio + source.slice(end);
        }
    }
    return result ?? source.replace(/columns/, `columns ratio="${ratio}"`);
}

export function richBlockMarker(text: string): IRichMarker | undefined {
    const match = /^ {0,3}<!--[ \t]*(\/?)([a-z]+)((?:[ \t][^\r\n]*)?)-->[ \t]*(?:\r?\n)*$/.exec(text);
    if (!match || !isRichBlockName(match[2]) || match[3].includes('--'))
        return;
    const kind = match[2];
    const closing = Boolean(match[1]);
    const options: Record<string, string> = {};
    const allowed: readonly string[] = attributes[kind];
    const fields = match[3].trimEnd();
    const pair = new RegExp(fieldPattern);
    while (pair.lastIndex < fields.length) {
        const entry = pair.exec(fields);
        if (!entry || closing)
            return;
        const [, key, double, single, bare] = entry;
        if (allowed.includes(key))
            options[key] = double ?? single ?? bare;
    }
    return { kind, closing, options };
}

function sectionHeadings(blocks: readonly IRichDescriptor[], group: IRichGroup): number[] {
    let level: number | undefined;
    const headings: number[] = [];
    for (let index = group.start + 1; index < group.end; index++) {
        const block = blocks[index];
        if (block.space)
            continue;
        if (level === undefined) {
            level = block.heading;
            if (!level)
                return [];
        }
        if (block.heading === level)
            headings.push(index);
        else if (group.kind === 'kanban' && block.cards === undefined)
            return [];
    }
    return headings;
}

function columnBoundaries(blocks: readonly IRichDescriptor[], group: IRichGroup): number[] {
    let hasBody = false;
    const separators: number[] = [];
    for (let i = group.start + 1; i < group.end; i++) {
        if (blocks[i].separator) {
            if (!hasBody || separators.length >= 3)
                return [];
            separators.push(i);
            hasBody = false;
        }
        else if (!blocks[i].space) {
            hasBody = true;
        }
    }
    return hasBody ? separators : [];
}

function quizHeadings(blocks: readonly IRichDescriptor[], group: IRichGroup): number[] {
    const headings: number[] = [];
    const level = blocks[group.start + 1]?.heading;
    const mode = group.options.type;
    for (let index = group.start + 1; index < group.end;) {
        if (!level || blocks[index].heading !== level || index + 1 >= group.end)
            return [];
        const list = blocks[index + 1];
        const correct = list.correct ?? 0;
        if (!list.quiz || !correct || (mode === 'single' && correct !== 1) || (mode === 'multiple' && correct < 2))
            return [];
        headings.push(index);
        index += blocks[index + 2]?.paragraph ? 3 : 2;
    }
    return headings;
}

function completeGroup(blocks: readonly IRichDescriptor[], group: IRichGroup): boolean {
    if (group.kind === 'quiz')
        return group.headings.length > 0;
    if (group.kind === 'chart')
        return group.end === group.start + 2 && blocks[group.start + 1].chart === true;
    if (group.kind === 'columns')
        return group.separators.length > 0;
    if (group.kind === 'progress')
        return true;
    if (group.kind === 'gallery' || group.kind === 'compare') {
        let count = 0;
        for (let index = group.start + 1; index < group.end; index++) {
            if (blocks[index].space)
                continue;
            const images = blocks[index].images;
            if (!images)
                return false;
            count += images;
        }
        return group.kind === 'compare' ? count === 2 : count > 0;
    }
    return group.headings.length >= 2;
}

/** Pair markers before validating the body: a slash query can temporarily invalidate a preview. */
function pairedRichGroups<T>(blocks: readonly T[], describe: (block: T) => IRichDescriptor | undefined): IRichGroup[] {
    const groups: IRichGroup[] = [];
    let opener: IRichGroup | undefined;
    let depth = 0;
    for (let index = 0; index < blocks.length; index++) {
        const descriptor = describe(blocks[index]);
        if (!descriptor)
            continue;
        const { marker, boundary } = descriptor;
        if (boundary)
            opener = undefined;
        if (!marker)
            continue;
        if (!marker.closing) {
            opener = depth ? undefined : { kind: marker.kind, options: marker.options, start: index, end: -1, headings: [], separators: [] };
            depth++;
        }
        else if (depth > 0) {
            depth--;
            if (!depth && opener?.kind === marker.kind) {
                opener.end = index;
                groups.push(opener);
            }
            opener = undefined;
        }
    }
    return groups;
}

export function richBlockRanges(state: readonly TState[]) {
    return pairedRichGroups(state, block => block.name === 'html-block'
        ? { marker: richBlockMarker(block.text), boundary: Boolean(contentTabsMarker(block.text) || foldBlockMarker(block.text)) }
        : undefined);
}

/** Keep incomplete and overlapping groups in source order without hiding any of their markers. */
export function findRichGroups(blocks: readonly IRichDescriptor[]): IRichGroup[] {
    return pairedRichGroups(blocks, block => block).filter((group) => {
        if (group.kind === 'timeline' || group.kind === 'steps' || group.kind === 'kanban')
            group.headings = sectionHeadings(blocks, group);
        if (group.kind === 'columns')
            group.separators = columnBoundaries(blocks, group);
        if (group.kind === 'quiz')
            group.headings = quizHeadings(blocks, group);
        return completeGroup(blocks, group);
    });
}

/** Reserve the full bar for a finished list, including when only one of many tasks is left. */
export function progressValue(checked: number, total: number): number {
    if (!total || !checked)
        return 0;
    return checked === total ? 100 : Math.min(99, Math.max(1, Math.round(100 * checked / total)));
}

export function timelineClasses(group: IRichGroup, index: number, section: number, alternate = group.options.layout === 'alternate'): string[] {
    const classes = ['mu-timeline-item'];
    if (group.headings[section] === index)
        classes.push('mu-timeline-heading');
    if (group.kind === 'steps') {
        classes.push('mu-step-item');
        if (group.headings[section] === index)
            classes.push('mu-step-heading');
    }
    if (group.start + 1 === index)
        classes.push('mu-timeline-first');
    if (group.end - 1 === index)
        classes.push('mu-timeline-last');
    if (alternate)
        classes.push(section % 2 === 0 ? 'mu-timeline-left' : 'mu-timeline-right');
    return classes;
}
