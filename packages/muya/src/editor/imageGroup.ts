import type Parent from '../block/base/parent';
import type { Labels } from '../inline/model/types';
import type { Muya } from '../muya';
import { parseInline } from '../inline/parser/lexer';
import { normalizeReferenceLabel } from '../inline/referenceLabel';

export interface IGalleryImage {
    block: Parent;
    start: number;
    end: number;
    raw: string;
}

export interface IGroupImage extends IGalleryImage {
    alt: string;
    title: string;
    src: string;
}

interface IImageRow {
    text: string;
    labels: Labels;
    images: IGroupImage[];
}

const rows = new WeakMap<Parent, IImageRow>();

function readImages(block: Parent, text: string, labels: Labels): IGroupImage[] {
    const images: IGroupImage[] = [];
    for (const token of parseInline(text, { options: block.muya.options, labels })) {
        if (token.type === 'soft_line_break' || token.type === 'hard_line_break' || !token.raw.trim())
            continue;
        if (token.type !== 'image' && token.type !== 'reference_image')
            return [];
        const ref = token.type === 'reference_image'
            ? labels.get(normalizeReferenceLabel(token.label + token.backlash.second))
            : undefined;
        const src = token.type === 'image' ? token.attrs.src : ref?.href;
        if (!src)
            return [];
        const title = token.type === 'image' ? token.attrs.title : ref?.title;
        const { start, end } = token.range;
        images.push({ block, start, end, raw: token.raw, src, alt: token.attrs.alt, title: title ?? '' });
    }
    return images;
}

/** Reuse offsets for large embedded data until either the paragraph or a reference definition changes. */
export function groupImages(block: Parent): IGroupImage[] {
    if (block.blockName !== 'paragraph')
        return [];
    const text = block.firstContentInDescendant()?.text ?? '';
    if (!text.trimStart().startsWith('!['))
        return [];
    const labels = block.muya.editor.inlineEngine.collectReferenceDefinitions();
    const cached = rows.get(block);
    if (cached?.text === text && cached.labels === labels)
        return cached.images;
    const images = readImages(block, text, labels);
    // Switching tabs can rebuild the reference index without changing any of this row's destinations.
    if (cached?.text === text && cached.images.length === images.length && images.every((image, index) => {
        const previous = cached.images[index];
        return image.raw === previous.raw && image.src === previous.src && image.title === previous.title && image.start === previous.start;
    })) {
        cached.labels = labels;
        return cached.images;
    }
    rows.set(block, { text, labels, images });
    return images;
}

function previewImage(muya: Muya, image: IGroupImage, signal: AbortSignal, ready?: () => void): HTMLImageElement {
    const result = document.createElement('img');
    result.alt = image.alt;
    result.title = image.title;
    result.draggable = false;
    result.decoding = 'async';
    const attached = muya.options.resolveImageAttachment?.(image.src);
    const { renderer } = muya.editor.inlineEngine;
    const resolved = renderer.imageSource(image.src);
    const src = attached ?? renderer.images.getPreview(resolved.src) ?? renderer.images.get(resolved.src)?.url;
    if (src) {
        result.src = src;
    }
    else if ('load' in resolved && resolved.load) {
        const load = resolved.load;
        // The image cache may share this request with other blocks beyond the lifetime of this view.
        void renderer.images.request(resolved.src, false, () => load()).then((loaded) => {
            if (!signal.aborted && loaded?.isSuccess && loaded.url) {
                result.src = loaded.url;
                ready?.();
            }
        });
    }
    else if (resolved.src) {
        result.src = resolved.src;
    }
    return result;
}

export function imageFigure(muya: Muya, image: IGroupImage, kind: 'gallery' | 'compare', fallback: string, signal: AbortSignal, ready?: () => void) {
    const figure = document.createElement('figure');
    figure.className = `mu-${kind}-item`;
    const img = previewImage(muya, image, signal, ready);
    const caption = document.createElement('figcaption');
    caption.textContent = image.title || image.alt || fallback;
    figure.append(img, caption);
    return figure;
}
