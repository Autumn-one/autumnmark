export function canBeBackdrop(picture: HTMLElement) {
    return !picture.closest('a, span.mu-link');
}

// Embedded images can be nested in a plain-text span with text on either side.
export function startsParagraph(content: HTMLElement, picture: HTMLElement) {
    for (let node: HTMLElement | null = picture; node && node !== content; node = node.parentElement) {
        for (let sibling = node.previousSibling; sibling; sibling = sibling.previousSibling) {
            if (sibling instanceof HTMLElement && sibling.matches('.mu-inline-image-caret:empty'))
                continue;
            if (sibling.nodeType === Node.ELEMENT_NODE || sibling.textContent?.trim())
                return false;
        }
    }
    return !picture.closest('a, span.mu-link');
}

function prepareWrap(picture: HTMLElement) {
    const width = picture.dataset.imageWidth ?? picture.getAttribute('width');
    if (width === '100%' || picture.closest('td, th')) {
        picture.classList.add('mu-wrap-block');
        return;
    }
    if (width && /^\d+$/.test(width)) {
        picture.classList.add('mu-wrap-sized');
        picture.style.setProperty('--mu-wrap-width', `${width}px`);
    }
    picture.classList.add('mu-wrap-image');
}

function prepareBackdrop(content: HTMLElement, cover: HTMLElement) {
    cover.classList.add('mu-image-background');
    const setSize = (width: number, height: number) => {
        if (width > 0 && height > 0 && Number.isSafeInteger(width) && Number.isSafeInteger(height))
            content.style.setProperty('--mu-backdrop-size', `min(${100 * height / width}cqi, ${height}px)`);
    };
    const image = cover instanceof HTMLImageElement ? cover : cover.querySelector('img');
    if (image?.naturalWidth && image.naturalHeight) {
        setSize(image.naturalWidth, image.naturalHeight);
        return;
    }
    // Inert HTML exports have only the author's dimensions and never fetch the image here.
    if (image)
        setSize(Number(image.getAttribute('width')), Number(image.getAttribute('height')));
    if (cover instanceof HTMLImageElement)
        return;

    // A linked picture may still be an empty wrapper. Capture the eventual child's load.
    cover.addEventListener('load', (event) => {
        const loaded = event.target;
        if (loaded instanceof HTMLImageElement && content.contains(cover))
            setSize(loaded.naturalWidth, loaded.naturalHeight);
    }, { capture: true, once: true });
}

export function applyPictureFlow(content: HTMLElement, emptyHint?: string) {
    const cover = [...content.querySelectorAll<HTMLElement>('[data-am-layout="background"]')].find(canBeBackdrop);
    content.classList.toggle('mu-picture-backdrop', !!cover);
    content.style.removeProperty('--mu-backdrop-size');
    if (cover)
        prepareBackdrop(content, cover);
    if (cover && emptyHint)
        content.dataset.backgroundHint = emptyHint;
    else
        delete content.dataset.backgroundHint;
    const picture = content.querySelector<HTMLElement>('[data-am-layout^="wrap-"]');
    if (picture && startsParagraph(content, picture))
        prepareWrap(picture);
}

export function prepareExportPictures(root: HTMLElement) {
    for (const paragraph of root.querySelectorAll<HTMLElement>('p:has(img[data-am-layout])'))
        applyPictureFlow(paragraph);
    for (const picture of root.querySelectorAll<HTMLElement>('li > img[data-am-layout^="wrap-"]')) {
        const item = picture.parentElement!;
        if (startsParagraph(item, picture))
            prepareWrap(picture);
    }
}

// Layout containment on any intervening paragraph stops the preceding float.
export function watchWrappedParagraphs(root: HTMLElement) {
    const refresh = () => {
        for (const previous of root.querySelectorAll(':scope > .mu-wrap-flow'))
            previous.classList.remove('mu-wrap-flow');
        for (const image of root.querySelectorAll('.mu-wrap-image')) {
            let paragraph = image.closest('.mu-paragraph');
            if (!paragraph || paragraph.parentElement !== root)
                continue;
            do {
                paragraph.classList.add('mu-wrap-flow');
                paragraph = paragraph.nextElementSibling;
            } while (paragraph?.matches('.mu-paragraph') && !paragraph.querySelector('[data-align], [data-am-layout]'));
        }
    };
    refresh();
    const observer = new MutationObserver((records) => {
        for (const record of records) {
            if (record.target === root || [...record.addedNodes, ...record.removedNodes].some(node =>
                node instanceof Element && (node.matches('[data-align], [data-am-layout]') || node.querySelector('[data-align], [data-am-layout]')))) {
                refresh();
                return;
            }
        }
    });
    observer.observe(root, { childList: true, subtree: true });
    return observer;
}
