import type { TState } from './types';
import { mediaPayloads } from '../utils/mediaPayloads';

const minimumPayloadLength = 64 * 1024;

// Prism can wrap digits or punctuation in separate spans inside a code example.
function letterIndex(index: number) {
    let value = '';
    do {
        value = String.fromCharCode(97 + index % 26) + value;
        index = Math.floor(index / 26);
    } while (index);
    return value;
}

export interface IMarkdownSourceProjection {
    markdown: string;
    sourceOffset: (offset: number | null) => number | null;
    restoreText: (text: string) => string;
    restore: (state: TState[], offsets: Array<number | null>) => { state: TState[]; offsets: Array<number | null> };
}

export function projectMarkdownMedia(source: string): IMarkdownSourceProjection | undefined {
    if (source.length < minimumPayloadLength || !/data:(?:image\/|video\/|application\/x-excalidraw)|am3:/i.test(source))
        return;
    let prefix = 'AutumnMediaPayload';
    while (source.includes(prefix)) prefix += 'Q';

    const payloads = new Map<string, string>();
    const parts: string[] = [];
    const spans: Array<{ start: number; end: number; shift: number }> = [];
    let cursor = 0;
    let shift = 0;
    for (const { start: offset, end } of mediaPayloads(source, minimumPayloadLength)) {
        const start = offset - shift;
        const reference = `${prefix}${letterIndex(payloads.size)}Z`;
        spans.push({ start, end: start + reference.length, shift });
        payloads.set(reference, source.slice(offset, end));
        parts.push(source.slice(cursor, offset), reference);
        cursor = end;
        shift += end - offset - reference.length;
    }
    if (!payloads.size)
        return;
    parts.push(source.slice(cursor));
    const references = new RegExp(`${prefix}[a-z]+Z`, 'g');
    const restoreText = (text: string) => text.replace(references, ref => payloads.get(ref) ?? ref);

    // Parse a display copy. Editor state and its offsets still address the byte-preserving source.
    const restoreValue = (value: unknown): unknown => {
        if (typeof value === 'string')
            return restoreText(value);
        if (Array.isArray(value))
            return value.map(restoreValue);
        if (value && typeof value === 'object')
            return Object.fromEntries(Object.entries(value).map(([key, item]) => [restoreText(key), restoreValue(item)]));
        return value;
    };
    const sourceOffset = (offset: number | null) => {
        if (offset === null)
            return null;
        let low = 0;
        let high = spans.length;
        while (low < high) {
            const middle = (low + high) >>> 1;
            if (spans[middle].end <= offset)
                low = middle + 1;
            else high = middle;
        }
        const next = spans[low];
        if (!next)
            return offset + shift;
        return Math.min(offset, next.start) + next.shift;
    };
    return {
        markdown: parts.join(''),
        sourceOffset,
        restoreText,
        restore: (state, offsets) => ({ state: state.map(node => restoreValue(node) as TState), offsets: offsets.map(sourceOffset) }),
    };
}
