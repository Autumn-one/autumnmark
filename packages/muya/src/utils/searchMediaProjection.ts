export const SEARCH_MEDIA_SENTINEL = '\uE400';
export const MAX_MEDIA_HEADER_CHARS = 8 * 1024;

export interface ISearchMediaSpan {
    /** Half-open UTF-16 source range; offset addresses the single projected character. */
    start: number;
    end: number;
    offset: number;
    kind: 'image' | 'video' | 'media';
    /** Absolute file offset, retained when the search cache converts ranges to line columns. */
    compactStart?: number;
}

export interface ISearchTextProjection {
    text: string;
    sourceLength: number;
    spans: ISearchMediaSpan[];
}

export interface ISearchProjectionChunk {
    text: string;
    spans: ISearchMediaSpan[];
}

export class SearchMediaLimit extends Error {
    constructor() {
        super('Embedded media header exceeds the search limit');
    }
}

const prefixes = ['data:image/', 'data:video/', 'data:application/x-excalidraw;'];
const header = /^data:(?:(image|video)\/[\w.+-]+(?:;[\w-]+=[\w.%+-]+)*|application\/x-excalidraw);base64,$/i;
const nonPayload = /[^A-Z0-9+/]/gi;
const compactEnd = /[^\u00A1-\uD7FF\uE000-\uFFEE]|\s/g;
// A tag and the shortest possible record (16 checksum bytes and one image byte).
const compactHeader = /^am3:[\u00A1-\u01FF][\u00A1-\uD7FF\uE000-\uFFEE]{9}/;
const compactHeaderLength = 14;

type TSearchToken
    = | { type: 'text'; end: number }
        | { type: 'compact' | 'base64' | 'reference'; kind: ISearchMediaSpan['kind']; end: number };

function plainTextEnd(input: string, cursor: number, final: boolean) {
    if (!final) {
        for (let size = Math.min(4, input.length - cursor); size > 0; size--) {
            const tail = input.slice(-size).toLowerCase();
            if ('data:'.startsWith(tail) || 'am3:'.startsWith(tail))
                return input.length - size;
        }
    }
    return input.length;
}

function dataToken(input: string, payload: number, kind: ISearchMediaSpan['kind'], final: boolean): TSearchToken | undefined {
    if (payload === input.length && !final)
        return;
    if (/[A-Z0-9+/]/i.test(input[payload] ?? ''))
        return { type: 'base64', kind, end: payload };
    if (kind === 'video' || kind === 'image') {
        const size = input[payload] === '\uE200' && kind === 'video' ? 18 : input[payload] === '~' ? 70 : 0;
        if (!final && input.length - payload < size)
            return;
        const reference = input.slice(payload, payload + size);
        const pattern = kind === 'image' ? /^~ami-[a-f\d]{64}~$/i : /^(?:\uE200[\uE300-\uE3FF]{16}\uE201|~amv-[a-f\d]{64}~)$/i;
        if (pattern.test(reference))
            return { type: 'reference', kind, end: payload + size };
    }
    return { type: 'text', end: payload };
}

/** An incomplete header remains pending until the next chunk can disambiguate it from plain text. */
function readCandidate(input: string, cursor: number, final: boolean): TSearchToken | undefined {
    const prefix = input.slice(cursor, cursor + 32).toLowerCase();
    if (prefix.startsWith('am3:')) {
        if (!final && input.length - cursor < compactHeaderLength)
            return;
        const start = input.slice(cursor, cursor + compactHeaderLength);
        return compactHeader.test(start) && !/\s/.test(start)
            ? { type: 'compact', kind: 'image', end: cursor + 4 }
            : { type: 'text', end: cursor + 4 };
    }
    if (!prefixes.some(value => prefix.startsWith(value))) {
        if (!final && prefixes.some(value => value.startsWith(prefix)))
            return;
        return { type: 'text', end: cursor + 5 };
    }
    let comma = cursor;
    while (comma < input.length && comma - cursor <= MAX_MEDIA_HEADER_CHARS && /[\w.%+;=:/-]/.test(input[comma]))
        comma++;
    if (comma - cursor > MAX_MEDIA_HEADER_CHARS)
        throw new SearchMediaLimit();
    if (comma === input.length && !final)
        return;
    const metadata = input[comma] === ',' ? header.exec(input.slice(cursor, comma + 1)) : null;
    if (!metadata)
        return { type: 'text', end: cursor + 5 };
    const kind = metadata[1]?.toLowerCase() as 'image' | 'video' | undefined;
    return dataToken(input, comma + 1, kind ?? 'media', final);
}

