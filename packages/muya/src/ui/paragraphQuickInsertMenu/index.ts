import type { ReferenceElement } from '@floating-ui/dom';
import type { VNode } from 'snabbdom';
import type { Muya } from '../../index';
import type { TDrawingInsertTrace } from '../../types';
import type { IBaseOptions, IKeyboardShortcutOptions } from '../types';
import type {
    IQuickInsertMenuItem,
} from './config';
import Fuse from 'fuse.js';
import { replaceOp, type } from 'ot-json1';
import { canInsertLabel, insertInlineBlank, insertInlineSpoiler, replaceBlockByLabel } from '../../block/blockTransforms';
import ParagraphContent from '../../block/content/paragraphContent';
import { asDoc, asState } from '../../state';
import { deepClone } from '../../utils';
import { query } from '../../utils/dom';
import { isRichBlockName } from '../../utils/richBlocks';
import { h, patch } from '../../utils/snabbdom';
import BaseScrollFloat from '../baseScrollFloat';
import { renderMenuIcon } from '../menuIcon';
import { getShortcutHint } from '../shortcuts';
import {
    DRAWING_INSERT_ITEM,
    DRAWING_INSERT_LABEL,
    getLabelFromEvent,
    MENU_CONFIG,
} from './config';

import './index.css';

export const checkQuickInsert = (text: string, end = text.length) => end === text.length && /^[/、]\S*$/.test(text);
const checkShowPlaceholder = (text: string) => /^[/、]$/.test(text);
const isKnownDrawingQuery = (text: string) => /^\s*[/、](?:excel|excalidraw)\s*$/i.test(text);

const inlineCommands = new Map([
    ['inline-blank', ['blank', '填空']],
    ['inline-spoiler', ['spoiler', '遮挡文字', '遮蔽文字', '隐藏文字', '隱藏文字', '剧透', '劇透']],
]);

function matchesInline(label: string, text: string): boolean {
    return inlineCommands.get(label)?.some(name => name.startsWith(text.toLowerCase())) ?? false;
}

export function inlineInsertQuery(text: string, end: number) {
    const query = /(?:^|[\s\p{Script=Han}，。！？；：）】])\/([a-z\p{Script=Han}]*)$/iu.exec(text.slice(0, end))?.[1];
    if (query === undefined || (!matchesInline('inline-blank', query) && !matchesInline('inline-spoiler', query)))
        return null;
    return { query, start: end - query.length - 1, end };
}

export function inlineBlankQuery(text: string, end: number) {
    const range = inlineInsertQuery(text, end);
    return range && matchesInline('inline-blank', range.query) ? range : null;
}

interface IQuickInsertContext {
    topLevel: boolean;
    frontMatter: boolean;
    inline: boolean;
    drawingTitle?: string;
}

export class ParagraphQuickInsertMenu extends BaseScrollFloat {
    static pluginName = 'quickInsert';
    public override capturesContentKeydown = true;

    public oldVNode: VNode | null = null;
    private _block: ParagraphContent | null = null;
    private _inlineRange: ReturnType<typeof inlineInsertQuery> = null;
    private _drawingTrace?: TDrawingInsertTrace;
    private _selectSource?: (label: string) => void;
    public override activeItem: IQuickInsertMenuItem['children'][number] | null = null;
    public override renderArray: IQuickInsertMenuItem['children'] = [];
    private _renderData: IQuickInsertMenuItem[] = [];
    declare protected options: IBaseOptions & IKeyboardShortcutOptions;

    constructor(muya: Muya, options: Partial<IBaseOptions> & IKeyboardShortcutOptions = {}) {
        const name = 'mu-quick-insert';
        super(muya, name, options);
        this.renderArray = [];
        this.renderData = MENU_CONFIG;
        this.render();
        this.listen();
    }

    get renderData() {
        return this._renderData;
    }

    set renderData(data) {
        this._renderData = data;

        this.renderArray = data.flatMap(d => d.children);
        this.activeItem = this.renderArray[0] ?? null;
        if (this.activeItem) {
            const activeEle = this.getItemElement(this.activeItem);
            if (activeEle)
                this.activeEleScrollIntoView(activeEle);
        }
    }

