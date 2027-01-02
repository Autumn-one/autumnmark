import type Parent from '../block/base/parent';
import type TreeNode from '../block/base/treeNode';
import type { ScrollPage } from '../block/scrollPage';
import type { Muya } from '../muya';
import type { ITextSelectionState, TSelection } from '../selection/types';
import type { Nullable } from '../types';
import type { IRichDescriptor, IRichGroup } from '../utils/richBlocks';
import { headingLevel } from '../block/commonMark/atxHeading/foldSection';
import { isHiddenByFold } from '../block/folding';
import { comparePaths, contentPath } from '../selection/state';
import { SelectionType } from '../selection/types';
import { contentTabsMarker } from '../utils/contentTabs';
import { foldBlockMarker } from '../utils/foldBlocks';
import { findRichGroups, isColumnSeparator, richBlockMarker, timelineClasses } from '../utils/richBlocks';
import { Chart, tableData } from './chart';
import { Columns } from './columns';
import { Comparison } from './comparison';
import { Gallery } from './gallery';
import { groupImages } from './imageGroup';
import { Kanban } from './kanban';
import { Quiz, quizChoices } from './quiz';
import { makeButton } from './richButton';
import { Steps } from './steps';
import { TaskProgress } from './taskProgress';

function describe(block: Parent): IRichDescriptor {
    if (block.blockName === 'task-list' || block.blockName === 'order-list' || block.blockName === 'bullet-list') {
        return {
            cards: block.children.length,
            get quiz() { return quizChoices(block).length >= 2; },
            get correct() { return quizChoices(block).filter(choice => choice.correct).length; },
        };
    }
    if (block.blockName === 'table') {
        return {
            get chart() { return Boolean(tableData(block)); },
        };
    }
    if (block.blockName === 'paragraph') {
        return {
            get space() { return !block.firstContentInDescendant()?.text.trim(); },
            get paragraph() { return !this.space; },
            get images() { return groupImages(block).length; },
        };
    }
    if (block.blockName !== 'html-block')
        return { heading: headingLevel(block) };
    const source = block.firstContentInDescendant()?.text ?? '';
    return {
        marker: richBlockMarker(source),
        separator: isColumnSeparator(source),
        boundary: Boolean(contentTabsMarker(source) || foldBlockMarker(source)),
    };
}

class RichView {
    readonly bar = document.createElement('div');
    readonly sourceButton: HTMLButtonElement;
    readonly layout?: HTMLButtonElement;
    readonly steps?: Steps;
    readonly progress?: TaskProgress;
    readonly preview?: Gallery | Comparison | Quiz;
    readonly columns?: Columns | Kanban;
    readonly chart?: Chart;
    source = false;
    alternate: boolean;
    private _decorations = new Map<HTMLElement, string[]>();

