import type Format from '../block/base/format';
import type Parent from '../block/base/parent';
import type { Muya } from '../muya';
import { ScrollPage } from '../block/scrollPage';
import { IMAGE_EXT_REG, URL_REG } from '../config';
import { findContentDOM } from '../selection/dom';
import { getUniqueId } from '../utils';
import { getBlock, query } from '../utils/dom';
import { checkImageContentType, getImageInfo, getImageSrc, imageToMarkdown } from '../utils/image';
import logger from '../utils/logger';
import { getClipboardImageFile, videoFromTransfer } from '../utils/paste';

const debug = logger('editor:dragDropImage:');

const GHOST_ID = 'mu-dragover-ghost';
const GHOST_HEIGHT = 3;

interface IDropTarget {
    anchor: Parent;
    position: 'up' | 'down';
}

function hideGhost(): void {
    const ghost = document.querySelector(`#${GHOST_ID}`);
    ghost?.remove();
}

function verticalPosition(event: DragEvent, rect: DOMRect): 'up' | 'down' {
    return event.clientY > rect.top + rect.height / 2 ? 'down' : 'up';
}

function isImageFileDrag(dataTransfer: DataTransfer): boolean {
    // A local file can also carry a synthetic text/uri-list.
    const files = Array.from(dataTransfer.items).filter(item => item.kind === 'file');
    return files.length === 1 && files[0].type.startsWith('image/');
}

// The "image dragged from a browser" signature: a `text/uri-list` item that
// also carries `text/html` but NOT `text/plain`, so that dragging a plain
// hyperlink — which carries `text/uri-list` + `text/plain` — is left to the
// browser instead of being intercepted and swallowed.
function isWebImageDrag(dataTransfer: DataTransfer): boolean {
    const items = Array.from(dataTransfer.items);
    const hasUri = items.some(i => i.type === 'text/uri-list');
    const hasHtml = items.some(i => i.type === 'text/html');
    const hasText = items.some(i => i.type === 'text/plain');

    return hasUri && hasHtml && !hasText;
}

function resolveDropTarget(muya: Muya, event: DragEvent): IDropTarget | null {
    const contentDom = findContentDOM(event.target as Node | null);
    const anchor = contentDom ? getBlock(contentDom)?.outMostBlock : undefined;
    if (anchor?.domNode)
        return { anchor, position: verticalPosition(event, anchor.domNode.getBoundingClientRect()) };

    // The margins, paragraph gaps and space below the last block have no content ancestor.
    const page = muya.editor.scrollPage;
    if (!page)
        return null;

    let last: Parent | undefined;
    for (const block of page.children.iterator()) {
        if (!block.isParent() || !block.domNode)
            continue;
        const rect = block.domNode.getBoundingClientRect();
        if (!rect.height)
            continue;
        if (rect.bottom >= event.clientY)
            return { anchor: block, position: verticalPosition(event, rect) };
        last = block;
    }
    return last ? { anchor: last, position: 'down' } : null;
}

// Draw the horizontal drop indicator at the anchor block's top/bottom edge.
function drawGhost(target: IDropTarget): void {
    const rect = target.anchor.domNode!.getBoundingClientRect();
    let ghost = document.querySelector<HTMLElement>(`#${GHOST_ID}`);
    if (!ghost) {
        ghost = document.createElement('div');
        ghost.id = GHOST_ID;
        document.body.appendChild(ghost);
    }

    Object.assign(ghost.style, {
        width: `${rect.width}px`,
        left: `${rect.left}px`,
        top:
            target.position === 'up'
                ? `${rect.top - GHOST_HEIGHT}px`
                : `${rect.top + rect.height}px`,
    });
}

// Insert a `![alt](src)` image as a new paragraph block above/below the
// target anchor, place the cursor inside it, and return the new block.
function insertImageParagraph(
    muya: Muya,
    target: IDropTarget,
    text: string,
): Parent {
    const state = { name: 'paragraph', text };
    const imageBlock = ScrollPage.loadBlock('paragraph').create(muya, state);
    const { anchor, position } = target;

    if (position === 'up')
        anchor.parent!.insertBefore(imageBlock, anchor);
    else
        anchor.parent!.insertAfter(imageBlock, anchor);

    imageBlock.firstContentInDescendant()?.setCursor(0, 0, true);

    return imageBlock;
}

