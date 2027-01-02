// @vitest-environment happy-dom

import { afterEach, expect, it } from 'vitest';
import { forgetViewport, retainedViewportNodes, retainViewport, trimViewports } from '../viewportBudget';

const sessions: object[] = [];
afterEach(() => sessions.splice(0).forEach(forgetViewport));

function retain(owner: object, chars: number) {
    const session = {};
    sessions.push(session);
    const root = document.createElement('div');
    root.append(document.createElement('p'));
    retainViewport(session, owner, root, 1, chars, () => forgetViewport(session));
}

it('reserves the latest page in another pane before spending the shared character budget', () => {
    const left = {};
    const right = {};
    retain(left, 500000);
    for (let i = 0; i < 6; i++)
        retain(right, 250000);
    trimViewports();
    expect(retainedViewportNodes(left)).toBe(1);
    expect(retainedViewportNodes(right)).toBe(4);
});

it('keeps the base cap for heavy viewports', () => {
    const owner = {};
    for (let i = 0; i < 4; i++)
        retain(owner, 300000);
    trimViewports();
    expect(retainedViewportNodes(owner)).toBe(3);
});
