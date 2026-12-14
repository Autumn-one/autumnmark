import type { Muya } from '../muya';
import type { ITocItem } from '../state/getTOC';
import { findHeadingBySlug, getTOC } from '../state/getTOC';
import sanitize from '../utils/dompurify';

interface ITocView {
    list: HTMLElement;
    items: ITocItem[];
}

// Keep the editable leaf and its offsets intact. Retained tabs own their views through the paragraph DOM.
const views = new WeakMap<HTMLElement, ITocView>();

function revealHeading(muya: Muya, slug: string): void {
    const heading = findHeadingBySlug(muya, slug);
    if (heading) {
        muya.completeEstimatedLayout();
        muya.revealElement(heading);
        heading.scrollIntoView({ block: 'center' });
    }
}

function createList(items: ITocItem[], title: string, reveal: (slug: string) => void): HTMLElement {
    const list = document.createElement('span');
    list.className = 'mu-toc-list';
    list.contentEditable = 'false';
    list.setAttribute('role', 'navigation');
    list.setAttribute('aria-label', title);
    const levels: number[] = [];
    for (const item of items) {
        while (levels.length && levels[levels.length - 1] >= item.lvl)
            levels.pop();
        const link = document.createElement('button');
        link.type = 'button';
        link.setAttribute('role', 'link');
        link.style.paddingInlineStart = `${levels.length * 1.25}em`;
        if (item.contentHtml.includes('<')) {
            link.innerHTML = sanitize(item.contentHtml, {
                ALLOWED_TAGS: ['strong', 'em', 'code', 'del', 'ins', 'mark', 'sup', 'sub'],
                ALLOWED_ATTR: [],
                RETURN_TRUSTED_TYPE: false,
            });
        }
        else {
            link.textContent = item.content;
        }
        link.addEventListener('click', (event) => {
            event.stopPropagation();
            reveal(item.slug);
        });
        list.append(link);
        levels.push(item.lvl);
    }
    list.addEventListener('mousedown', event => event.preventDefault());
    return list;
}

function updateView(paragraph: HTMLElement, items: ITocItem[], title: string, reveal: (slug: string) => void): void {
    const previous = views.get(paragraph);
    if (previous && previous.items.length === items.length && items.every(({ slug, lvl, contentHtml }, i) => {
        const old = previous.items[i];
        return slug === old.slug && lvl === old.lvl && contentHtml === old.contentHtml;
    })) {
        return;
    }
    const list = createList(items, title, reveal);
    previous?.list.remove();
    paragraph.dataset.tocTitle = title;
    paragraph.append(list);
    views.set(paragraph, { list, items });
}

function clearView(paragraph: HTMLElement): void {
    const previous = views.get(paragraph);
    if (previous) {
        previous.list.remove();
        delete paragraph.dataset.tocTitle;
        views.delete(paragraph);
    }
}

export function refreshTableOfContents(muya: Muya, items?: ITocItem[]): void {
    const { scrollPage: page, documentContext, inlineEngine } = muya.editor;
    if (!page)
        return;
    let reveal = (slug: string) => revealHeading(muya, slug);
    for (const block of page.children.iterator()) {
        if (block.blockName !== 'paragraph' || !block.isParent() || !block.domNode)
            continue;
        const paragraph = block.domNode;
        const leaf = block.firstChild;
        if (!leaf?.isContent() || !/^\s*\[toc\]\s*$/i.test(leaf.text)) {
            clearView(paragraph);
            continue;
        }
        const labels = inlineEngine.collectReferenceDefinitions();
        if (labels.has('toc')) {
            clearView(paragraph);
            continue;
        }
        if (!items) {
            const outline = documentContext && muya.options.getViewportOutline?.(documentContext.id);
            items = outline?.items ?? getTOC(muya);
            reveal = outline?.reveal ?? reveal;
        }
        if (items.length)
            updateView(paragraph, items, muya.i18n.t('Table of Contents'), reveal);
        else
            clearView(paragraph);
    }
}
