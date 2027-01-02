export type TGalleryLayout = 'grid' | 'masonry' | 'carousel' | 'filmstrip';
type TGalleryLabel = TGalleryLayout | 'zoom' | 'earlier' | 'later' | 'close' | 'previous' | 'next';

export interface IGalleryOptions {
    reorder?: (from: number, to: number) => void;
    labels?: Partial<Record<TGalleryLabel, string>>;
}

export interface IGalleryController {
    readonly index: number;
    readonly layout: TGalleryLayout;
    destroy: () => void;
    reveal: (index: number) => void;
    close: () => void;
    refresh: () => void;
}

export function mountGallery(root: HTMLElement, options?: IGalleryOptions): IGalleryController;