    constructor(readonly muya: Muya, public group: IRichGroup, public blocks: Parent[]) {
        this.alternate = group.options.layout === 'alternate';
        this.bar.className = 'mu-block-chrome mu-rich-bar';
        this.bar.dataset.kind = group.kind;
        this.bar.contentEditable = 'false';
        if (group.kind === 'timeline') {
            this.layout = makeButton('mu-rich-layout', muya.i18n.t('Alternate sides'), 'M12 3v18M4 6h4M4 9h4m8 6h4m-4 3h4');
            this.layout.addEventListener('click', () => {
                this.alternate = !this.alternate;
                this.paint();
            });
            this.bar.append(this.layout);
        }
        else if (group.kind === 'steps') {
            this.steps = new Steps(muya);
            this.bar.append(this.steps.count);
        }
        else if (group.kind === 'progress') {
            this.progress = new TaskProgress(muya);
            this.bar.append(this.progress.summary);
        }
        else if (group.kind === 'gallery') {
            this.preview = new Gallery(muya);
        }
        else if (group.kind === 'compare') {
            this.preview = new Comparison(muya);
        }
        else if (group.kind === 'columns') {
            this.columns = new Columns(muya);
        }
        else if (group.kind === 'kanban') {
            this.columns = new Kanban(muya);
        }
        else if (group.kind === 'quiz') {
            this.preview = new Quiz(muya);
        }
        else if (group.kind === 'chart') {
            this.chart = new Chart(muya);
        }
        this.sourceButton = makeButton('mu-rich-source', muya.i18n.t('Edit source'), 'M7 7l-5 5 5 5m10-10 5 5-5 5M14 4l-4 16');
        this.bar.append(this.sourceButton);
        this.bar.addEventListener('mousedown', event => event.preventDefault());
        this.sourceButton.addEventListener('click', () => {
            if (!muya.isEditable)
                return;
            const wasInside = this.contains(muya.editor.activeContentBlock?.outMostBlock);
            this.source = !this.source;
            this.paint();
            this.refreshVisibility();
            if (!this.source && wasInside) {
                if (!this.preview && !this.chart?.hidesTable && this.group.start + 1 < this.group.end) {
                    this.blocks[this.group.start + 1].firstContentInDescendant()?.setCursor(0, 0, true);
                }
                else {
                    muya.editor.activeContentBlock = null;
                    muya.editor.selection.clear();
                    this.sourceButton.focus({ preventScroll: true });
                }
            }
        });
    }

    get start() { return this.blocks[this.group.start]; }
    get end() { return this.blocks[this.group.end]; }

    contains(block: Nullable<Parent>): boolean {
        if (!block)
            return false;
        if (block === this.start || block === this.end)
            return true;
        if (this.group.separators.some(index => block === this.blocks[index]))
            return true;
        if (!this.preview)
            return false;
        const index = this.blocks.indexOf(block, this.group.start + 1);
        return index > this.group.start && index < this.group.end;
    }

    closeOverlays(): void {
        if (this.preview instanceof Gallery)
            this.preview.close();
    }

    refreshVisibility(): void {
        const { contentTabs, foldBlocks } = this.muya.editor;
        this.bar.hidden = isHiddenByFold(this.start) || contentTabs.isHidden(this.start) || foldBlocks.isHidden(this.start);
        if (this.columns)
            this.columns.setHidden(this.bar.hidden);
        if (this.chart)
            this.chart.root.hidden = this.bar.hidden || this.source;
        if (this.preview) {
            this.preview.root.hidden = this.bar.hidden || this.source;
            if (this.preview.root.hidden)
                this.closeOverlays();
        }
    }

    paint(): void {
        const { group, blocks } = this;
        const start = this.start.domNode!;
        const anchor = this.preview?.root ?? this.chart?.root ?? start;
        if (anchor !== start && start.previousElementSibling !== anchor)
            start.before(anchor);
        if (anchor.previousElementSibling !== this.bar)
            anchor.before(this.bar);
        this.sourceButton.setAttribute('aria-pressed', String(this.source));
        if (this.layout) {
            this.layout.setAttribute('aria-pressed', String(this.alternate));
            this.layout.hidden = this.source;
        }
        this.steps?.refresh(group, blocks, this.source);
        this.progress?.refresh(group, blocks, this.source);
        this.columns?.refresh(group, blocks, this.source);
        this.chart?.refresh(group, blocks[group.start + 1], this.source);
        this._updateDecorations();
    }

    private _updateDecorations(): void {
        const { group, blocks } = this;
        const next = new Map<HTMLElement, string[]>();
        for (const marker of [this.start, this.end, ...group.separators.map(index => blocks[index])])
            next.set(marker.domNode!, this.source ? ['mu-rich-marker', 'mu-block-source-open'] : ['mu-rich-marker']);
        if (this.chart && !this.source)
            next.set(blocks[group.start + 1].domNode!, ['mu-chart-table']);
        if (this.preview && !this.source) {
            this.preview.refresh(group, blocks);
            for (let index = group.start + 1; index < group.end; index++) {
                const classes = group.kind === 'quiz' ? ['mu-rich-hidden', 'mu-quiz-source'] : ['mu-rich-hidden'];
                next.set(blocks[index].domNode!, classes);
            }
        }
        if (!this.source && (group.kind === 'timeline' || group.kind === 'steps')) {
            let section = 0;
            for (let index = group.start + 1; index < group.end; index++) {
                if (group.headings[section + 1] === index)
                    section++;
                next.set(blocks[index].domNode!, timelineClasses(group, index, section, this.alternate));
            }
        }
        this._syncClasses(next);
    }

