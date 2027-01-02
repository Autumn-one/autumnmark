import type Parent from '../block/base/parent';
import type { Muya } from '../muya';
import type { IRichGroup } from '../utils/richBlocks';
import type { IGroupImage } from './imageGroup';
import { mountComparison } from '../utils/compare.js';
import { groupImages, imageFigure } from './imageGroup';

export class Comparison {
    readonly root = document.createElement('div');
    private _controller?: ReturnType<typeof mountComparison>;
    private _images: IGroupImage[] = [];
    private _abort = new AbortController();

    constructor(private _muya: Muya) {
        this.root.className = 'mu-block-chrome mu-compare';
        this.root.contentEditable = 'false';
    }

    refresh(group: IRichGroup, blocks: Parent[]): void {
        const images = blocks.slice(group.start + 1, group.end).flatMap(groupImages);
        if (images.length !== 2 || images.every((image, index) => image === this._images[index]))
            return;
        this._controller?.destroy();
        this._abort.abort();
        this._abort = new AbortController();
        this._images = images;
        const { i18n } = this._muya;
        this.root.replaceChildren(...images.map((image, index) =>
            imageFigure(this._muya, image, 'compare', i18n.t(index ? 'After' : 'Before'), this._abort.signal)));
        this._controller = mountComparison(this.root, i18n.t('Compare images'));
    }

    dispose(): void {
        this._abort.abort();
        this._controller?.destroy();
        this.root.remove();
    }
}
