// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getCursorCoords } from '../cursorCoords';

afterEach(() => {
    vi.restoreAllMocks();
    document.getSelection()?.removeAllRanges();
    document.body.replaceChildren();
});

function selectText(start: number, end: number) {
    const paragraph = document.createElement('p');
    paragraph.textContent = 'wrapped text';
    document.body.appendChild(paragraph);
    const range = document.createRange();
    range.setStart(paragraph.firstChild!, start);
    range.setEnd(paragraph.firstChild!, end);
    document.getSelection()!.addRange(range);
}

function mockRects(rects: DOMRect[]) {
    vi.spyOn(Range.prototype, 'getClientRects').mockReturnValue(
        Object.assign(rects, { item: (index: number) => rects[index] ?? null }),
    );
}

describe('caret coordinates at a soft wrap (#3510)', () => {
    it('uses the new line for a collapsed range with two caret rects', () => {
        selectText(8, 8);
        const previousLine = new DOMRect(400, 100, 0, 20);
        const nextLine = new DOMRect(0, 120, 0, 20);
        mockRects([previousLine, nextLine]);
        expect(getCursorCoords()).toBe(nextLine);
        expect(getCursorCoords(true)).toBe(nextLine);
    });

    it('keeps the requested endpoint for a non-collapsed selection', () => {
        selectText(0, 12);
        const start = new DOMRect(0, 100, 100, 20);
        const end = new DOMRect(0, 120, 100, 20);
        mockRects([start, end]);
        expect(getCursorCoords()).toBe(start);
        expect(getCursorCoords(true)).toBe(end);
    });

    it('keeps a single caret rect unchanged', () => {
        selectText(4, 4);
        const caret = new DOMRect(40, 100, 0, 20);
        mockRects([caret]);
        expect(getCursorCoords()).toBe(caret);
    });

    it('returns null when no selection exists', () => {
        expect(getCursorCoords()).toBeNull();
    });

    it('uses the hidden marker box when a caret lands in its wrapped highlight', () => {
        const marker = document.createElement('span');
        marker.className = 'mu-hide';
        marker.innerHTML = '<span class="mu-highlight">source</span>';
        document.body.appendChild(marker);
        const box = new DOMRect(40, 100, 0, 0);
        vi.spyOn(marker, 'getBoundingClientRect').mockReturnValue(box);
        const wrapped = new DOMRect(40, 800, 0, 20);
        mockRects([wrapped]);
        const range = document.createRange();
        range.setStart(marker.firstChild!.firstChild!, 6);
        range.collapse(true);
        document.getSelection()!.addRange(range);
        expect(getCursorCoords()).toBe(box);
        marker.classList.remove('mu-hide');
        expect(getCursorCoords()).toBe(wrapped);
    });
});

describe('caret coordinates inside inactive preview blocks', () => {
    it('falls back to the enclosing figure rect while an html-block container is inactive', () => {
        const figure = document.createElement('figure');
        figure.className = 'mu-html-block';
        const container = document.createElement('pre');
        container.className = 'mu-html-container';
        container.textContent = '<span style="color: #006400">\ntext\n</span>';
        figure.appendChild(container);
        document.body.appendChild(figure);

        const figureRect = new DOMRect(40, 220, 600, 32);
        vi.spyOn(figure, 'getBoundingClientRect').mockReturnValue(figureRect);
        mockRects([new DOMRect(40, 2200, 0, 20)]);

        const range = document.createRange();
        range.setStart(container.firstChild!, 10);
        range.setEnd(container.firstChild!, 10);
        document.getSelection()!.addRange(range);

        expect(getCursorCoords()).toBe(figureRect);

        figure.classList.add('mu-active');
        expect(getCursorCoords()?.y).toBe(2200);
    });

    it('falls back to the enclosing figure rect for inactive math and diagram blocks', () => {
        for (const [blockClass, containerClass] of [
            ['mu-math-block', 'mu-math-container'],
            ['mu-diagram-block', 'mu-diagram-container'],
        ] as const) {
            document.body.replaceChildren();
            document.getSelection()?.removeAllRanges();

            const figure = document.createElement('figure');
            figure.className = blockClass;
            const container = document.createElement('pre');
            container.className = containerClass;
            container.textContent = 'x + y';
            figure.appendChild(container);
            document.body.appendChild(figure);

            const figureRect = new DOMRect(40, 300, 500, 48);
            vi.spyOn(figure, 'getBoundingClientRect').mockReturnValue(figureRect);
            mockRects([new DOMRect(40, 1800, 0, 20)]);

            const range = document.createRange();
            range.setStart(container.firstChild!, 2);
            range.setEnd(container.firstChild!, 2);
            document.getSelection()!.addRange(range);

            expect(getCursorCoords()).toBe(figureRect);
        }
    });
});
