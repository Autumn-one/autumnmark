import type Parent from '../block/base/parent';
import type { Muya } from '../muya';
import type { IRichGroup } from '../utils/richBlocks';
import type { IBoardLane } from './boardLanes';
import { attachLanes, detachLanes } from './boardLanes';
import { place, unwrapColumns } from './columns';
import { addCard, moveCard } from './kanbanEdits';
import { makeButton } from './richButton';

interface ILaneView {
    cell: HTMLElement;
    count: HTMLElement;
    empty: HTMLElement;
    add: HTMLButtonElement;
}

interface IDestination {
    lane: IBoardLane;
    index: number;
    neighbor?: Parent;
    after?: boolean;
}

function badge(tag: 'div' | 'span', name: string): HTMLElement {
    const node = document.createElement(tag);
    node.className = `mu-block-chrome mu-kanban-${name}`;
    node.contentEditable = 'false';
    return node;
}

export class Kanban {
    private readonly _grid = document.createElement('div');
    private _lanes: IBoardLane[] = [];
    private _views: ILaneView[] = [];
    private _controls = new Map<Parent, HTMLButtonElement>();
    private _drag?: Parent;
    private _target?: IDestination;

    constructor(private _muya: Muya) {
        this._grid.className = 'mu-kanban';
        this._grid.addEventListener('dragover', event => this._over(event));
        this._grid.addEventListener('dragleave', (event) => {
            if (!(event.relatedTarget instanceof Node) || !this._grid.contains(event.relatedTarget))
                this._clearTarget();
        });
        this._grid.addEventListener('drop', event => this._drop(event));
    }

    setHidden(value: boolean): void {
        this._grid.hidden = value;
    }

    private _createView(index: number): ILaneView {
        const { i18n } = this._muya;
        const cell = document.createElement('div');
        cell.className = 'mu-kanban-column';
        const count = badge('span', 'count');
        const empty = badge('div', 'empty');
        empty.textContent = i18n.t('No cards');
        const add = makeButton('mu-block-chrome mu-kanban-add', i18n.t('Add card'), 'M12 5v14M5 12h14');
        add.contentEditable = 'false';
        add.append(i18n.t('Add card'));
        add.addEventListener('mousedown', event => event.preventDefault());
        add.addEventListener('click', (event) => {
            event.stopPropagation();
            const lane = this._lanes[index];
            if (lane && this._muya.isEditable)
                addCard(this._muya, lane.heading);
        });
        cell.append(count);
        this._grid.append(cell);
        return { cell, count, empty, add };
    }

    private _handle(card: Parent): HTMLButtonElement {
        const button = makeButton('mu-block-chrome mu-kanban-move', this._muya.i18n.t('Move card'), 'M9 6h.2M15 6h.2M9 12h.2M15 12h.2M9 18h.2M15 18h.2');
        button.contentEditable = 'false';
        button.draggable = true;
        button.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight ArrowUp ArrowDown');
        button.addEventListener('keydown', event => this._key(event, card));
        button.addEventListener('keyup', event => event.stopPropagation());
        button.addEventListener('click', event => event.stopPropagation());
        button.addEventListener('dragstart', (event) => {
            if (!this._muya.isEditable || !event.dataTransfer) {
                event.preventDefault();
                return;
            }
            event.stopPropagation();
            event.dataTransfer.effectAllowed = 'move';
            event.dataTransfer.setData('application/x-autumnmark-card', 'move');
            event.dataTransfer.setDragImage?.(card.domNode!, 12, 12);
            card.domNode!.classList.add('mu-kanban-dragging');
            this._drag = card;
        });
        button.addEventListener('dragend', () => this._finishDrag());
        return button;
    }

