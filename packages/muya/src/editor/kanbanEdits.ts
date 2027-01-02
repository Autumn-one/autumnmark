import type Parent from '../block/base/parent';
import type { Muya } from '../muya';
import type { IBulletListState, IOrderListState, ITaskListItemState, ITaskListState } from '../state/types';
import { ScrollPage } from '../block/scrollPage';
import { isAnyListState, markdownListMarker } from '../state/types';
import { boardLanes } from './boardLanes';

type TList = IBulletListState | IOrderListState | ITaskListState;

function compatible(list: Parent, state: TList): boolean {
    if (list.blockName !== state.name)
        return false;
    const current = list.getState();
    return isAnyListState(current) && markdownListMarker(current) === markdownListMarker(state);
}

function emptyList(muya: Muya, source: TList, offset = 0): Parent {
    const meta = { ...source.meta };
    if ('start' in meta) {
        meta.start += offset;
        delete meta.sourceMarkers;
    }
    return ScrollPage.loadBlock(source.name).create(muya, { meta, children: [] });
}

// Markdown mixes tasks and plain items in one list, but Muya stores adjacent runs separately.
function splitBefore(list: Parent, first: Parent): Parent {
    const state = list.getState();
    if (!isAnyListState(state))
        throw new Error('Expected a board list');
    const tail = emptyList(list.muya, state, list.offset(first));
    list.parent!.insertAfter(tail, list);
    let item: Parent | null = first;
    while (item) {
        const next: Parent | null = item.next ?? null;
        item.insertInto(tail);
        item = next;
    }
    return tail;
}

function placeCard(card: Parent, state: TList, previous: Parent | undefined, next: Parent | undefined, end: Parent): void {
    const before = previous?.parent ?? null;
    const after = next?.parent ?? null;
    if (after && compatible(after, state)) {
        card.insertInto(after, next);
    }
    else if (before && compatible(before, state)) {
        card.insertInto(before);
    }
    else {
        let anchor = after ?? end;
        if (next && after && after === before)
            anchor = splitBefore(after, next);
        const list = emptyList(card.muya, state);
        anchor.parent!.insertBefore(list, anchor);
        card.insertInto(list);
    }
}

export function moveCard(muya: Muya, card: Parent, targetHeading: Parent, position: number): void {
    if (!muya.isEditable || !Number.isSafeInteger(position) || position < 0)
        return;
    muya.flush();
    if (!muya.isBlockInDocument(card) || !muya.isBlockInDocument(targetHeading))
        return;
    const lanes = boardLanes(muya, targetHeading);
    const target = lanes.find(lane => lane.heading === targetHeading);
    const source = lanes.find(lane => lane.cards.includes(card));
    const list = card.parent;
    if (!source || !target || !list)
        return;
    const state = list.getState();
    if (!isAnyListState(state))
        return;

    const remaining = target.cards.filter(item => item !== card);
    const index = Math.min(position, remaining.length);
    if (source === target && source.cards[index] === card)
        return;
    muya.transact(() => {
        placeCard(card, state, remaining[index - 1], remaining[index], target.end);
        if (list.length() === 0)
            list.remove();
    });
}

export function addCard(muya: Muya, heading: Parent): void {
    if (!muya.isEditable)
        return;
    muya.flush();
    if (!muya.isBlockInDocument(heading))
        return;
    const lane = boardLanes(muya, heading).find(lane => lane.heading === heading);
    if (!lane)
        return;
    const text = muya.i18n.t('New card');
    const state: ITaskListItemState = {
        name: 'task-list-item',
        meta: { checked: false },
        children: [{ name: 'paragraph', text }],
    };
    const card: Parent = ScrollPage.loadBlock(state.name).create(muya, state);
    muya.transact(() => {
        let list = lane.lists.at(-1);
        if (list?.blockName !== 'task-list') {
            list = emptyList(muya, {
                name: 'task-list',
                meta: { marker: muya.options.bulletListMarker, loose: muya.options.preferLooseListItem },
                children: [],
            });
            lane.end.parent!.insertBefore(list, lane.end);
        }
        list.insertBefore(card);
    });
    card.firstContentInDescendant()?.setCursor(0, text.length, true);
}
