import type { Middleware } from '@floating-ui/dom';
import type { VNode } from 'snabbdom';
import type { Muya } from '../../index';
import type { TSelection } from '../../selection/types';
import type { ITableSelectionToolIcon } from './config';
import { flip, hide, offset, shift } from '@floating-ui/dom';
import { SelectionType } from '../../selection/types';
import { findScrollContainer } from '../../utils/dom';
import { h, patch } from '../../utils/snabbdom';
import BaseFloat from '../baseFloat';
import icons from './config';

import './index.css';

const defaultOptions = {
    placement: 'top' as const,
    offsetOptions: {
        mainAxis: 6,
        crossAxis: 0,
        alignmentAxis: 0,
    },
    showArrow: false,
};

export class TableSelectionToolbar extends BaseFloat {
    static pluginName = 'tableSelectionTools';
    public override capturesContentKeydown = false;

    private _oldVNode: VNode | null = null;
    private _icons: ITableSelectionToolIcon[] = icons;
    private _toolsContainer: HTMLDivElement = document.createElement('div');
    private _dragging = false;

    constructor(muya: Muya, options = {}) {
        const name = 'mu-table-selection-tools';
        const opts = Object.assign({}, defaultOptions, options);
        super(muya, name, opts);
        this.options = opts;
        this.container!.appendChild(this._toolsContainer);
        this.floatBox!.classList.add('mu-table-selection-tools-container');
        this.listen();
    }

    protected override getPositionMiddleware(): Middleware[] {
        const boundary = findScrollContainer(this.muya.domNode);
        return [
            offset(this.options.offsetOptions),
            flip({ boundary, padding: 8 }),
            shift({ boundary, padding: 8, crossAxis: true }),
            hide({ boundary }),
        ];
    }

    private _hasExternalFocus(): boolean {
        const focused = document.activeElement;
        return focused !== null && focused !== document.body
            && !this.muya.domNode.contains(focused) && !this.container?.contains(focused);
    }

    override listen() {
        const { eventCenter, domNode } = this.muya;
        super.listen();

        eventCenter.subscribe('selection-change', ({ selection }) => this._syncSelection(selection));
        eventCenter.subscribe('json-change', () => {
            if (this.status)
                this._syncSelection(this.muya.getSelection());
        });
        eventCenter.attachDOMEvent(document, 'focusin', () => {
            if (this._hasExternalFocus())
                this.hide();
        });
        eventCenter.attachDOMEvent(domNode, 'mousedown', (event) => {
            if (event instanceof MouseEvent && event.button === 2)
                return;
            this._dragging = true;
            this.hide();
        });
        eventCenter.attachDOMEvent(document, 'mouseup', () => {
            if (!this._dragging)
                return;
            this._dragging = false;
            requestAnimationFrame(() => {
                if (this.container?.isConnected)
                    this._syncSelection(this.muya.getSelection());
            });
        });
    }

    private _syncSelection(selection: TSelection | null) {
        const tableSelection = this.muya.editor.selection.table;
        if (
            selection?.kind !== SelectionType.TABLE
            || this.muya.isReadOnly
            || this._dragging
            || tableSelection.isDragging
            || this._hasExternalFocus()
            || !tableSelection.hasSelection
        ) {
            this.hide();
            return;
        }

        const initialRect = tableSelection.getSelectionRect();
        if (!initialRect) {
            this.hide();
            return;
        }

        this._render();
        this.show({
            getBoundingClientRect: () => tableSelection.getSelectionRect() ?? initialRect,
        });
    }

    private _render() {
        const { _icons: toolIcons, _oldVNode: oldVNode, _toolsContainer: toolsContainer } = this;
        const { i18n } = this.muya;
        const selected = this.muya.editor.selection.table.selectedRange;
        const state = selected && selected.table.outMostBlock
            ? selected.table.cellsAlignmentState(selected.range)
            : { align: 'none' as const, hasOverrides: false };

        const children = toolIcons.map((item) => {
            const icon = h(
                'i.icon',
                h(
                    'i.icon-inner',
                    {
                        style: {
                            'background': `url(${item.icon}) no-repeat`,
                            'background-size': '100%',
                        },
                    },
                    '',
                ),
            );
            const iconWrapper = h('div.icon-wrapper', icon);

            let selector = `li.item.${item.type}`;
            if (item.type !== 'reset' && state.align === item.type)
                selector += '.active';
            if (item.type === 'reset' && !state.hasOverrides)
                selector += '.disabled';

            return h(
                selector,
                {
                    attrs: {
                        title: i18n.t(item.tooltip),
                    },
                    on: {
                        mousedown: (event: Event) => {
                            event.preventDefault();
                            event.stopPropagation();
                        },
                        click: (event: Event) => {
                            this._selectItem(event, item);
                        },
                    },
                },
                [iconWrapper],
            );
        });

        const vnode = h('ul', children);
        if (oldVNode)
            patch(oldVNode, vnode);
        else
            patch(toolsContainer, vnode);

        this._oldVNode = vnode;
    }

    private _selectItem(event: Event, item: ITableSelectionToolIcon) {
        event.preventDefault();
        event.stopPropagation();

        const selected = this.muya.editor.selection.table.selectedRange;
        if (!selected || !selected.table.outMostBlock) {
            this.hide();
            return;
        }

        if (item.type === 'reset')
            selected.table.resetCellsAlign(selected.range);
        else
            selected.table.alignCells(selected.range, item.type);

        this._render();
    }
}
