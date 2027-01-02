import type Format from '../block/base/format';
import type { Muya } from '../muya';
import type { TImageLayout, TImageOpacity } from '../utils/imageLayout';
import { findContentDOM, getOffsetOfParagraph } from '../selection/dom';
import { getBlock } from '../utils/dom';
import { embeddedImageSource, embeddedPictureAttributes } from '../utils/embeddedImage';
import { getImageInfo, imageToHtml, replaceImageMarkup } from '../utils/image';
import { imageLayout, imageLayouts, imageOpacities, setLayoutAttributes } from '../utils/imageLayout';
import { canBeBackdrop, startsParagraph } from '../utils/pictureFlow';
import { linkedImageSource } from './linkedImage';

interface IImageLayoutChoice {
    value: TImageLayout | TImageOpacity;
    label: string;
    checked: boolean;
    enabled: boolean;
    apply: () => void;
}

export interface IImageLayoutMenu {
    label: string;
    opacityLabel: string;
    choices: IImageLayoutChoice[];
    opacities: IImageLayoutChoice[];
}

// A compact paragraph clips the image vertically but may leave space on either side of it.
export function visiblePictureRect(reference: Element) {
    const rect = reference.getBoundingClientRect();
    const viewport = reference.closest<HTMLElement>('.mu-paragraph-content.mu-compact-limited:not(.mu-compact-expanded)');
    if (!viewport)
        return rect;
    const bounds = viewport.getBoundingClientRect();
    const x = bounds.left + viewport.clientLeft;
    const y = bounds.top + viewport.clientTop;
    const left = Math.max(rect.left, x);
    const top = Math.max(rect.top, y);
    const right = Math.min(rect.right, x + viewport.clientWidth);
    const bottom = Math.min(rect.bottom, y + viewport.clientHeight);
    return right > left && bottom > top ? new DOMRect(left, top, right - left, bottom - top) : new DOMRect();
}

function pictureOccurrence(muya: Muya, target: Element) {
    const wrapper = target.closest<HTMLElement>('.mu-inline-image, .mu-embedded-picture');
    const marker = target.matches('img') ? target.previousElementSibling : null;
    const element = wrapper ?? (marker instanceof HTMLElement && marker.matches('.mu-image-marked-text') ? marker : null);
    if (!element || element.matches('.mu-inline-drawing, .mu-linked-drawing, .mu-image-uploading'))
        return;
    const raw = embeddedImageSource.get(element) ?? element.dataset.raw ?? element.textContent ?? '';
    const embedded = embeddedPictureAttributes.get(element);
    if (embedded)
        return { element, raw, attrs: embedded };
    const source = linkedImageSource(raw, muya.editor.inlineEngine.labels);
    if (source?.src)
        return { element, raw, attrs: { ...source.attrs, src: source.src } };
}

/** A native menu can outlive a tab switch, a re-render or a change to a shared reference. */
export function imageLayoutAt(muya: Muya, target: Element) {
    if (muya.isReadOnly || !muya.domNode.contains(target))
        return;
    const picture = pictureOccurrence(muya, target);
    if (!picture)
        return;
    const { element, raw, attrs } = picture;
    const content = findContentDOM(element);
    const block = getBlock(content);
    if (!content || !block?.isContent() || !muya.isBlockInDocument(block))
        return;
    const start = getOffsetOfParagraph(element, content);
    const revision = muya.editor.jsonState.revision;
    const current = () => revision === muya.editor.jsonState.revision && !muya.isReadOnly && muya.domNode.contains(element) && muya.isBlockInDocument(block)
        && block.text.startsWith(raw, start) && getOffsetOfParagraph(element, content) === start;
    const paragraph = block.blockName === 'paragraph.content';
    const backdrop = content.querySelector('.mu-image-background');
    const layout = imageLayout(attrs);
    const opacity = element.dataset.amOpacity;
    const canWrap = paragraph && startsParagraph(content, element);
    const canCover = paragraph && (!backdrop || backdrop === element) && canBeBackdrop(element);
    const enabled = (value: TImageLayout) => value === 'background' ? canCover : !value.startsWith('wrap-') || canWrap;
    const active = enabled(layout) ? layout : 'inline';
    const apply = (value: TImageLayout, strength?: TImageOpacity) => {
        if (!enabled(value) || !current() || (layout === value && (!strength || strength === opacity)))
            return;
        const next = { ...attrs };
        // Keep the parser's 15% fallback for existing documents without an explicit opacity.
        setLayoutAttributes(next, value, strength ?? (value === 'background' ? '0.25' : undefined));
        replaceImageMarkup(block, start, raw, imageToHtml(next), value === 'background');
    };
    const choices = (Object.keys(imageLayouts) as TImageLayout[]).map(value => ({
        value,
        label: muya.i18n.t(imageLayouts[value]),
        checked: active === value,
        enabled: enabled(value),
        apply: () => apply(value),
    }));
    const opacities = backdrop === element
        ? imageOpacities.map(value => ({
                value,
                label: `${Math.round(Number(value) * 100)}%`,
                checked: opacity === value,
                enabled: true,
                apply: () => apply('background', value),
            }))
        : [];
    const menu: IImageLayoutMenu = {
        label: muya.i18n.t('Image layout'),
        opacityLabel: muya.i18n.t('Opacity'),
        choices,
        opacities,
    };
    const reference = backdrop === element ? content : element.querySelector('img') ?? target;
    const edit = () => {
        if (!current())
            return;
        if (element.matches('.mu-embedded-picture')) {
            element.click();
            return;
        }
        muya.eventCenter.emit('muya-image-selector', {
            block: block as Format,
            reference: {
                contextElement: reference,
                getBoundingClientRect() {
                    const rect = visiblePictureRect(reference);
                    rect.height = 0;
                    return rect;
                },
            },
            imageInfo: getImageInfo(element),
        });
    };
    return {
        element,
        reference,
        menu,
        layout: active,
        edit: element.matches('.mu-image-marked-text') ? undefined : edit,
        remove() {
            if (current())
                replaceImageMarkup(block, start, raw, '', true);
        },
    };
}
