// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { getClipBoardHtml, getSanitizeClipboardHtml } from '../../utils/marked';
import { sanitizeExportHtml } from '../../utils/sanitizeExportHtml';
import { MarkdownToHtml } from '../markdownToHtml';
import { renderToStaticHTML } from '../renderToStaticHTML';

const quiz = [
    '<!-- quiz -->',
    '### Pick **one**',
    '- [ ] A\n- [x] **B**',
    'Because *letters*.',
    '### Pick more',
    '- [x] North\n\n- [ ] South\n\n- [X] `West`',
    '<!-- /quiz -->',
    'After.',
].join('\n\n');

it('keeps markup and clean anchors but no checked inputs, labels or visible explanations', async () => {
    const { html, headings } = await new MarkdownToHtml(quiz).renderHtmlWithHeadings();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    expect(headings.map(heading => heading.slug)).toEqual(['pick-one', 'pick-more']);
    const questions = doc.querySelectorAll('section.mu-quiz-question');
    expect(questions).toHaveLength(2);
    expect(questions[0].classList.contains('mu-quiz-single')).toBe(true);
    expect(questions[1].classList.contains('mu-quiz-multiple')).toBe(true);
    expect(questions[0].getAttribute('data-quiz-key')).toBe('1');
    expect(questions[1].getAttribute('data-quiz-key')).toBe('0,2');
    expect(questions[0].querySelector('.mu-quiz-text strong')?.textContent).toBe('B');
    expect(questions[0].querySelector('.mu-quiz-explanation[hidden] em')?.textContent).toBe('letters');
    expect(questions[1].querySelector('.mu-quiz-explanation')).toBeNull();
    expect(questions[1].querySelector('.mu-quiz-text code')?.textContent).toBe('West');
    expect(doc.querySelectorAll('.mu-quiz-option')).toHaveLength(5);
    expect(doc.querySelector('input, [aria-checked], [aria-selected], [aria-pressed], [checked]')).toBeNull();
    expect(doc.querySelector('.mu-quiz + p')?.textContent).toBe('After.');
    expect(doc.body.textContent).not.toMatch(/\[[ x]\]/i);
});

it.each([getClipBoardHtml, getSanitizeClipboardHtml])('copies the questions and formatted choices as ordinary lists without answers', (copy) => {
    const html = copy(quiz);
    expect(html).not.toMatch(/mu-quiz|data-quiz-key|\[x\]|checked|Because|<!-- quiz/);
    expect(html).toContain('<h3>Pick <strong>one</strong></h3>');
    expect(html).toContain('<li><strong>B</strong></li>');
    expect(html).toContain('<li><code>West</code></li>');
});

it.each([
    quiz.replace('<!-- quiz -->', '<!-- quiz type="single" -->'),
    quiz.replace('<!-- quiz -->', '<!-- quiz type="multiple" -->'),
    quiz.replace('<!-- /quiz -->', ''),
    quiz.replace('### Pick more', '#### Pick more'),
    quiz.replace('- [ ] A', '- A'),
    quiz.replace('- [ ] A\n', ''),
    quiz.replace('- [x] **B**', '- [ ] **B**'),
    quiz.replace('- [x] **B**', '- [x] **B**\n  - Nested'),
    quiz.replace('Because *letters*.', 'Because *letters*.\n\nExtra.'),
])('keeps an invalid quiz as ordinary Markdown', (source) => {
    const html = renderToStaticHTML(source);
    expect(html).not.toContain('mu-quiz');
    expect(html).toContain('<input');
    expect(html).toContain('<strong>B</strong>');
});

it.each(['', '01', '-1', '1,0', '0,0', '0;1', '0,9', '1,2', '0', '1'])('rejects malformed or mismatched multiple-choice keys %j', (key) => {
    const html = [
        '<div class="mu-rich-group mu-quiz">',
        `<section class="mu-quiz-question mu-quiz-multiple" data-quiz-key="${key}">`,
        '<h3>Prompt</h3><div class="mu-quiz-options">',
        '<div class="mu-quiz-option"><span class="mu-quiz-text">1</span></div>',
        '<div class="mu-quiz-option"><span class="mu-quiz-text">2</span></div></div>',
        '</section></div><p data-quiz-key="0">Ignored</p>',
    ].join('');
    expect(sanitizeExportHtml(html)).not.toContain('data-quiz-key');
});
