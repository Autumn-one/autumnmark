// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { Muya } from '../../muya';
import { boardLanes } from '../boardLanes';
import { addCard, moveCard } from '../kanbanEdits';

const editors: Muya[] = [];

function board(first: string, second = '') {
    return ['<!-- kanban -->', '### Planned', first, '### Done', second, '<!-- /kanban -->'].filter(Boolean).join('\n\n');
}

function boot(markdown: string) {
    window.MUYA_VERSION = 'test';
    const host = document.createElement('div');
    document.body.append(host);
    const muya = new Muya(host, { markdown });
    muya.init({ focus: false });
    editors.push(muya);
    const headings = muya.editor.scrollPage!.map(node => node).filter(node => node.isParent() && node.blockName === 'atx-heading');
    const heading = headings[0];
    if (!heading?.isParent())
        throw new Error('Board has no heading');
    const lanes = boardLanes(muya, heading);
    expect(lanes).toHaveLength(2);
    return { muya, lanes, before: muya.getMarkdown() };
}

function checkHistory(muya: Muya, before: string) {
    const after = muya.getMarkdown();
    expect(muya.getHistory().stack.undo).toHaveLength(1);
    muya.undo();
    expect(muya.getMarkdown()).toBe(before);
    muya.redo();
    expect(muya.getMarkdown()).toBe(after);
}

afterEach(() => {
    for (const muya of editors.splice(0))
        muya.destroy();
    document.getSelection()?.removeAllRanges();
});

describe('kanban edits', () => {
    it('moves a checked card and its children to an empty lane', () => {
        const { muya, lanes, before } = boot(board('- [x] **Review**\n  - [ ] Notes'));
        const card = lanes[0].cards[0];
        const original = card.getState();
        moveCard(muya, card, lanes[1].heading, 10);
        const [source, target] = boardLanes(muya, lanes[0].heading);
        expect(source.lists).toHaveLength(0);
        expect(target.cards[0].getState()).toEqual(original);
        expect(muya.getMarkdown()).toContain('### Done\n\n- [x] **Review**');
        checkHistory(muya, before);
    });

    it('uses the position after removal for same-lane moves', () => {
        const { muya, lanes, before } = boot(board('- First\n- Second\n- Third'));
        moveCard(muya, lanes[0].cards[0], lanes[0].heading, 2);
        expect(muya.getMarkdown()).toContain('- Second\n- Third\n- First');
        checkHistory(muya, before);
    });

    it.each([
        ['- [x] New', '- One\n- Two', '- One\n- [x] New\n- Two'],
        ['- New', '- [x] One\n- [ ] Two', '- [x] One\n- New\n- [ ] Two'],
    ])('splits a different list type around %s without changing task state', (item, target, expected) => {
        const { muya, lanes, before } = boot(board(item, target));
        moveCard(muya, lanes[0].cards[0], lanes[1].heading, 1);
        expect(muya.getMarkdown()).toContain(expected);
        const reopened = boot(muya.getMarkdown());
        expect(reopened.lanes[1].cards).toHaveLength(3);
        checkHistory(muya, before);
    });

    it.each(['', '- Plain', '- [x] Earlier'])('adds a selected task to the lane containing "%s"', (target) => {
        const { muya, lanes, before } = boot(board('- First', target));
        addCard(muya, lanes[1].heading);
        const card = boardLanes(muya, lanes[1].heading)[1].cards.at(-1)!;
        expect(muya.getMarkdown()).toContain('- [ ] New card');
        const first = card.firstContentInDescendant()!;
        expect(muya.editor.activeContentBlock).toBe(first);
        expect(first.getCursor()).toMatchObject({ start: { offset: 0 }, end: { offset: first.text.length } });
        checkHistory(muya, before);
    });

    it('ignores drops outside the source board, invalid indices and stale or read-only targets', () => {
        const { muya, lanes, before } = boot(`${board('- [ ] Original')}\n\n${board('- Other')}`);
        const card = lanes[0].cards[0];
        const secondBoard = muya.editor.scrollPage!.lastChild?.prev;
        if (!secondBoard?.isParent())
            throw new Error('Expected a second board');
        expect(boardLanes(muya, secondBoard)).toHaveLength(2);
        moveCard(muya, card, secondBoard, 0);
        moveCard(muya, card, lanes[0].heading, 0);
        for (const index of [0.5, -1, Number.NaN])
            moveCard(muya, card, lanes[1].heading, index);
        muya.setReadOnly(true);
        addCard(muya, lanes[0].heading);
        moveCard(muya, card, lanes[1].heading, 0);
        expect(muya.getMarkdown()).toBe(before);
        expect(muya.getHistory().stack.undo).toHaveLength(0);
        muya.setReadOnly(false);
        muya.setContent('Replaced');
        moveCard(muya, card, lanes[1].heading, 0);
        addCard(muya, lanes[0].heading);
        expect(muya.getMarkdown()).toBe('Replaced\n');
    });
});