/** Incremental, single-line projection with bounded lookahead for unfinished headers. */
export class StreamingMediaProjector {
    private _pending = '';
    private _source = 0;
    private _projected = 0;
    private _media: Omit<ISearchMediaSpan, 'end'> | undefined;
    private _padding = 0;

    push(chunk: string, final = false): ISearchProjectionChunk {
        const input = this._pending + chunk;
        this._pending = '';
        const parts: string[] = [];
        const spans: ISearchMediaSpan[] = [];
        let cursor = 0;
        const emit = (text: string) => {
            parts.push(text);
            this._projected += text.length;
        };
        const complete = () => {
            if (!this._media)
                return;
            spans.push({ ...this._media, end: this._source + cursor });
            emit(SEARCH_MEDIA_SENTINEL);
            this._media = undefined;
            this._padding = 0;
        };
        while (cursor < input.length) {
            if (this._media) {
                if (!this._padding) {
                    const delimiter = this._media.compactStart !== undefined ? compactEnd : nonPayload;
                    delimiter.lastIndex = cursor;
                    const end = delimiter.exec(input);
                    cursor = end ? end.index : input.length;
                }
                while (this._media.compactStart === undefined && this._padding < 2 && input[cursor] === '=') {
                    cursor++;
                    this._padding++;
                }
                if (cursor === input.length && !final && this._padding < 2)
                    break;
                complete();
                continue;
            }
            const candidate = /data:|am3:/gi;
            candidate.lastIndex = cursor;
            const found = candidate.exec(input);
            if (!found) {
                const end = plainTextEnd(input, cursor, final);
                emit(input.slice(cursor, end));
                cursor = end;
                break;
            }
            emit(input.slice(cursor, found.index));
            cursor = found.index;
            const token = readCandidate(input, cursor, final);
            if (!token)
                break;
            if (token.type === 'text') {
                emit(input.slice(cursor, token.end));
            }
            else {
                const start = this._source + cursor;
                this._media = { kind: token.kind, start, offset: this._projected };
                if (token.type === 'compact')
                    this._media.compactStart = start;
            }
            cursor = token.end;
            if (token.type === 'reference')
                complete();
        }
        if (final) {
            complete();
            emit(input.slice(cursor));
            cursor = input.length;
        }
        this._pending = input.slice(cursor);
        this._source += cursor;
        return { text: parts.join(''), spans };
    }
}

export function projectSearchText(text: string): ISearchTextProjection {
    if (!/data:|am3:/i.test(text))
        return { text, sourceLength: text.length, spans: [] };
    const projected = new StreamingMediaProjector().push(text, true);
    return { ...projected, sourceLength: text.length };
}

function firstAtOrAfter(spans: readonly ISearchMediaSpan[], start: number): number {
    let low = 0;
    let high = spans.length;
    while (low < high) {
        const middle = (low + high) >>> 1;
        if (spans[middle].offset < start)
            low = middle + 1;
        else high = middle;
    }
    return low;
}

export function coversSearchMedia(spans: readonly ISearchMediaSpan[], start: number, end: number): boolean {
    const next = spans[firstAtOrAfter(spans, start)];
    return !!next && next.offset < end;
}

export function searchSourceOffset(spans: readonly ISearchMediaSpan[], offset: number): number {
    const previous = spans[firstAtOrAfter(spans, offset) - 1];
    return previous ? offset + previous.end - previous.offset - 1 : offset;
}

export function searchProjectedOffset(spans: readonly ISearchMediaSpan[], offset: number): number {
    let low = 0;
    let high = spans.length;
    while (low < high) {
        const middle = (low + high) >>> 1;
        if (spans[middle].end <= offset)
            low = middle + 1;
        else high = middle;
    }
    const next = spans[low];
    if (next && offset > next.start)
        return next.offset;
    const previous = spans[low - 1];
    return previous ? offset - (previous.end - previous.offset - 1) : offset;
}

/** Capture ranges include lookaround captures, which may lie outside the complete match. */
export function safeSearchMatch(spans: readonly ISearchMediaSpan[], result: RegExpExecArray, offset = 0): boolean {
    const ranges = result.indices ?? [[result.index, result.index + result[0].length]];
    if (ranges.some(range => range && coversSearchMedia(spans, offset + range[0], offset + range[1])))
        return false;
    return !!result.indices || !spans.length || !result.slice(1).some(value => value?.includes(SEARCH_MEDIA_SENTINEL));
}