    private _syncClasses(next: Map<HTMLElement, string[]>): void {
        for (const [element, classes] of this._decorations) {
            const desired = next.get(element);
            for (const name of classes) {
                if (!desired?.includes(name))
                    element.classList.remove(name);
            }
        }
        for (const [element, classes] of next) {
            for (const name of classes) {
                if (!element.classList.contains(name))
                    element.classList.add(name);
            }
        }
        this._decorations = next;
    }

    dispose(): void {
        this.bar.remove();
        this.steps?.dispose();
        this.preview?.dispose();
        this.columns?.dispose();
        this.chart?.dispose();
        for (const [element, classes] of this._decorations)
            element.classList.remove(...classes);
        this._decorations.clear();
    }
}

// Each retained or prewarmed page owns its controls, including unsaved presentation choices.
export class RichBlocks {
    private readonly _pages = new WeakMap<ScrollPage, Map<Parent, RichView>>();

    constructor(private _muya: Muya) {
        _muya.eventCenter.on('selection-change', ({ selection }) => this._highlightPreviews(selection));
        _muya.eventCenter.on('read-only-changed', () => {
            if (this.hasGroups)
                this.refresh();
        });
    }

    private get _views() {
        const page = this._muya.editor.scrollPage;
        return page ? this._pages.get(page) : undefined;
    }

    get hasGroups(): boolean {
        return Boolean(this._views?.size);
    }

    refresh(): void {
        const page = this._muya.editor.scrollPage;
        if (!page)
            return;
        const blocks = page.map(block => block).filter(block => block.isParent());
        const groups = findRichGroups(blocks.map(describe));
        const previous = this._views;
        if (!groups.length && !previous?.size)
            return;
        const next = new Map<Parent, RichView>();
        for (const group of groups) {
            const start = blocks[group.start];
            const prior = previous?.get(start);
            const view = prior?.group.kind === group.kind ? prior : new RichView(this._muya, group, blocks);
            if (view.group.options.layout !== group.options.layout)
                view.alternate = group.options.layout === 'alternate';
            view.group = group;
            view.blocks = blocks;
            if (this._muya.isReadOnly)
                view.source = false;
            next.set(start, view);
        }
        for (const [key, view] of previous ?? []) {
            if (next.get(key) !== view)
                view.dispose();
        }
        this._pages.set(page, next);
        page.domNode!.classList.toggle('mu-has-rich-blocks', next.size > 0);
        for (const view of next.values())
            view.paint();
        this.refreshBarVisibility();
    }

    refreshBarVisibility(): void {
        for (const view of this._views?.values() ?? [])
            view.refreshVisibility();
    }

    closeOverlays(): void {
        for (const view of this._views?.values() ?? [])
            view.closeOverlays();
    }

    firstControl(): HTMLButtonElement | undefined {
        const view = this._views?.values().next().value;
        return view?.sourceButton;
    }

