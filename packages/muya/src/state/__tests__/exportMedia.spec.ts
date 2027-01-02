// @vitest-environment jsdom

import { describe, expect, it } from 'vitest';
import { compactImagePayloads } from '../../clipboard/pastedImageSources';
import { getHighlightHtml } from '../../utils/marked/getHighlightHtml';
import { MarkdownToHtml } from '../markdownToHtml';
import { parseMarkdownWithSourceOffsets } from '../markdownToState';
import { projectMarkdownMedia } from '../mediaProjection';

const url = `data:image/png;base64,${'Ab+/'.repeat(20000)}AA==`;

describe('large media in exports', () => {
    it('keeps source offsets through long Base64 and compact payloads', () => {
        const large = `data:image/png;base64,${'A'.repeat(10 * 1024 ** 2)}`;
        const compact = `am3:ǿ${'秋'.repeat(70000)}`;
        const raw = `![big](${large})\n\n![compact](${compact})\n\n# End`;
        const { text, original } = compactImagePayloads(raw);
        expect(text.length).toBeLessThan(128);
        expect(original(text.indexOf('# End'))).toBe(raw.indexOf('# End'));
        const { offsets } = parseMarkdownWithSourceOffsets(raw, {});
        expect(offsets).toEqual([0, raw.indexOf('![compact]'), raw.indexOf('# End')]);
        const html = getHighlightHtml(raw);
        expect(html.includes(large)).toBe(true);
        expect(html.includes(compact)).toBe(true);
    }, 15000);

    it('restores all copies before sanitizing reference images and raw HTML', async () => {
        const raw = `AutumnMediaPayloadaZ\n\n![a][i] ![b][i]\n\n[i]: ${url}\n\n<img src="${url}" onerror="bad()">`;
        const html = await new MarkdownToHtml(raw).renderHtml();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        expect(doc.querySelector('p')?.textContent).toBe('AutumnMediaPayloadaZ');
        expect(doc.querySelector('[onerror]')).toBeNull();
        expect(Array.from(doc.images, image => image.getAttribute('src'))).toEqual([url, url, url]);
    });

    it('keeps padding visible to the unquoted HTML attribute grammar', () => {
        const raw = `before <img src=${url}> after`;
        const projected = projectMarkdownMedia(raw);
        expect(projected?.markdown).toMatch(/base64,[a-z]+==>/i);
        expect(getHighlightHtml(raw)).toContain('&lt;img');
    });

    it.each(['html', 'js', 'markdown'])('restores a %s code example through highlighting', (lang) => {
        const code = `<img src="${url}">`;
        const html = getHighlightHtml(`~~~${lang}\n${code}\n~~~`);
        const doc = new DOMParser().parseFromString(html, 'text/html');
        expect(doc.querySelector('code')?.textContent?.trim()).toBe(code);
        expect(doc.images).toHaveLength(0);
    });
});
