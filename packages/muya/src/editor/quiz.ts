import type Parent from '../block/base/parent';
import type { Muya } from '../muya';
import type { IQuizController } from '../utils/quiz.js';
import type { IRichGroup } from '../utils/richBlocks';
import { parseInline } from '../inline/parser/lexer';
import { tokensToInlineHtml } from '../inline/projection';
import { mountQuiz } from '../utils/quiz.js';
import { quizLabels } from '../utils/quizLabels';

interface IChoice {
    text: string;
    correct: boolean;
}

export function quizChoices(block: Parent): IChoice[] {
    if (block.blockName !== 'task-list' || block.children.length < 2)
        return [];
    const choices: IChoice[] = [];
    for (const item of block.children.iterator()) {
        if (!item.isParent() || item.children.length !== 1 || item.firstChild?.blockName !== 'paragraph' || !('checked' in item))
            return [];
        const text = item.firstContentInDescendant()?.text ?? '';
        if (!text.trim())
            return [];
        choices.push({ text, correct: Boolean(item.checked) });
    }
    return choices;
}

export class Quiz {
    readonly root = document.createElement('div');
    private _controller?: IQuizController;
    private _source = '';
    private _headings = new Map<Parent, HTMLElement>();

    constructor(private _muya: Muya) {
        this.root.className = 'mu-block-chrome mu-quiz';
        this.root.contentEditable = 'false';
        this.root.setAttribute('role', 'group');
        this.root.setAttribute('aria-label', _muya.i18n.t('Quiz'));
    }

    private _text(name: string, text: string, heading?: Parent): HTMLElement {
        const element = document.createElement(name === 'text' ? 'span' : 'div');
        element.className = `mu-quiz-${name}`;
        const profile = heading?.blockName === 'atx-heading' ? 'atx-heading' : 'inline';
        const labels = this._muya.editor.inlineEngine.collectReferenceDefinitions();
        // The outline projection keeps formatting but never embeds another interactive control in an option.
        element.innerHTML = tokensToInlineHtml(parseInline(text, { profile, labels, options: this._muya.options }));
        return element;
    }

    heading(block: Parent): HTMLElement | undefined {
        const prompt = this._headings.get(block);
        if (prompt?.parentElement?.hidden)
            this._controller?.showAll();
        return prompt;
    }

    refresh(group: IRichGroup, blocks: Parent[]): void {
        const questions = group.headings.map((index, i) => ({
            prompt: blocks[index].firstContentInDescendant()?.text ?? '',
            choices: quizChoices(blocks[index + 1]),
            explanation: (group.headings[i + 1] ?? group.end) > index + 2
                ? blocks[index + 2].firstContentInDescendant()?.text ?? ''
                : '',
        }));
        const source = JSON.stringify(questions);
        if (source === this._source && group.headings.every(index => this._headings.has(blocks[index])))
            return;
        this._source = source;
        this._controller?.destroy();
        this._headings.clear();
        this.root.replaceChildren();
        questions.forEach(({ prompt, choices, explanation }, i) => {
            const heading = blocks[group.headings[i]];
            const section = document.createElement('section');
            const correct = choices.flatMap((choice, index) => choice.correct ? [index] : []);
            section.className = `mu-quiz-question ${correct.length > 1 ? 'mu-quiz-multiple' : 'mu-quiz-single'}`;
            section.dataset.quizKey = correct.join(',');
            const title = this._text('prompt', prompt, heading);
            this._headings.set(heading, title);
            const options = document.createElement('div');
            options.className = 'mu-quiz-options';
            for (const choice of choices) {
                const option = document.createElement('div');
                option.className = 'mu-quiz-option';
                option.append(this._text('text', choice.text));
                options.append(option);
            }
            section.append(title, options);
            if (explanation) {
                const detail = this._text('explanation', explanation);
                detail.hidden = true;
                section.append(detail);
            }
            this.root.append(section);
        });
        this._controller = mountQuiz(this.root, quizLabels(this._muya.i18n));
    }

    dispose(): void {
        this._controller?.destroy();
        this.root.remove();
        this._headings.clear();
    }
}
