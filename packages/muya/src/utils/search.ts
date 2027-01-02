import type { IMatch, ISearchOption } from '../search/types';
import type { ISearchTextProjection } from './searchMediaProjection';
import { graphemeClusters } from '.';
import { coversSearchMedia, projectSearchText, safeSearchMatch, searchSourceOffset } from './searchMediaProjection';
import { hasWordBoundaries, searchPattern } from './searchPattern';

export { projectSearchText } from './searchMediaProjection';

export interface IStringMatch {
    match: string;
    subMatches: (string | undefined)[];
    index: number;
    ambiguousCaptures?: number[];
}

const captureIndices = new WeakMap<IStringMatch, RegExpIndicesArray>();

function isHighSurrogate(code: number) {
    return code >= 0xD800 && code <= 0xDBFF;
}

function isLowSurrogate(code: number) {
    return code >= 0xDC00 && code <= 0xDFFF;
}

function splitsSurrogatePair(text: string, index: number) {
    return isHighSurrogate(text.charCodeAt(index - 1)) && isLowSurrogate(text.charCodeAt(index));
}

function execAll(regexp: RegExp, text: string, projection: ISearchTextProjection, wholeWord: boolean): IStringMatch[] {
    const matches: IStringMatch[] = [];
    let result: RegExpExecArray | null;

    // eslint-disable-next-line no-cond-assign
    while ((result = regexp.exec(text)) !== null) {
        const [match, ...subMatches] = result;
        const { index } = result;
        // Zero-width matches do not advance RegExp.lastIndex. Step over the full surrogate pair
        // to avoid repeated matches and editor freezes.
        if (match === '')
            regexp.lastIndex = index + (regexp.unicode && splitsSurrogatePair(text, index + 1) ? 2 : 1);

        if (wholeWord && !regexp.unicode && !hasWordBoundaries(text, index, index + match.length)) {
            regexp.lastIndex = index + 1;
            continue;
        }
        if (safeSearchMatch(projection.spans, result)) {
            const item = { match, subMatches, index };
            if (result.indices && subMatches.length)
                captureIndices.set(item, result.indices);
            matches.push(item);
        }
    }

    return matches;
}

// Below U+0300, where combining marks start, every character other than the CR
// of a CR LF pair is a grapheme cluster of its own.
function mayHaveMultiUnitClusters(text: string) {
    for (let i = 0; i < text.length; i++) {
        const code = text.charCodeAt(i);
        if (code >= 0x300 || code === 0x0D)
            return true;
    }

    return false;
}

// Align replacements to visible grapheme clusters; partial replacements can leave unencodable surrogates.
function alignToGraphemeClusters(text: string, matches: IStringMatch[], expand: boolean): IStringMatch[] {
    if (!matches.length || !mayHaveMultiUnitClusters(text))
        return matches;

    const isBoundary = Array.from<boolean>({ length: text.length + 1 }).fill(false);
    for (const { start } of graphemeClusters(text))
        isBoundary[start] = true;
    isBoundary[text.length] = true;

    const aligned: IStringMatch[] = [];
    let origin: IStringMatch | undefined;
    let firstEnd = 0;
    let combined = false;
    const finish = () => {
        const item = aligned.at(-1);
        if (!origin || !item || !origin.subMatches.length || (item.index === origin.index && item.match === origin.match))
            return;
        const indices = captureIndices.get(origin);
        const originalStart = origin.index;
        const originalEnd = originalStart + origin.match.length;
        const end = item.index + item.match.length;
        const merged = end > firstEnd;
        const ambiguous: number[] = [];
        item.subMatches = origin.subMatches.map((group, i) => {
            const range = indices?.[i + 1];
            if (range) {
                const [left, right] = range;
                if (left === originalStart && right === originalEnd)
                    return item.match;
                if (left === right) {
                    const inside = left >= item.index && left < end;
                    if (inside && (combined || left < originalStart || left >= originalEnd))
                        ambiguous.push(i + 1);
                    return group;
                }
                if (right <= item.index || left >= end)
                    return group;
                const crossesCluster = (!isBoundary[left] && left !== originalStart) || (!isBoundary[right] && right !== originalEnd);
                if (!merged && !crossesCluster && left >= originalStart && right <= originalEnd)
                    return text.slice(left === originalStart ? item.index : left, right === originalEnd ? end : right);
            }
            else if (!combined && indices && group === undefined) {
                return group;
            }
            ambiguous.push(i + 1);
            return group;
        });
        if (ambiguous.length)
            item.ambiguousCaptures = ambiguous;
    };
    for (const match of matches) {
        let start = match.index;
        let end = start + match.match.length;
        if (!isBoundary[start] || !isBoundary[end]) {
            if (!expand || start === end)
                continue;

            while (!isBoundary[start])
                start--;
            while (!isBoundary[end])
                end++;
        }

        const previous = aligned[aligned.length - 1];
        const previousEnd = previous ? previous.index + previous.match.length : 0;
        // Expanded matches can overlap; merge them so each character is
        // replaced once.
        if (previous && start < previousEnd) {
            combined = true;
            if (end > previousEnd)
                previous.match = text.slice(previous.index, end);

            continue;
        }

        finish();
        combined = false;
        firstEnd = end;
        origin = match;
        aligned.push({ ...match, match: text.slice(start, end), index: start });
    }
    finish();
    return aligned;
}

