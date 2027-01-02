import type Content from '../block/base/content';
import type Parent from '../block/base/parent';
import type { Muya } from '../muya';
import type { IGalleryImage } from './imageGroup';
import { groupImages } from './imageGroup';

export type { IGalleryImage } from './imageGroup';

interface IParagraphEdit {
    content: Content;
    start: number;
    end: number;
    text: string;
}

function previousImageRow(block: Parent) {
    let neighbor = block.prev;
    while (neighbor?.blockName === 'paragraph' && !neighbor.firstContentInDescendant()?.text.trim())
        neighbor = neighbor.prev;
    return neighbor;
}

// A drag can outlive its document or an edit. Validate the snapshot before writing to any paragraph.
function galleryEdits(muya: Muya, images: readonly IGalleryImage[], order: readonly string[]): IParagraphEdit[] | undefined {
    const edits: IParagraphEdit[] = [];
    const { scrollPage } = muya.editor;
    let index = 0;
    while (index < images.length) {
        const { block, start } = images[index];
        if (block.parent !== scrollPage || block.blockName !== 'paragraph' || !muya.isBlockInDocument(block))
            return;
        const previous = images[index - 1]?.block;
        if (previous && previous !== previousImageRow(block))
            return;
        const content = block.firstContentInDescendant();
        if (!content)
            return;
        const slots = groupImages(block);
        if (!slots.length)
            return;
        const parts: string[] = [];
        let end = start;
        let changed = false;
        for (const current of slots) {
            const slot = images[index];
            if (slot?.block !== block || slot.start !== current.start || slot.end !== current.end || slot.raw !== current.raw)
                return;
            parts.push(content.text.slice(end, slot.start), order[index]);
            if (slot.raw !== order[index])
                changed = true;
            end = slot.end;
            index++;
        }
        if (changed)
            edits.push({ content, start, end, text: parts.join('') });
    }
    return edits;
}

export function reorderGallery(muya: Muya, images: readonly IGalleryImage[], from: number, to: number): void {
    if (!muya.isEditable || from === to || !Number.isInteger(from) || !Number.isInteger(to)
        || from < 0 || to < 0 || from >= images.length || to >= images.length) {
        return;
    }
    muya.flush();
    const order = images.map(image => image.raw);
    const [moved] = order.splice(from, 1);
    order.splice(to, 0, moved);
    const edits = galleryEdits(muya, images, order);
    if (!edits?.length)
        return;

    muya.transact(() => {
        for (const { content, start, end, text } of edits) {
            content.replaceTextRange(start, end, text);
            content.update();
        }
    });
}
