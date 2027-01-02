import type Parent from '../block/base/parent';
import type { Muya } from '../muya';
import type { IRichGroup } from '../utils/richBlocks';
import { countTasks } from './taskProgress';

interface IStep {
    button: HTMLButtonElement;
    done: boolean;
    tasks: string;
}

export class Steps {
    readonly count = document.createElement('span');
    private readonly _nodes = new Map<Parent, IStep>();

    constructor(private _muya: Muya) {
        this.count.className = 'mu-steps-count';
        this.count.setAttribute('role', 'status');
    }

    private _create(heading: Parent): IStep {
        const button = document.createElement('button');
        button.className = 'mu-step-toggle mu-block-chrome';
        button.type = 'button';
        button.contentEditable = 'false';
        const step = { button, done: false, tasks: '' };
        button.addEventListener('mousedown', event => event.preventDefault());
        button.addEventListener('click', (event) => {
            event.stopPropagation();
            step.done = !step.done;
            this._render();
        });
        this._nodes.set(heading, step);
        return step;
    }

    private _render(): void {
        let completed = 0;
        for (const [heading, step] of this._nodes) {
            if (step.done)
                completed++;
            heading.domNode?.classList.toggle('mu-step-done', step.done && !this.count.hidden);
            step.button.setAttribute('aria-pressed', String(step.done));
        }
        const summary = `${completed} / ${this._nodes.size}`;
        if (this.count.textContent !== summary)
            this.count.textContent = summary;
    }

    refresh(group: IRichGroup, blocks: Parent[], source: boolean): void {
        this.count.hidden = source;
        const current = new Set(group.headings.map(index => blocks[index]));
        for (const [heading, step] of this._nodes) {
            if (!current.has(heading)) {
                step.button.remove();
                heading.domNode?.classList.remove('mu-step-done');
                this._nodes.delete(heading);
            }
        }
        group.headings.forEach((index, section) => {
            const heading = blocks[index];
            const node = heading.domNode!;
            const step = this._nodes.get(heading) ?? this._create(heading);
            const { total, checked } = countTasks(blocks, index + 1, group.headings[section + 1] ?? group.end);
            // A manual check is local to this reading session until the underlying task counts change.
            const tasks = `${checked}/${total}`;
            if (tasks !== step.tasks) {
                step.tasks = tasks;
                step.done = total > 0 && checked === total;
            }
            const { button } = step;
            button.dataset.step = String(section + 1);
            button.setAttribute('aria-label', `${this._muya.i18n.t('Step')} ${section + 1}`);
            if (source)
                button.remove();
            else if (button.parentElement !== node)
                node.append(button);
        });
        this._render();
    }

    dispose(): void {
        for (const [heading, step] of this._nodes) {
            step.button.remove();
            heading.domNode?.classList.remove('mu-step-done');
        }
        this._nodes.clear();
    }
}