    // Viewport undo can restore the first or last source offset of the document.
    // Keep exact offsets for ranges, source commands and positions inside markers.
    restoreEdgeCaret({ anchor, focus }: ITextSelectionState, options?: { preventScroll?: boolean; preserveFocus?: boolean }): boolean {
        if (!this.hasGroups || options?.preserveFocus || !this._muya.isEditable
            || anchor.offset !== focus.offset || comparePaths(anchor.path, focus.path) !== 0) {
            return false;
        }
        const { scrollPage, selection } = this._muya.editor;
        const atStart = anchor.offset === 0;
        const edge = atStart ? scrollPage?.firstContentInDescendant() : scrollPage?.lastContentInDescendant();
        if (!edge || !this.isHidden(edge) || (!atStart && anchor.offset !== edge.text.length)
            || comparePaths(anchor.path, contentPath(edge)) !== 0) {
            return false;
        }
        const visible = atStart ? edge.nextContentInContext(true) : edge.previousContentInContext(true);
        if (!visible) {
            // A gallery or quiz can occupy the entire document.
            selection.clear();
            this.firstControl()?.focus(options);
            return true;
        }
        const caret = { path: contentPath(visible), offset: atStart ? 0 : visible.text.length };
        return selection.setSelection({ kind: SelectionType.TEXT, anchor: caret, focus: caret }, options);
    }

    questionHeading(block: Parent): HTMLElement | undefined {
        for (const view of this._views?.values() ?? []) {
            if (view.preview instanceof Quiz && !view.source && view.contains(block))
                return view.preview.heading(block);
        }
    }

    isHidden(block: TreeNode): boolean {
        if (!this.hasGroups)
            return false;
        const classes = block.outMostBlock?.domNode?.classList;
        return !!classes?.contains('mu-rich-hidden') || (!!classes?.contains('mu-rich-marker') && !classes.contains('mu-block-source-open'));
    }

    reveal(block: TreeNode, keepMarkersHidden = false): void {
        if (!this.isHidden(block) || this._muya.isReadOnly)
            return;
        if (keepMarkersHidden && block.outMostBlock?.domNode?.classList.contains('mu-rich-marker'))
            return;
        for (const view of this._views?.values() ?? []) {
            if (view.chart && block.outMostBlock === view.blocks[view.group.start + 1]) {
                view.chart.revealTable();
            }
            else if (view.contains(block.outMostBlock)) {
                view.source = true;
                view.paint();
                view.refreshVisibility();
            }
        }
    }

    revealSelection(anchor: TreeNode, focus: TreeNode): void {
        if (anchor === focus || !this.hasGroups)
            return;
        const first = anchor.outMostBlock?.domNode;
        const last = focus.outMostBlock?.domNode;
        if (!first || !last || first === last)
            return;
        const before = (a: Node, b: Node) => a === b || Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
        const [start, end] = before(first, last) ? [first, last] : [last, first];
        const within = (node: Node) => before(start, node) && before(node, end);
        for (const view of this._views?.values() ?? []) {
            // Only a selection between columns needs the divider exposed for
            // editing. Selecting across the layout's outer markers keeps it intact.
            if (view.source || !view.group.separators.length || within(view.start.domNode!) || within(view.end.domNode!))
                continue;
            if (view.group.separators.some(index => within(view.blocks[index].domNode!))) {
                view.source = true;
                view.paint();
                view.refreshVisibility();
            }
        }
    }

    // Preview-only groups have no visible text for the browser to highlight.
    private _highlightPreviews(selection: TSelection | null): void {
        const views = this._views;
        if (!views?.size)
            return;
        const text = selection?.kind === SelectionType.TEXT ? selection : undefined;
        const a = text?.anchor.path[0];
        const b = text?.focus.path[0];
        const range = typeof a === 'number' && typeof b === 'number' && a !== b
            ? { start: Math.min(a, b), end: Math.max(a, b) }
            : null;
        for (const view of views.values()) {
            const preview = view.preview?.root ?? view.chart?.root ?? view.progress?.summary;
            const selected = range && !view.source && range.start <= view.group.start && range.end >= view.group.end;
            preview?.classList.toggle('mu-rich-selected', !!selected);
        }
    }

    dispose(): void {
        const page = this._muya.editor.scrollPage;
        if (!page)
            return;
        for (const view of this._views?.values() ?? [])
            view.dispose();
        this._pages.delete(page);
        page.domNode?.classList.remove('mu-has-rich-blocks');
    }
}