// `text/uri-list` is a CRLF-delimited format whose lines may include `#`
// comments; the dragged image URL is the first non-comment line. Trimming it
// also keeps a trailing CRLF out of the inserted markdown and out of the way of
// `IMAGE_EXT_REG`'s end-of-string anchor.
function firstUri(uriList: string): string {
    return (
        uriList
            .split(/[\r\n]+/)
            .map(line => line.trim())
            .find(line => line.length > 0 && !line.startsWith('#')) ?? ''
    );
}

// Read a `DataTransferItem` string synchronously-initiated as a promise. The
// `getAsString` call must happen while the drag data store is still readable
// (inside the drop handler), so every item is kicked off before the first
// `await`; the callback merely resolves later.
function readItem(item: DataTransferItem | undefined): Promise<string> {
    if (!item)
        return Promise.resolve('');
    return new Promise(resolve => item.getAsString(resolve));
}

// Browser images with extensionless URLs can be identified from the HTML without a network request.
function handleWebLinkImage(
    muya: Muya,
    event: DragEvent,
    target: IDropTarget,
): void {
    const items = Array.from(event.dataTransfer?.items ?? []);
    const uriItem = items.find(
        item => item.kind === 'string' && item.type === 'text/uri-list',
    );
    if (!uriItem)
        return;

    event.preventDefault();
    const htmlItem = items.find(
        item => item.kind === 'string' && item.type === 'text/html',
    );

    // Both reads are initiated synchronously, before any await, so the data
    // store is still in read-only (not protected) mode.
    const uriPromise = readItem(uriItem);
    const htmlPromise = readItem(htmlItem);

    void (async () => {
        const url = firstUri(await uriPromise);
        if (!URL_REG.test(url) && !/^data:image\//i.test(url))
            return;

        const html = await htmlPromise;
        let isImage = /<img\b/i.test(html) || IMAGE_EXT_REG.test(url);
        if (!isImage)
            isImage = (await checkImageContentType(url)) ?? false;
        if (!isImage || muya.isReadOnly || !muya.isBlockInDocument(target.anchor))
            return;

        const src = await (muya.options.embedImage?.(url) ?? url);
        if (src && !muya.isReadOnly && muya.isBlockInDocument(target.anchor))
            insertImageParagraph(muya, target, imageToMarkdown({ src }));
    })().catch(error => muya.eventCenter.emit('image-drop-error', error));
}

// Replace a `![loading-id](path)` placeholder with the persisted src returned
// by `imageAction`.
async function persistDroppedImage(
    muya: Muya,
    path: string,
    name: string,
    loadingId: string,
    targetBlock: Parent,
): Promise<void> {
    const { imageAction } = muya.options;
    if (!imageAction)
        return;

    try {
        const newSrc = await imageAction({ src: path, alt: name, title: '' });
        if (muya.isReadOnly || !muya.isBlockInDocument(targetBlock))
            return;
        const { src } = getImageSrc(path);
        if (src)
            muya.editor.inlineEngine.setImagePreview(newSrc, src);

        const imageWrapper = query<HTMLElement>(
            `span[data-id=${loadingId}]`,
            targetBlock.domNode!,
        );
        if (imageWrapper) {
            const imageInfo = getImageInfo(imageWrapper);
            const block = getBlock(
                findContentDOM(imageWrapper),
            ) as Format | undefined;
            block?.replaceImage(imageInfo, { alt: name, src: newSrc });
        }
    }
    catch (error) {
        debug.warn(`Unexpected error on image action: ${String(error)}`);
    }
}

async function insertPersistedImage(
    muya: Muya,
    ready: Promise<boolean>,
    path: string,
    name: string,
    target: IDropTarget,
): Promise<void> {
    try {
        const allowed = await ready;
        if (!allowed || muya.isReadOnly || !muya.isBlockInDocument(target.anchor))
            return;
        const src = await muya.options.imageAction?.({ src: path, alt: name, title: '' }) ?? path;
        if (!src || muya.isReadOnly || !muya.isBlockInDocument(target.anchor))
            return;
        insertImageParagraph(muya, target, imageToMarkdown({ alt: name, src }));
    }
    catch (error) {
        debug.warn(`Unexpected error on image drop: ${String(error)}`);
        muya.eventCenter.emit('image-drop-error', error);
    }
}

// The host needs the original path. Only its Markdown spelling is percent-encoded.
function insertLinkedFile(
    muya: Muya,
    name: string,
    path: string,
    target: IDropTarget,
): void {
    const ready = muya.options.beforeImageDrop?.();
    if (ready) {
        void insertPersistedImage(muya, ready, path, name, target);
        return;
    }

    if (!muya.options.imageAction) {
        insertImageParagraph(muya, target, imageToMarkdown({ alt: name, src: path }));
        return;
    }

    const loadingId = `loading-${getUniqueId()}`;
    const targetBlock = insertImageParagraph(muya, target, imageToMarkdown({ alt: loadingId, src: path }));

    void persistDroppedImage(muya, path, name, loadingId, targetBlock);
}

export function attachDragDropImageHandlers(muya: Muya): void {
    const { eventCenter, domNode } = muya;

    // Prevent the browser from starting its own image drag inside the editor;
    // it would otherwise open the dragged image as a navigation.
    const dragStartHandler = (event: Event) => {
        if ((event.target as HTMLElement)?.tagName === 'IMG')
            event.preventDefault();
    };

    const dragOverHandler = (event: Event) => {
        const dragEvent = event as DragEvent;
        const { dataTransfer } = dragEvent;
        if (!dataTransfer)
            return;

        const video = muya.options.importVideo && Array.from(dataTransfer.items).some(item => item.type.startsWith('video/'));
        if (!video && !isImageFileDrag(dataTransfer) && !isWebImageDrag(dataTransfer))
            return;

        const target = resolveDropTarget(muya, dragEvent);
        if (!target) {
            hideGhost();
            return;
        }

        event.preventDefault();
        dataTransfer.dropEffect = 'copy';
        drawGhost(target);
    };

    const dropHandler = (event: Event) => {
        const dragEvent = event as DragEvent;
        const { dataTransfer } = dragEvent;
        if (!dataTransfer)
            return;

        hideGhost();
        const video = muya.options.importVideo ? videoFromTransfer(dataTransfer) : undefined;
        const image = getClipboardImageFile(dataTransfer);
        const webImage = isWebImageDrag(dataTransfer);
        if (!video && !image && !webImage)
            return;
        const target = resolveDropTarget(muya, dragEvent);
        if (!target)
            return;

        if (video && muya.options.importVideo) {
            event.preventDefault();
            void muya.options.importVideo(video).then((html) => {
                if (html && !muya.isReadOnly && muya.isBlockInDocument(target.anchor))
                    muya.transact(() => insertImageParagraph(muya, target, html));
            }).catch(error => muya.eventCenter.emit('video-import-error', error));
            return;
        }
        if (image) {
            const embedded = muya.options.embedImage?.(image);
            if (embedded) {
                event.preventDefault();
                void embedded.then((src) => {
                    if (src && !muya.isReadOnly && muya.isBlockInDocument(target.anchor)) {
                        const alt = image.name.replace(/[\\[\]]/g, '\\$&');
                        muya.transact(() => insertImageParagraph(muya, target, imageToMarkdown({ alt, src })));
                    }
                }).catch(error => muya.eventCenter.emit('image-drop-error', error));
                return;
            }
            const path = muya.options.getPathForFile?.(image);
            if (path) {
                event.preventDefault();
                insertLinkedFile(muya, image.name, path, target);
                return;
            }
        }
        if (webImage)
            handleWebLinkImage(muya, dragEvent, target);
    };

    const dragLeaveHandler = () => hideGhost();

    eventCenter.attachDOMEvent(domNode, 'dragstart', dragStartHandler);
    eventCenter.attachDOMEvent(domNode, 'dragover', dragOverHandler);
    eventCenter.attachDOMEvent(domNode, 'drop', dropHandler);
    // `dragleave` is bound on `document` (not `window`) to clear the ghost when
    // the pointer leaves the page; `document` bubbles the same event and is
    // within `attachDOMEvent`'s accepted target union.
    eventCenter.attachDOMEvent(document, 'dragleave', dragLeaveHandler);
}