    private _key(event: KeyboardEvent, card: Parent): void {
        if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key) || !this._muya.isEditable)
            return;
        event.preventDefault();
        event.stopPropagation();
        const column = this._lanes.findIndex(lane => lane.cards.includes(card));
        if (column < 0)
            return;
        const row = this._lanes[column].cards.indexOf(card);
        const dx = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
        const dy = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
        const dest = this._lanes[column + dx];
        if (!dest || row + dy < 0 || (!dx && row + dy >= dest.cards.length))
            return;
        const index = Math.min(row + dy, dest.cards.length);
        moveCard(this._muya, card, dest.heading, index);
        const next = this._lanes[column + dx]?.cards[index];
        if (next)
            this._controls.get(next)?.focus({ preventScroll: true });
    }

    private _destination(event: DragEvent): IDestination | undefined {
        if (!(event.target instanceof Element))
            return;
        const cell = event.target.closest('.mu-kanban-column');
        const lane = this._lanes[this._views.findIndex(view => view.cell === cell)];
        if (!lane)
            return;
        const candidates = lane.cards.filter(card => card !== this._drag);
        for (const [index, card] of candidates.entries()) {
            const rect = card.domNode!.getBoundingClientRect();
            if (event.clientY < rect.top + rect.height / 2)
                return { lane, index, neighbor: card };
        }
        return { lane, index: candidates.length, neighbor: candidates.at(-1), after: true };
    }

    private _over(event: DragEvent): void {
        if (!this._drag || !this._muya.isEditable)
            return;
        event.preventDefault();
        event.stopPropagation();
        const target = this._destination(event);
        if (target && this._target?.lane === target.lane && this._target.index === target.index)
            return;
        this._clearTarget();
        if (target) {
            this._target = target;
            target.lane.heading.domNode?.parentElement?.classList.add('mu-kanban-drop');
            target.neighbor?.domNode?.classList.add(target.after ? 'mu-kanban-after' : 'mu-kanban-before');
        }
    }

    private _drop(event: DragEvent): void {
        const card = this._drag;
        if (!card)
            return;
        event.preventDefault();
        event.stopPropagation();
        const target = this._destination(event);
        this._finishDrag();
        if (target && this._muya.isEditable)
            moveCard(this._muya, card, target.lane.heading, target.index);
    }

    private _clearTarget(): void {
        this._target?.lane.heading.domNode?.parentElement?.classList.remove('mu-kanban-drop');
        this._target?.neighbor?.domNode?.classList.remove('mu-kanban-before', 'mu-kanban-after');
        this._target = undefined;
    }

    private _finishDrag(): void {
        this._clearTarget();
        this._drag?.domNode?.classList.remove('mu-kanban-dragging');
        this._drag = undefined;
    }

    private _arrange(lane: IBoardLane, view: ILaneView, nodes: Parent[], controls: Map<Parent, HTMLButtonElement>): void {
        const { cell, count, empty, add } = view;
        place(cell, lane.heading.domNode!, cell.firstElementChild);
        place(cell, count, lane.heading.domNode!.nextElementSibling);
        if (count.textContent !== String(lane.cards.length))
            count.textContent = String(lane.cards.length);
        let next = count.nextElementSibling;
        for (const block of nodes) {
            place(cell, block.domNode!, next);
            next = block.domNode!.nextElementSibling;
        }
        if (lane.cards.length)
            empty.remove();
        else
            place(cell, empty, next);
        if (!this._muya.isEditable) {
            add.remove();
            return;
        }
        if (cell.lastElementChild !== add)
            cell.append(add);
        for (const card of lane.cards) {
            const handle = this._controls.get(card) ?? this._handle(card);
            if (card.domNode!.lastElementChild !== handle)
                card.domNode!.append(handle);
            controls.set(card, handle);
        }
    }

    refresh(group: IRichGroup, blocks: Parent[], source: boolean): void {
        if (source || this._views.length !== group.headings.length)
            this.dispose();
        if (source)
            return;
        if (!this._views.length)
            this._views = group.headings.map((_, index) => this._createView(index));
        const marker = blocks[group.start].domNode!;
        if (marker.nextElementSibling !== this._grid)
            marker.after(this._grid);
        const cards = new Set(this._lanes.flatMap(lane => lane.cards));
        detachLanes(this._lanes);
        this._lanes = attachLanes(group, blocks);
        const controls = new Map<Parent, HTMLButtonElement>();
        this._lanes.forEach((lane, index) => {
            const start = group.headings[index] + 1;
            const end = group.headings[index + 1] ?? group.end;
            this._arrange(lane, this._views[index], blocks.slice(start, end), controls);
            for (const card of lane.cards) {
                card.domNode!.classList.add('mu-kanban-card');
                cards.delete(card);
            }
        });
        for (const card of cards)
            card.domNode?.classList.remove('mu-kanban-card');
        for (const [card, handle] of this._controls) {
            if (!controls.has(card))
                handle.remove();
        }
        this._controls = controls;
    }

    dispose(): void {
        this._finishDrag();
        detachLanes(this._lanes);
        for (const lane of this._lanes) {
            for (const card of lane.cards)
                card.domNode?.classList.remove('mu-kanban-card');
        }
        for (const button of this._controls.values())
            button.remove();
        this._controls.clear();
        unwrapColumns(this._grid, this._views.map(view => view.cell));
        this._lanes = [];
        this._views = [];
    }
}