// User patterns get the Unicode flag so `.` and character classes match an
// emoji whole. Patterns that are only valid without it (e.g. `\-`) fall back to
// the plain flags.
function createSearchRegExp(source: string, flags: string, isRegexp: boolean, wholeWord: boolean): RegExp | null {
    const candidates = [flags, flags.replace('d', '')];
    for (const candidate of candidates) {
        try {
            return searchPattern(source, candidate, wholeWord, isRegexp);
        }
        catch {
        }
    }

    return null;
}

export function createStringMatcher(value: string, options: ISearchOption): (text: string) => IStringMatch[] {
    const matcher = createProjectedStringMatcher(value, options);
    return text => matcher({ text, sourceLength: text.length, spans: [] });
}

export function createProjectedStringMatcher(value: string, options: ISearchOption): (projection: ISearchTextProjection) => IStringMatch[] {
    const { isCaseSensitive, isWholeWord, isRegexp } = options;

    const SPECIAL_CHAR_REG = /[[\]\\^$.|?*+(){}/]/g;

    let regStr = value;
    let flag = 'gd';

    if (!isCaseSensitive)
        flag += 'i';

    if (!isRegexp) {
        regStr = value.replace(SPECIAL_CHAR_REG, (p) => {
            return p === '\\' ? '\\\\' : `\\${p}`;
        });
    }

    const regexp = createSearchRegExp(regStr, flag, !!isRegexp, !!isWholeWord);

    return regexp
        ? (projection) => {
                const { text, spans } = projection;
                const matches = alignToGraphemeClusters(text, execAll(regexp, text, projection, !!isWholeWord), !!isRegexp);
                return matches.filter(match => !coversSearchMedia(spans, match.index, match.index + match.match.length))
                    .map(match => ({ ...match, index: searchSourceOffset(spans, match.index) }));
            }
        : () => [];
}

export function matchSearchText(text: string, value: string, options: ISearchOption): IStringMatch[] {
    return createProjectedStringMatcher(value, options)(projectSearchText(text));
}

export function matchString(text: string, value: string, options: ISearchOption): IStringMatch[] {
    return createStringMatcher(value, options)(text);
}

// Resolve $nn as group nn, or group n plus a literal digit when nn does not exist.
// Use a callback so captured $$ and $& remain literal text.
type ReplacementMatch = Pick<IMatch, 'match' | 'subMatches' | 'ambiguousCaptures'>;

export function hasAmbiguousReplacement(match: ReplacementMatch, value: string) {
    return !!match.ambiguousCaptures && expandReplacement(match, value) === undefined;
}

export function buildRegexValue(match: ReplacementMatch, value: string) {
    return expandReplacement(match, value) ?? match.match;
}

function expandReplacement(match: ReplacementMatch, value: string) {
    const groups = [match.match, ...match.subMatches];
    let unsafe = false;
    const group = (index: number) => {
        if (match.ambiguousCaptures?.includes(index))
            unsafe = true;
        return groups[index] ?? '';
    };
    const result = value.replace(/\$\$|\$(0|[1-9]\d?)|\\+/g, (token, digits: string | undefined, offset: number) => {
        if (token === '$$')
            return '$';
        if (!digits) {
            if (value[offset + token.length] !== '$' || !/\d/.test(value[offset + token.length + 1]))
                return token;
            return token.slice(0, Math.ceil(token.length / 2));
        }
        let start = offset;
        while (start > 0 && value[start - 1] === '\\')
            start--;
        if ((offset - start) % 2)
            return token;

        const index = Number(digits);
        if (index < groups.length)
            return group(index);

        const leading = Number(digits[0]);
        if (leading < groups.length)
            return group(leading) + digits.slice(1);

        return token;
    });
    return unsafe ? undefined : result;
}
