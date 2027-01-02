import type { Muya } from '../muya';
import type { ITocItem } from '../state/getTOC';
import { findHeadingBySlug, getTOC } from '../state/getTOC';
import sanitize from '../utils/dompurify';

interface ITocView {
    list: HTMLElement;
    title: HTMLElement;
    items: ITocItem[];
    collapsed: Set<string>;
    current?: string;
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

function createLink(item: ITocItem): HTMLButtonElement {
    const link = document.createElement('button');
    link.type = 'button';
    link.setAttribute('role', 'link');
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
    return link;
}

function addBranch(muya: Muya, view: ITocView, row: HTMLElement, item: ITocItem): HTMLElement {
    const children = document.createElement('span');
    children.className = 'toc-children';
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'toc-toggle';
    const apply = () => {
        children.hidden = view.collapsed.has(item.slug);
        toggle.setAttribute('aria-expanded', String(!children.hidden));
        toggle.setAttribute('aria-label', `${muya.i18n.t(children.hidden ? 'Expand' : 'Collapse')} ${item.content}`);
    };
    apply();
    toggle.addEventListener('click', (event) => {
        event.stopPropagation();
        if (children.hidden)
            view.collapsed.delete(item.slug);
        else
            view.collapsed.add(item.slug);
        apply();
    });
    row.append(toggle);
    row.after(children);
    return children;
}

function buildList(muya: Muya, view: ITocView, reveal: (slug: string) => void): void {
    const { list, items } = view;
    const parents: { level: number; children: HTMLElement }[] = [];
    for (const [index, item] of items.entries()) {
        while (parents.length && parents[parents.length - 1].level >= item.lvl)
            parents.pop();
        const group = document.createElement('span');
        group.className = 'toc-item';
        const row = document.createElement('span');
        row.className = 'toc-row';
        const link = createLink(item);
        if (item.slug === view.current)
            link.setAttribute('aria-current', 'location');
        link.addEventListener('click', (event) => {
            event.stopPropagation();
            list.querySelector('[aria-current]')?.removeAttribute('aria-current');
            link.setAttribute('aria-current', 'location');
            view.current = item.slug;
            reveal(item.slug);
        });
        row.append(link);
        group.append(row);
        const parent = parents.at(-1)?.children ?? list;
        parent.append(group);
        if (items[index + 1]?.lvl > item.lvl) {
            const children = addBranch(muya, view, row, item);
            parents.push({ level: item.lvl, children });
        }
    }
}

function createView(muya: Muya, items: ITocItem[], previous?: ITocView): ITocView {
    const title = document.createElement('span');
    title.className = 'toc-title';
    title.contentEditable = 'false';
    const caption = document.createElement('span');
    caption.textContent = muya.i18n.t('Table of Contents');
    title.append(caption);
    title.setAttribute('aria-hidden', 'true');
    const list = document.createElement('span');
    list.className = 'mu-toc-list toc-list';
    list.contentEditable = 'false';
    list.setAttribute('role', 'navigation');
    list.setAttribute('aria-label', caption.textContent);
    list.addEventListener('mousedown', event => event.preventDefault());
    const collapsed = new Set<string>();
    for (const item of items) {
        if (previous?.collapsed.has(item.slug))
            collapsed.add(item.slug);
    }
    return { list, title, items, collapsed, current: previous?.current };
}

function updateView(muya: Muya, paragraph: HTMLElement, items: ITocItem[], reveal: (slug: string) => void): void {
    const previous = views.get(paragraph);
    if (previous && previous.items.length === items.length && items.every(({ slug, lvl, contentHtml }, i) => {
        const old = previous.items[i];
        return slug === old.slug && lvl === old.lvl && contentHtml === old.contentHtml;
    })) {
        return;
    }
    const view = createView(muya, items, previous);
    buildList(muya, view, reveal);
    previous?.title.remove();
    previous?.list.remove();
    paragraph.classList.add('toc-container');
    paragraph.classList.toggle('toc-bilingual', /^目[录錄]$/.test(view.title.textContent ?? ''));
    paragraph.append(view.title, view.list);
    views.set(paragraph, view);
}

function clearView(paragraph: HTMLElement): void {
    const previous = views.get(paragraph);
    if (previous) {
        previous.title.remove();
        previous.list.remove();
        paragraph.classList.remove('toc-container', 'toc-bilingual');
        views.delete(paragraph);
    }
}

const pagesWithoutToc = new WeakSet<object>();
export const hasNoTocMarker = (page: object) => pagesWithoutToc.has(page);
export const isTocMarker = (text: string) => /^\s*\[toc\]\s*$/i.test(text);

export function refreshTableOfContents(muya: Muya, items?: ITocItem[]): void {
    const { scrollPage: page, documentContext, inlineEngine } = muya.editor;
    if (!page)
        return;
    let hasMarker = false;
    let reveal = (slug: string) => revealHeading(muya, slug);
    for (const block of page.children.iterator()) {
        if (block.blockName !== 'paragraph' || !block.isParent() || !block.domNode)
            continue;
        const paragraph = block.domNode;
        const leaf = block.firstChild;
        if (!leaf?.isContent() || !isTocMarker(leaf.text)) {
            clearView(paragraph);
            continue;
        }
        hasMarker = true;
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
            updateView(muya, paragraph, items, reveal);
        else
            clearView(paragraph);
    }
    if (hasMarker)
        pagesWithoutToc.delete(page);
    else
        pagesWithoutToc.add(page);
}
