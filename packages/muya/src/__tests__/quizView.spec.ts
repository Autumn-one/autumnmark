// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { Muya } from '../muya';
import { findHeadingBySlug } from '../state/getTOC';

const choices = '- [ ] A\n- [x] B';
const quiz = `${[
    '<!-- quiz -->',
    '### First question',
    choices,
    'Explanation **one**.',
    '### Second question',
    '- [x] C\n- [ ] D\n- [x] E',
    'Explanation two.',
    '<!-- /quiz -->',
].join('\n\n')}\n`;
const instances: Muya[] = [];

function boot(markdown = quiz, readOnly = false) {
    window.MUYA_VERSION = 'test';
    const host = document.createElement('div');
    document.body.append(host);
    const muya = new Muya(host, { markdown, readOnly });
    muya.init({ focus: false });
    instances.push(muya);
    return muya;
}

function press(root: Element, selector: string, index = 0) {
    root.querySelectorAll<HTMLElement>(selector)[index].click();
}

afterEach(() => {
    for (const muya of instances.splice(0))
        muya.destroy();
    document.getSelection()?.removeAllRanges();
});

describe('quiz sessions', () => {
    it.each([
        quiz.replace('<!-- /quiz -->', ''),
        quiz.replace(choices, '- [ ] No'),
        quiz.replace(choices, '- [ ] A\n- [ ] B'),
        quiz.replace(choices, '- [x] A\n  - [ ] B\n- [ ] C'),
        quiz.replace('### First', 'First'),
        quiz.replace('### Second', '#### Second'),
        quiz.replace('<!-- quiz -->', '<!-- quiz type="single" -->'),
        quiz.replace('<!-- quiz -->', '<!-- quiz type="multiple" -->'),
    ])('leaves incomplete questions and ambiguous keys in source form (%#)', (markdown) => {
        const muya = boot(markdown);
        expect(muya.domNode.querySelector('.mu-quiz, .mu-rich-hidden')).toBeNull();
    });

    it('keeps answers and explanations out of the ungraded controls, including after a reset', () => {
        const muya = boot();
        const root = muya.domNode.querySelector('.mu-quiz')!;
        const pristine = () => {
            expect(root.querySelectorAll('.mu-quiz-option[aria-checked=false]')).toHaveLength(5);
            expect(root.querySelector('input, .mu-quiz-answer, .mu-quiz-missed, .mu-quiz-wrong')).toBeNull();
            expect(root.querySelectorAll('.mu-quiz-explanation[hidden]')).toHaveLength(2);
            expect(root.querySelector('.mu-quiz-feedback')?.textContent).toBe('');
        };
        pristine();
        press(root, '.mu-quiz-option', 1);
        press(root, '.mu-quiz-option', 2);
        press(root, '.mu-quiz-option', 3);
        press(root, '.mu-quiz-submit');
        expect(root.querySelector('.mu-quiz-score')?.textContent).toContain('1 / 2');
        expect(root.querySelector('.mu-quiz-missed .mu-quiz-text')?.textContent).toBe('E');
        expect(root.querySelector('.mu-quiz-wrong .mu-quiz-text')?.textContent).toBe('D');
        press(root, '.mu-quiz-explain');
        expect(root.querySelector('.mu-quiz-explanation:not([hidden]) strong')?.textContent).toBe('one');
        press(root, '.mu-quiz-review');
        expect(root.querySelectorAll('.mu-quiz-question:not([hidden])')).toHaveLength(1);
        const heading = findHeadingBySlug(muya, muya.getTOC()[0].slug);
        expect(heading?.textContent).toBe('First question');
        expect(root.querySelectorAll('.mu-quiz-question:not([hidden])')).toHaveLength(2);
        press(root, '.mu-quiz-reset');
        pristine();
        expect(muya.getMarkdown()).toBe(quiz);
        expect(muya.getHistory().stack.undo).toHaveLength(0);
    });

    it('aggregates scores within one page and isolates in-progress choices across prewarmed tabs', () => {
        const markdown = `${quiz}\n${quiz}`;
        const a = { id: 'a', readOnly: true, markdown, context: { id: 'a' } };
        const b = { id: 'b', readOnly: true, markdown, context: { id: 'b' } };
        const muya = boot(markdown, true);
        const doc = muya.domNode;
        muya.bindActiveDocument(a.id, markdown, a.context);
        press(doc, '.mu-quiz-option', 1);
        press(doc, '.mu-quiz-submit');
        press(doc, '.mu-quiz-option', 5);
        expect(doc.querySelector('.mu-quiz-total')?.textContent).toContain('1 / 4');
        muya.prewarmDocument(b);
        muya.activateDocument(b);
        expect(doc.querySelector('.mu-quiz-graded, .mu-quiz-option[aria-checked=true]')).toBeNull();
        muya.activateDocument(a);
        expect(doc.querySelectorAll('.mu-quiz-option[aria-checked=true]')).toHaveLength(2);
        expect(doc.querySelectorAll('.mu-quiz-graded')).toHaveLength(1);
        expect(muya.getMarkdown()).toBe(markdown);
        expect(muya.getHistory().stack.undo).toHaveLength(0);
    });
});
