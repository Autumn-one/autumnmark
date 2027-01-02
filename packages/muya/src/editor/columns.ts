import type Parent from '../block/base/parent';
import type { Muya } from '../muya';
import type { IRichGroup } from '../utils/richBlocks';
import { columnRatios, columnSource, columnTracks } from '../utils/richBlocks';
import { columnSeparator } from './columnResize';

export function place(parent: HTMLElement, element: HTMLElement, before: Element | null): void {
    if (element === before)
        return;
    if (parent.moveBefore && parent.isConnected && element.isConnected)
        parent.moveBefore(element, before);
    else
        parent.insertBefore(element, before);
}

export function unwrapColumns(grid: HTMLElement, cells: HTMLElement[]): void {
    const parent = grid.parentElement;
    if (parent) {
        for (const cell of cells) {
            for (const node of Array.from(cell.children)) {
                if (node instanceof HTMLElement && !node.classList.contains('mu-block-chrome'))
                    place(parent, node, grid);
            }
        }
    }
    grid.remove();
    grid.replaceChildren();
}

// Only the DOM gains wrappers. Every Markdown block keeps its ScrollPage parent and original OT path.
export class Columns {
    private readonly _grid = document.createElement('div');
    private _cells: HTMLElement[] = [];
    private _separators: HTMLElement[] = [];
    private _tracks = '';
    private _marker = '';

    constructor(private _muya: Muya) {
        this._grid.className = 'mu-columns';
    }

    setHidden(value: boolean): void {
        this._grid.hidden = value;
    }

    private _commit(start: Parent, index: number, widths: number[]): void {
        const content = start.firstContentInDescendant();
        if (!content || !this._muya.isEditable || !this._muya.isBlockInDocument(start) || content.text !== this._marker)
            return;
        const source = columnSource(content.text, widths);
        if (source !== content.text) {
            this._muya.transact(() => {
                content.text = source;
                content.update();
            });
        }
        this._separators[index]?.focus({ preventScroll: true });
    }

    private _setTracks(start: Parent, widths: number[]): void {
        const tracks = columnTracks(widths);
        const marker = start.firstContentInDescendant()?.text ?? '';
        const count = this._muya.isEditable ? widths.length - 1 : 0;
        if (this._tracks === tracks && marker === this._marker && this._separators.length === count)
            return;
        this._marker = marker;
        this._tracks = tracks;
        this._grid.style.gridTemplateColumns = tracks;
        for (const separator of this._separators)
            separator.remove();
        this._separators = [];
        for (let index = 0; index < count; index++) {
            const separator = columnSeparator(this._muya, this._grid, index, widths, values => this._commit(start, index, values));
            this._cells[index].append(separator);
            this._separators.push(separator);
        }
    }

    refresh(group: IRichGroup, blocks: Parent[], source: boolean): void {
        const start = blocks[group.start];
        const marker = start.domNode!;
        const widths = columnRatios(group);
        if (source || this._cells.length !== widths.length)
            this.dispose();
        if (source)
            return;

        if (!this._cells.length) {
            this._cells = widths.map(() => {
                const cell = document.createElement('div');
                cell.className = 'mu-column';
                this._grid.append(cell);
                return cell;
            });
        }
        if (marker.nextElementSibling !== this._grid)
            marker.after(this._grid);
        this._setTracks(start, widths);

        let column = 0;
        let next = this._cells[column].firstElementChild;
        for (let index = group.start + 1; index < group.end; index++) {
            const element = blocks[index].domNode!;
            place(this._cells[column], element, next);
            if (group.separators[column] === index) {
                column++;
                next = this._cells[column].firstElementChild;
            }
            else {
                next = element.nextElementSibling;
            }
        }
    }

    dispose(): void {
        unwrapColumns(this._grid, this._cells);
        this._cells = [];
        this._separators = [];
        this._tracks = '';
    }
}
