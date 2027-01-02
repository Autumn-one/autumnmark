import type Parent from '../block/base/parent';
import type { Muya } from '../muya';
import type { IRichGroup } from '../utils/richBlocks';

export interface IBoardLane {
    heading: Parent;
    lists: Parent[];
    cards: Parent[];
    end: Parent;
}

const owners = new WeakMap<Parent, IBoardLane[]>();

export function boardLanes(muya: Muya, heading: Parent): IBoardLane[] {
    if (heading.parent !== muya.editor.scrollPage || !muya.isBlockInDocument(heading))
        return [];
    return owners.get(heading) ?? [];
}

export function detachLanes(lanes: IBoardLane[]): void {
    for (const { heading } of lanes) {
        if (owners.get(heading) === lanes)
            owners.delete(heading);
    }
}

export function attachLanes(group: IRichGroup, blocks: Parent[]): IBoardLane[] {
    const lanes = group.headings.map((start, index) => {
        const end = group.headings[index + 1] ?? group.end;
        const lists = blocks.slice(start + 1, end).filter(block => block.blockName !== 'paragraph');
        const cards = lists.flatMap(list => list.map(child => child).filter(child => child.isParent()));
        return { heading: blocks[start], lists, cards, end: blocks[end] };
    });
    for (const lane of lanes)
        owners.set(lane.heading, lanes);
    return lanes;
}
