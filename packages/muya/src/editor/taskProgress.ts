import type Parent from '../block/base/parent';
import type { Muya } from '../muya';
import type { IRichGroup } from '../utils/richBlocks';
import { progressValue } from '../utils/richBlocks';

export function countTasks(blocks: Parent[], start: number, end: number) {
    let total = 0;
    let checked = 0;
    for (let index = start; index < end; index++) {
        blocks[index].depthFirstTraverse((node) => {
            if (node.blockName !== 'task-list-item' || !('checked' in node))
                return;
            total++;
            if (node.checked)
                checked++;
        });
    }
    return { total, checked };
}

export class TaskProgress {
    readonly summary = document.createElement('div');
    private readonly _count = document.createElement('span');
    private readonly _meter = document.createElement('progress');
    private readonly _percent = document.createElement('strong');

    constructor(muya: Muya) {
        this.summary.className = 'mu-progress-summary';
        this._count.className = 'mu-progress-count';
        this._meter.setAttribute('aria-label', muya.i18n.t('Task progress'));
        this._percent.className = 'mu-progress-percent';
        this.summary.append(this._count, this._meter, this._percent);
    }

    refresh(group: IRichGroup, blocks: Parent[], source: boolean): void {
        this.summary.hidden = source;
        const { total, checked } = countTasks(blocks, group.start + 1, group.end);
        const count = `${checked} / ${total}`;
        if (count === this._count.textContent)
            return;
        this._count.textContent = count;
        this._meter.max = Math.max(1, total);
        this._meter.value = checked;
        this._meter.setAttribute('aria-valuetext', count);
        this._percent.textContent = `${progressValue(checked, total)}%`;
        this.summary.classList.toggle('mu-progress-complete', total > 0 && checked === total);
    }
}
