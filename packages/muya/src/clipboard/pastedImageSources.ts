import type { DefaultTreeAdapterTypes } from 'parse5';
import { parse, postprocess, preprocess } from 'micromark';
import { parseFragment } from 'parse5';
import { isInlineDrawingSource } from '../utils/diagram/drawingData';
import { findEmbeddedImages } from '../utils/embeddedImage';
import { decodeMarkdownString, encodeLinkTitle } from '../utils/markdownEscape';
import { mediaPayloads } from '../utils/mediaPayloads';

export interface IPastedImageSource {
    src: string;
    start: number;
    end: number;
    unquotedAttribute?: boolean;
    singleQuotedAttribute?: boolean;
    referenceTitle?: string;
    markup?: { start: number; end: number };
}

export function embeddedImageDestination(image: IPastedImageSource, dataUrl: string) {
    if (image.referenceTitle !== undefined)
        return `(${dataUrl}${image.referenceTitle ? ` ${image.referenceTitle}` : ''})`;
    if (image.singleQuotedAttribute)
        return dataUrl.replaceAll('\'', '&#39;');
    // Base64 padding is not valid inside an unquoted CommonMark HTML attribute.
    return image.unquotedAttribute ? `"${dataUrl}"` : dataUrl;
}

function htmlMedia(html: string, offset: number, images: IPastedImageSource[], videos?: IPastedImageSource[], inlineVideo = false) {
    if (!/<(?:img|video|source)\b/i.test(html))
        return;
    function visit(node: DefaultTreeAdapterTypes.Node, inVideo: boolean) {
        const tag = 'tagName' in node ? node.tagName : '';
        const targets = tag === 'img' ? images : tag === 'video' || (inVideo && tag === 'source') ? videos : undefined;
        if (targets && 'tagName' in node) {
            const attr = node.sourceCodeLocation?.attrs?.src;
            const src = node.attrs.find(attr => attr.name === 'src')?.value;
            if (attr && src) {
                const raw = html.slice(attr.startOffset, attr.endOffset);
                const prefix = /^src\s*=\s*(["']?)/i.exec(raw);
                if (prefix) {
                    const location = node.sourceCodeLocation;
                    targets.push({
                        src,
                        start: offset + attr.startOffset + prefix[0].length,
                        end: offset + attr.endOffset - prefix[1].length,
                        unquotedAttribute: !prefix[1],
                        ...(prefix[1] === '\'' ? { singleQuotedAttribute: true } : {}),
                        markup: location ? { start: offset + location.startOffset, end: offset + location.endOffset } : undefined,
                    });
                }
            }
        }
        if ('childNodes' in node) {
            for (const child of node.childNodes)
                visit(child, tag ? tag === 'video' : inVideo);
        }
    }
    visit(parseFragment(html, { sourceCodeLocationInfo: true }), inlineVideo);
}

interface IImageUse {
    type: 'image' | 'link';
    start: number;
    label: string;
    labelEnd: number;
    reference?: string;
    hasResource?: boolean;
    destination?: IPastedImageSource;
}

function referenceKey(value: string) {
    return value.trim().replace(/\s+/g, ' ').toLowerCase().toUpperCase();
}

export function compactImagePayloads(markdown: string) {
    // Keep multi-megabyte media payloads out of the tokenizer while retaining offsets in the editor's text.
    const cuts: { end: number; removed: number }[] = [];
    let removed = 0;
    const parts: string[] = [];
    let cursor = 0;
    for (const { start, end } of mediaPayloads(markdown, 128)) {
        parts.push(markdown.slice(cursor, start), 'A');
        cursor = end;
        removed += end - start - 1;
        cuts.push({ end: end - removed, removed });
    }
    parts.push(markdown.slice(cursor));
    const text = parts.join('');
    function original(offset: number) {
        let low = 0;
        let high = cuts.length;
        while (low < high) {
            const mid = (low + high) >>> 1;
            if (cuts[mid].end <= offset)
                low = mid + 1;
            else
                high = mid;
        }
        return offset + (cuts[low - 1]?.removed ?? 0);
    }
    return { text, original };
}

function collectImageToken(owner: IImageUse, type: string, raw: () => string, start: number, end: number) {
    switch (type) {
        case 'label':
            owner.labelEnd = end;
            owner.label = raw().slice(2, -1);
            break;
        case 'referenceString':
            owner.reference = raw();
            break;
        case 'resource':
            owner.hasResource = true;
            break;
        case 'resourceDestinationString':
            owner.destination = { src: decodeMarkdownString(raw()), start, end };
            break;
    }
}

function readDefinition(events: IterableIterator<ReturnType<typeof postprocess>[number]>, text: string) {
    let key = '';
    let src = '';
    let title = '';
    let start = 0;
    let end = 0;
    for (const [event, token] of events) {
        if (token.type === 'definition' && event === 'exit')
            break;
        if (event !== 'enter')
            continue;
        const value = () => text.slice(token.start.offset, token.end.offset);
        if (token.type === 'definitionLabelString')
            key = referenceKey(value());
        if (token.type === 'definitionDestinationString') {
            src = decodeMarkdownString(value());
            start = token.start.offset;
            end = token.end.offset;
        }
        if (token.type === 'definitionTitle')
            title = value();
    }
    return { key, src, title, start, end };
}

type TMediaToken = ReturnType<typeof postprocess>[number][1];

/** Reference images are rewritten at the use site because ordinary links can share their definition. */
function finishImageUse(owners: IImageUse[], end: number, images: IPastedImageSource[], references: { key: string; image: IPastedImageSource }[]) {
    const owner = owners.pop();
    if (owner?.type !== 'image')
        return;
    const markup = { start: owner.start, end };
    if (owner.destination) {
        images.push({ ...owner.destination, markup });
    }
    else if (!owner.hasResource) {
        references.push({
            key: referenceKey(owner.reference || owner.label),
            image: { src: '', start: owner.labelEnd, end, markup },
        });
    }
}

function containsTable(block: string) {
    const rows = block.split(/\r?\n/);
    for (let i = 1; i < rows.length; i++) {
        const line = rows[i]!;
        if (!line.includes('|') || !line.includes('-'))
            continue;
        const delimiter = line.replace(/^(?: {0,3}>[ \t]?)+/, '').trim().replace(/^\||\|$/g, '');
        const fields = delimiter.split('|');
        if (!fields.every(cell => /^:?-+:?$/.test(cell.trim())))
            continue;
        const header = rows[i - 1]!.trim().replace(/^(?: {0,3}>[ \t]?)+/, '').trim().replace(/^\||\|$/g, '');
        if (header.split(/(?<!\\)\|/).length === fields.length)
            return true;
    }
    return false;
}

function documentSources(markdown: string, includeVideos: boolean, storedDestinations?: 'all' | 'referenced') {
    const images: IPastedImageSource[] = [];
    const videos: IPastedImageSource[] = [];
    if (!/!\[|<img\b|data:image\/|am3:/i.test(markdown) && !(includeVideos && /<video\b/i.test(markdown)))
        return { images, videos };
    const { text, original } = compactImagePayloads(markdown);
    let inlineVideo = false;
    const owners: IImageUse[] = [];
    const definitions = new Map<string, ReturnType<typeof readDefinition>>();
    const storedDefinitions = new Set<number>();
    const references: { key: string; image: IPastedImageSource }[] = [];
    // Micromark treats a GFM table as one paragraph. Only definitions moved into
    // such a block need protection against new row or column delimiters.
    const tableReferences = new Set<IPastedImageSource>();
    let paragraphStart = 0;
    const events = postprocess(parse().document().write(preprocess()(text, undefined, true))).values();
    function collect(token: TMediaToken) {
        const { type, start, end } = token;
        const raw = () => text.slice(start.offset, end.offset);
        const owner = owners.at(-1);
        if (type === 'definition') {
            const definition = readDefinition(events, text);
            if (!definitions.has(definition.key))
                definitions.set(definition.key, definition);
            // Unused definitions can outlive their references and must survive storage changes.
            if (storedDestinations === 'all' && /^(?:data:image\/|am3:)/i.test(definition.src)) {
                const { start, end, src } = definition;
                storedDefinitions.add(start);
                images.push({ start, end, src });
            }
        }
        else if (type === 'data' && !owner && !storedDestinations) {
            for (const image of findEmbeddedImages(raw()))
                images.push({ src: image.src, start: start.offset + image.start, end: start.offset + image.end });
        }
        else if (type === 'htmlText' || type === 'htmlFlow') {
            const html = raw();
            htmlMedia(html, start.offset, images, includeVideos ? videos : undefined, type === 'htmlText' && inlineVideo);
            if (type === 'htmlText' && /^<\/?video\b/i.test(html))
                inlineVideo = html[1] !== '/';
        }
        else if (owner?.type === 'image') {
            collectImageToken(owner, type, raw, start.offset, end.offset);
        }
    }
    for (const [event, token] of events) {
        const { type, start, end } = token;
        if (type === 'image' || type === 'link') {
            if (event === 'enter')
                owners.push({ type, start: start.offset, label: '', labelEnd: start.offset });
            else
                finishImageUse(owners, end.offset, images, references);
        }
        else if (event === 'enter') {
            if (type === 'paragraph')
                paragraphStart = references.length;
            collect(token);
        }
        else if (type === 'paragraph') {
            if (references.length > paragraphStart) {
                const block = text.slice(start.offset, end.offset);
                if (containsTable(block)) {
                    for (const { image } of references.slice(paragraphStart))
                        tableReferences.add(image);
                }
            }
            inlineVideo = false;
        }
    }
    for (const { key, image } of references) {
        const def = definitions.get(key);
        if (!def)
            continue;
        if (!storedDestinations || (storedDestinations === 'referenced' && isLinkedSource(def.src))) {
            let title = def.title;
            if (tableReferences.has(image) && /[|\r\n]/.test(title)) {
                const content = decodeMarkdownString(title.slice(1, -1));
                title = `"${encodeLinkTitle(content).replaceAll('|', '&#124;')}"`;
            }
            images.push({ ...image, src: def.src, referenceTitle: title });
        }
        else if (!storedDefinitions.has(def.start)) {
            storedDefinitions.add(def.start);
            images.push({ src: def.src, start: def.start, end: def.end });
        }
    }
    const restoreOffsets = (sources: IPastedImageSource[]) => sources.sort((a, b) => a.start - b.start).map((image) => {
        const start = original(image.start);
        const end = original(image.end);
        const src = (isInlineDrawingSource(image.src) || (storedDestinations && /^(?:data|am3):/i.test(image.src))) && image.referenceTitle === undefined
            ? decodeMarkdownString(markdown.slice(start, end))
            : image.src;
        const { markup } = image;
        return markup
            ? { ...image, src, start, end, markup: { start: original(markup.start), end: original(markup.end) } }
            : { ...image, src, start, end };
    });
    return { images: restoreOffsets(images), videos: restoreOffsets(videos) };
}

export function findDocumentImages(markdown: string): IPastedImageSource[] {
    return documentSources(markdown, false).images;
}

/** Use 'referenced' for external copies so unused definitions stay private and shared file links stay intact. */
export function findStoredDocumentMedia(markdown: string, definitions: 'all' | 'referenced' = 'all') {
    const { images, videos } = documentSources(markdown, true, definitions);
    return [...images.map(image => ({ ...image, kind: 'image' as const })), ...videos.map(video => ({ ...video, kind: 'video' as const }))].sort((a, b) => a.start - b.start);
}

export function findLinkedDocumentMedia(markdown: string) {
    const { images, videos } = documentSources(markdown, true);
    const media = [...images.map(image => ({ ...image, kind: 'image' as const })), ...videos.map(video => ({ ...video, kind: 'video' as const }))];
    return media.filter(({ src }) => isLinkedSource(src)).sort((a, b) => a.start - b.start);
}

function isLinkedSource(src: string) {
    return src && !src.startsWith('#')
        && (!/^[a-z][\w+.-]*:/i.test(src) || /^(?:https?:\/\/|file:\/\/|[a-z]:[\\/])/i.test(src));
}

export function findPastedImageSources(markdown: string): IPastedImageSource[] {
    return findDocumentImages(markdown).filter(({ src, referenceTitle }) => referenceTitle === undefined && isLinkedSource(src));
}