    override listen() {
        super.listen();
        const { eventCenter, editor, domNode, i18n } = this.muya;

        eventCenter.subscribe('content-change', ({ block }) => {
            // Check weather need to show quick insert panel
            if (block.blockName !== 'paragraph.content')
                return;

            const { text, domNode } = block;
            const cursor = block.getCursor();
            const wholeParagraph = checkQuickInsert(text, cursor?.start.offset);
            this._inlineRange = !wholeParagraph && cursor?.isCollapsed ? inlineInsertQuery(text, cursor.start.offset) : null;
            const needToShowQuickInsert = wholeParagraph || this._inlineRange !== null;
            const needToShowPlaceholder = wholeParagraph && checkShowPlaceholder(text);
            const drawingQuery = isKnownDrawingQuery(text);
            if (!drawingQuery || this._block !== block)
                this._drawingTrace = undefined;
            if (drawingQuery)
                this._drawingTrace ??= this._startDrawingTrace();
            if (needToShowPlaceholder)
                domNode!.setAttribute('placeholder', i18n.t('Search keyword...'));
            else
                domNode!.removeAttribute('placeholder');

            if (needToShowQuickInsert) {
                this._block = block;
                this.show(domNode);
                this._search(this._inlineRange?.query ?? text.substring(1));
                const { activeItem, renderArray } = this;
                this._drawingTrace?.('menu-searched', {
                    menuOpen: this.status,
                    matched: renderArray.some(item => item.label === DRAWING_INSERT_LABEL),
                    active: activeItem?.label === DRAWING_INSERT_LABEL && renderArray.includes(activeItem),
                });
            }
            else {
                this._drawingTrace?.('query-rejected');
                this.hide();
            }
        });

        const handleKeydown = (event: Event) => {
            const selectionResult = editor.selection.getTextSelection();
            const anchorBlock = selectionResult?.anchor.block;
            const isSelectionInSameBlock = selectionResult?.isSelectionInSameBlock;
            if (isSelectionInSameBlock && anchorBlock instanceof ParagraphContent) {
                if (anchorBlock.text)
                    return;

                const label = getLabelFromEvent(event);
                if (label) {
                    event.preventDefault();
                    replaceBlockByLabel({
                        label,
                        block: anchorBlock.parent!,
                        muya: this.muya,
                    });
                }
            }
        };

        if (this.options.keyboardShortcuts !== false)
            eventCenter.attachDOMEvent(domNode, 'keydown', handleKeydown);
        eventCenter.subscribe('shortcut-hints-change', () => {
            if (this.status)
                this.render();
        });
        eventCenter.attachDOMEvent(this.container!, 'mousemove', (event: Event) => {
            this.container!.classList.remove('mu-keyboard-navigation');
            if (!(event.target instanceof Element))
                return;

            const itemElement = event.target.closest<HTMLElement>('.item');
            if (!itemElement || !this.container!.contains(itemElement))
                return;

            const item = this.renderArray.find(({ label }) => {
                return label === itemElement.dataset.label;
            });
            if (item && item !== this.activeItem)
                this.activeItem = item;
        });
    }

    override step(direction: 'previous' | 'next') {
        if (!this.renderArray.length)
            return;
        this.container!.classList.add('mu-keyboard-navigation');
        super.step(direction);
    }

    override hide() {
        if (this.status)
            this._drawingTrace?.('menu-hidden');
        this._drawingTrace = undefined;
        this._selectSource = undefined;
        this.container!.classList.remove('mu-keyboard-navigation');
        super.hide();
    }

    showForSource(reference: ReferenceElement, text: string, context: IQuickInsertContext, select: (label: string) => void) {
        this._selectSource = select;
        this.show(reference);
        this._search(text, context);
    }

    render() {
        const { scrollElement, activeItem, renderData } = this;
        const { i18n } = this.muya;
        let children = renderData.map((section) => {
            const titleVnode = h('div.title', i18n.t(section.name).toUpperCase());
            const items = [];

            for (const item of section.children) {
                const { title, subTitle, label, icon } = item;
                const shortCut = getShortcutHint(this.options, label, item.shortCut);
                const iconVnode = h(
                    'div.icon-container',
                    renderMenuIcon({ label, icon }),
                );

                const description = h('div.description', [
                    h(
                        'div.big-title',
                        {
                            attrs: { title: `${i18n.t(title)}\n${i18n.t(subTitle)}` },
                        },
                        i18n.t(title),
                    ),
                ]);
                const shortCutVnode = shortCut ? h('div.short-cut', { attrs: { title: shortCut } }, [h('span', shortCut)]) : null;
                const selector
                    = activeItem!.label === label ? 'div.item.active' : 'div.item';
                items.push(
                    h(
                        selector,
                        {
                            dataset: { label },
                            on: {
                                click: () => {
                                    this.selectItem(item);
                                },
                            },
                        },
                        [iconVnode, description, shortCutVnode],
                    ),
                );
            }

            return h('section', [titleVnode, ...items]);
        });

        if (children.length === 0)
            children = [h('div.no-result', i18n.t('No result'))];

        const vnode = h('div', children);

        if (this.oldVNode)
            patch(this.oldVNode, vnode);
        else
            patch(scrollElement!, vnode);

        this.oldVNode = vnode;
    }

    private _getBlockContext(): IQuickInsertContext {
        const { muya, _block: block } = this;
        const topLevel = !!block?.parent?.parent?.isScrollPage;
        return {
            topLevel,
            frontMatter: muya.options.frontMatter && topLevel && !block?.parent?.prev,
            inline: this._inlineRange !== null,
            drawingTitle: muya.options.embeddedDrawing?.quickInsert?.title(),
        };
    }

