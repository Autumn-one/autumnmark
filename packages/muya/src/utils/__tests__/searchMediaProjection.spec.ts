import { describe, expect, it } from 'vitest';
import { createProjectedStringMatcher } from '../search';
import {
    MAX_MEDIA_HEADER_CHARS,
    projectSearchText,
    SEARCH_MEDIA_SENTINEL,
    SearchMediaLimit,
    searchSourceOffset,
    StreamingMediaProjector,
} from '../searchMediaProjection';

const videoRef = `\uE200${'\uE321'.repeat(16)}\uE201`;
const urls = [
    'data:image/png;base64,YQ==',
    'am3:¡秋\uE400春夏秋冬一二三四',
    `data:image/png;am-size=123;base64,~ami-${'a'.repeat(64)}~`,
    `am3:ǿ${'秋'.repeat(20)}`,
    'DATA:IMAGE/SVG+XML;charset=utf-8;BASE64,YQ==',
    'data:video/mp4;am-size=10;base64,YQ==',
    `data:video/webm;base64,${videoRef}`,
    `data:video/mp4;am-size=10;base64,~amv-${'a'.repeat(64)}~`,
    'data:application/x-excalidraw;base64,YQ==',
];

describe('media search projection', () => {
    it.each(urls)('streams every split of %s with original coordinates', (url) => {
        const text = `中文😀 before ![alt](${url} "title") after\r\nnext`;
        const expected = projectSearchText(text);
        expect(expected.text).toBe(`中文😀 before ![alt](${SEARCH_MEDIA_SENTINEL} "title") after\r\nnext`);
        expect(searchSourceOffset(expected.spans, expected.text.indexOf('after'))).toBe(text.indexOf('after'));
        for (let split = 0; split <= text.length; split++) {
            const stream = new StreamingMediaProjector();
            const first = stream.push(text.slice(0, split));
            const second = stream.push(text.slice(split), true);
            expect(first.text + second.text).toBe(expected.text);
            expect([...first.spans, ...second.spans]).toEqual(expected.spans);
        }
        const stream = new StreamingMediaProjector();
        const chunks = [...text].map(char => stream.push(char));
        chunks.push(stream.push('', true));
        expect(chunks.map(chunk => chunk.text).join('')).toBe(expected.text);
        expect(chunks.flatMap(chunk => chunk.spans)).toEqual(expected.spans);
    });

    it('preserves examples, plain base64, non-base64 SVG and folded continuation lines', () => {
        const text = 'data:text/plain;base64,QQ== data:image/png;base64,... data:image/svg+xml,%20 QQ== am3:秋天 am3:¡abc';
        expect(projectSearchText(text).text).toBe(text);
        expect(projectSearchText('data:image/png;base64,QQ==\r\nQQ==').text).toBe(`${SEARCH_MEDIA_SENTINEL}\r\nQQ==`);
        expect(projectSearchText('data:image/png;base64,').text).toBe('data:image/png;base64,');
    });

    it('excludes compact glyphs across chunks without consuming the following punctuation or text', () => {
        const url = `am3:¡${'秋\uE400'.repeat(250_000)}`;
        const stream = new StreamingMediaProjector();
        const first = stream.push(url);
        expect(first).toEqual({ text: '', spans: [] });
        const end = stream.push('=标题', true);
        expect(end.text).toBe(`${SEARCH_MEDIA_SENTINEL}=标题`);
        expect(end.spans).toEqual([{ kind: 'image', start: 0, end: url.length, offset: 0, compactStart: 0 }]);
    });

    it('bounds unfinished headers without exposing their possible payload', () => {
        const text = `data:image/png;param=${'a'.repeat(MAX_MEDIA_HEADER_CHARS)};base64,QQ==`;
        expect(() => projectSearchText(text)).toThrow(SearchMediaLimit);
        const stream = new StreamingMediaProjector();
        expect(() => {
            for (const char of text) stream.push(char);
        }).toThrow(SearchMediaLimit);
    });

    it('rejects greedy matches and captures over synthetic positions, retaining real PUA characters', () => {
        const projection = projectSearchText(`abc${urls[0]}def ${SEARCH_MEDIA_SENTINEL}`);
        const match = (query: string) => createProjectedStringMatcher(query, { isRegexp: true })(projection);
        expect(match('a.*')).toEqual([]);
        expect(match('a.*|def')).toEqual([]);
        expect(match('abc(?=(.*))')).toEqual([]);
        expect(match('(?<=YQ==)def')).toEqual([]);
        expect(match(SEARCH_MEDIA_SENTINEL)).toHaveLength(1);
        expect(match('(missing)?def')[0].subMatches).toEqual([undefined]);
        expect(match('def')[0].index).toBe(3 + urls[0].length);
    });
});
