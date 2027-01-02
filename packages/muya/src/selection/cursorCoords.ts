import { isElement } from '../utils';

function isPreviewSourceVisible(classList: DOMTokenList): boolean {
    if (classList.contains('mu-html-block')) {
        return classList.contains('mu-active')
            || classList.contains('mu-disable-html-render')
            || classList.contains('mu-content-tabs-expanded')
            || classList.contains('mu-fold-block-source')
            || classList.contains('mu-block-source-open');
    }
    if (classList.contains('mu-math-block'))
        return classList.contains('mu-active');
    if (classList.contains('mu-diagram-block') && !classList.contains('mu-diagram-card'))
        return classList.contains('mu-active') && !classList.contains('mu-embedded-drawing-block');
    return true;
}

// Inactive preview blocks hide their source container in a zero-height box until
// the next frame activates them; fall back to the visible figure box instead of
// returning inflated or clipped source-text coordinates.
function hiddenPreviewFigure(node: Node | null): HTMLElement | null {
    const element = node && isElement(node) ? node : node?.parentElement ?? null;
    const container = element?.closest('.mu-html-container, .mu-math-container, .mu-diagram-container');
    const figure = container?.parentElement;
    if (!figure || figure.tagName !== 'FIGURE')
        return null;

    return isPreviewSourceVisible(figure.classList) ? null : figure;
}

export function getCursorCoords(preferEnd = false): DOMRect | null {
    const sel = document.getSelection();
    let range;
    let rect: DOMRect | null = null;

    if (sel?.rangeCount) {
        range = sel.getRangeAt(0).cloneRange();
        const figure = hiddenPreviewFigure(range.startContainer);
        if (figure)
            return figure.getBoundingClientRect();

        if (range.collapsed) {
            const node = range.startContainer;
            const element = isElement(node) ? node : node.parentElement;
            const hidden = element?.closest('.mu-hide');
            if (hidden)
                return hidden.getBoundingClientRect();
        }

        if (range.getClientRects) {
            let rects: DOMRectList | null = range.getClientRects();
            if (rects.length === 0) {
                rects
                    = range.startContainer && isElement(range.startContainer)
                        ? range.startContainer.getClientRects()
                        : null;
            }

            // Chromium exposes both sides of a soft wrap for a collapsed
            // range. The last rect is the new line's start (#3510).
            if (rects?.length)
                rect = range.collapsed || preferEnd ? rects[rects.length - 1] : rects[0];
        }
    }

    return rect;
}

export function getSelectionStart(): Node | null {
    const node = document.getSelection()!.anchorNode;

    return node && node.nodeType === Node.TEXT_NODE ? node.parentNode : node;
}

export function getCursorYOffset(paragraph: HTMLElement): { topOffset: number; bottomOffset: number } {
    const coords = getCursorCoords();
    // A missing client rect means an unknown caret position; let navigation leave the block.
    if (coords == null)
        return { topOffset: 0, bottomOffset: 0 };

    const { y } = coords;
    const { height, top } = paragraph.getBoundingClientRect();
    const lineHeight = Number.parseFloat(getComputedStyle(paragraph).lineHeight);
    const topOffset = Math.floor((y - top) / lineHeight);
    const bottomOffset = Math.round((top + height - lineHeight - y) / lineHeight);

    return { topOffset, bottomOffset };
}