    private _search(text: string, { topLevel, frontMatter, inline, drawingTitle } = this._getBlockContext()) {
        const { muya } = this;
        const { i18n } = muya;
        const menuConfig = deepClone(MENU_CONFIG);
        if (drawingTitle) {
            menuConfig.find(menu => menu.name === 'diagrams')?.children.push({
                ...DRAWING_INSERT_ITEM,
                title: drawingTitle,
            });
        }

        if (!frontMatter) {
            menuConfig
                .find(menu => menu.name === 'basic blocks')
                ?.children
                .splice(2, 1);
        }

        for (const menu of menuConfig) {
            menu.children = menu.children.filter(({ label }) => {
                if (inline)
                    return matchesInline(label, text);
                if (!canInsertLabel(label, muya))
                    return false;
                return topLevel || !(label.startsWith('github-alert ') || label === 'content-tabs' || label === 'fold-block' || isRichBlockName(label));
            });
        }
        const availableMenus = menuConfig.filter(menu => menu.children.length);
        let result = availableMenus;
        if (text !== '' && !inline) {
            result = [];

            for (const menu of availableMenus) {
                for (const child of menu.children) {
                    child.i18nTitle = i18n.t(child.title);
                    child.searchText = inlineCommands.get(child.label)?.join(' ') ?? i18n.t(child.subTitle);
                }

                const fuse = new Fuse(menu.children, {
                    includeScore: true,
                    keys: ['i18nTitle', 'title', 'searchText'],
                });
                const match = fuse
                    .search(text)
                    .map(i => ({ score: i.score, ...i.item }));
                if (match.length) {
                    result.push({
                        name: menu.name,
                        children: match,
                    });
                }
            }

            if (result.length) {
                result.sort((a, b) => {
                    return a.children[0].score! < b.children[0].score! ? -1 : 1;
                });
            }
        }
        this.renderData = result;
        this.render();
    }

    override selectItem(item: IQuickInsertMenuItem['children'][number] | null) {
        if (!item || !this.renderArray.includes(item))
            return;
        const { label } = item;
        if (this._selectSource) {
            const select = this._selectSource;
            this.hide();
            select(label);
            return;
        }
        const { _block: block, muya } = this;
        if (inlineCommands.has(label) && block) {
            const range = this._inlineRange;
            const insert = label === 'inline-blank' ? insertInlineBlank : insertInlineSpoiler;
            if (range && block.text.slice(range.start, range.end) === `/${range.query}`)
                insert(block, range.start, range.end);
            else if (!range && checkQuickInsert(block.text))
                insert(block, 0, block.text.length);
        }
        else if (label === DRAWING_INSERT_LABEL) {
            this._drawingTrace ??= this._startDrawingTrace();
            this._drawingTrace?.('command-selected');
            if (block?.outMostBlock)
                this._insertDrawing(block, this._drawingTrace);
            else
                this._drawingTrace?.('target-detached');
        }
        else {
            this._drawingTrace?.('different-command-selected');
            if (block?.outMostBlock)
                replaceBlockByLabel({ label, block: block.parent!, muya });
        }
        // delay hide to avoid dispatch enter handler
        setTimeout(this.hide.bind(this));
    }

    private _startDrawingTrace() {
        return this.muya.options.embeddedDrawing?.quickInsert?.startTrace?.();
    }

    private _insertDrawing(block: ParagraphContent, trace?: TDrawingInsertTrace) {
        const { muya } = this;
        const insert = muya.options.embeddedDrawing?.quickInsert?.open;
        muya.flush();
        const paragraph = block.parent;
        const attached = !!paragraph && muya.isBlockInDocument(block);
        const validQuery = checkQuickInsert(block.text);
        if (!insert || muya.isReadOnly || !paragraph || !attached || !validQuery) {
            trace?.('target-rejected', { hasHandler: !!insert, readOnly: muya.isReadOnly, attached, validQuery });
            return;
        }
        const { jsonState } = muya.editor;
        const snapshot = jsonState.rawState;
        const path = paragraph.path;
        const previous = paragraph.getState();
        const embeddedIndex = [...muya.domNode.querySelectorAll('.mu-embedded-drawing, .mu-inline-drawing')].filter(preview =>
            preview.compareDocumentPosition(paragraph.domNode!) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).length;
        insert({
            markdown: jsonState.getMarkdown(),
            embeddedIndex,
            replace: (markup) => {
                const [replacement] = jsonState.markdownToState(markup);
                const op = replaceOp(path, asDoc(previous), asDoc(replacement));
                return jsonState.getMarkdownFromState(asState(type.apply(asDoc(snapshot), op)));
            },
        }, trace);
    }

    getItemElement(item: IQuickInsertMenuItem['children'][number] | undefined) {
        if (!item)
            return null;
        const { label } = item;

        return query<HTMLElement>(`[data-label="${label}"]`, this.scrollElement!);
    }
}
