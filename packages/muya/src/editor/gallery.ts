import type Parent from '../block/base/parent';
import type { Muya } from '../muya';
import type { IGalleryController, IGalleryOptions } from '../utils/gallery.js';
import type { IRichGroup } from '../utils/richBlocks';
import type { IGroupImage } from './imageGroup';
import { ScrollPage } from '../block/scrollPage';
import { mountGallery } from '../utils/gallery.js';
import { imageToMarkdown } from '../utils/image';
import { isImageFile } from '../utils/paste';
import { reorderGallery } from './galleryOrder';
import { groupImages, imageFigure } from './imageGroup';

export class Gallery {
    readonly root = document.createElement('div');
    private _controller?: IGalleryController;
    private _images: IGroupImage[] = [];
    private _editable = false;
    private _attributes = '';
    private _end?: Parent;
    private _abort = new AbortController();

    constructor(private _muya: Muya) {
        this.root.contentEditable = 'false';
        this.root.addEventListener('paste', (event) => {
            const files = Array.from(event.clipboardData?.files ?? []).filter(isImageFile);
            if (!files.length || !this._end || this.root.hidden || !this._muya.isEditable)
                return;
            event.preventDefault();
            event.stopPropagation();
            void this._appendFiles(files, this._end).catch(error => this._muya.eventCenter.emit('image-drop-error', error));
        });
    }

    private async _appendFiles(files: File[], end: Parent): Promise<void> {
        const { options } = this._muya;
        const sources = await Promise.all(files.map((file) => {
            const embedded = options.embedImage?.(file);
            if (embedded)
                return embedded;
            return options.getPathForFile?.(file);
        }));
        const page = this._muya.editor.scrollPage;
        if (!page || !this._muya.isEditable || this._end !== end || page !== end.parent
            || !this._muya.isBlockInDocument(end) || this.root.hidden || !this.root.isConnected) {
            return;
        }
        if (sources.some(src => !src))
            throw new Error('Missing gallery image source');
        this._muya.transact(() => {
            for (const [i, src] of sources.entries()) {
                const alt = files[i].name.replace(/[\r\n]/g, ' ').replace(/[\\[\]]/g, '\\$&');
                const text = imageToMarkdown({ alt, src: src! });
                page.insertBefore(ScrollPage.loadBlock('paragraph').create(this._muya, { name: 'paragraph', text }), end);
            }
        });
    }

    private _options(): IGalleryOptions {
        const { i18n } = this._muya;
        return {
            labels: {
                grid: i18n.t('Grid'),
                masonry: i18n.t('Masonry'),
                carousel: i18n.t('Carousel'),
                filmstrip: i18n.t('Filmstrip'),
                zoom: i18n.t('Enlarge'),
                previous: i18n.t('Previous image'),
                next: i18n.t('Next image'),
                close: i18n.t('Close'),
                earlier: i18n.t('Move earlier'),
                later: i18n.t('Move later'),
            },
            reorder: this._editable ? (from, to) => this._reorder(from, to) : undefined,
        };
    }

    private _reorder(from: number, to: number): void {
        const before = this._controller;
        reorderGallery(this._muya, this._images, from, to);
        if (this._controller !== before) {
            this._controller?.reveal(to);
            const controls = this.root.querySelectorAll<HTMLElement>('.mu-gallery-item > .mu-gallery-zoom');
            controls[to]?.focus({ preventScroll: true });
        }
    }

    refresh(group: IRichGroup, blocks: Parent[]): void {
        this._end = blocks[group.end];
        const { options } = group;
        const images = blocks.slice(group.start + 1, group.end).flatMap(groupImages);
        const columns = /^[1-6]$/.test(options.columns) ? options.columns : '3';
        const initial = ['masonry', 'carousel', 'filmstrip'].includes(options.layout) ? options.layout : 'grid';
        const attributes = initial + columns;
        const editable = this._muya.isEditable;
        if (attributes === this._attributes && editable === this._editable && images.length === this._images.length
            && images.every((image, index) => image === this._images[index])) {
            return;
        }

        const layout = attributes === this._attributes ? this._controller?.layout ?? initial : initial;
        const index = this._controller?.index ?? 0;
        this._controller?.destroy();
        this._abort.abort();
        this._abort = new AbortController();
        this._attributes = attributes;
        this._images = images;
        this._editable = editable;
        this.root.className = `mu-block-chrome mu-gallery mu-gallery-${layout} mu-gallery-cols-${columns}`;
        const list = document.createElement('div');
        list.className = 'mu-gallery-list';
        for (const image of images)
            list.append(imageFigure(this._muya, image, 'gallery', '', this._abort.signal, () => this._controller?.refresh()));
        this.root.replaceChildren(list);
        this._controller = mountGallery(this.root, this._options());
        if (index)
            this._controller.reveal(Math.min(index, images.length - 1));
    }

    close(): void {
        this._controller?.close();
    }

    dispose(): void {
        this._end = undefined;
        this._abort.abort();
        this._controller?.destroy();
        this.root.remove();
    }
}
