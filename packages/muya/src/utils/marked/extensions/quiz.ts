import type { Parser, Token, Tokens } from 'marked';
import type { IRichGroup } from '../../richBlocks';

function choiceTokens(item: Tokens.ListItem): Token[] | undefined {
    if (!item.task)
        return;
    // Marked puts the checkbox beside the text in tight lists and inside the paragraph in loose lists.
    const blocks = item.tokens.filter(token => token.type !== 'checkbox' && token.type !== 'space');
    const body = blocks[0];
    if (blocks.length !== 1 || (body.type !== 'text' && body.type !== 'paragraph') || !body.tokens)
        return;
    const content = body.tokens.filter(token => token.type !== 'checkbox');
    return content.some(token => token.raw.trim()) ? content : undefined;
}

export function quizList(token: Token): { quiz: boolean; correct: number } | undefined {
    if (token.type !== 'list' || token.items.length < 2)
        return;
    let correct = 0;
    for (const item of token.items) {
        if (!choiceTokens(item))
            return;
        if (item.checked)
            correct++;
    }
    return { quiz: correct > 0, correct };
}

export function renderQuiz(group: IRichGroup, tokens: Token[], parser: Parser, clipboard: boolean): string {
    const questions = group.headings.map((heading) => {
        const index = heading - group.start - 1;
        const prompt = parser.parse([tokens[index]]);
        const list = tokens[index + 1] as Tokens.List;
        const key: number[] = [];
        const options = list.items.map((item, position) => {
            if (item.checked)
                key.push(position);
            const choice = parser.parseInline(choiceTokens(item)!);
            return clipboard ? `<li>${choice}</li>` : `<div class="mu-quiz-option"><span class="mu-quiz-text">${choice}</span></div>`;
        });
        if (clipboard)
            return `${prompt}<ol>${options.join('')}</ol>\n`;
        const mode = key.length > 1 ? 'multiple' : 'single';
        const next = tokens[index + 2];
        const explanation = next?.type === 'paragraph' && next.tokens
            ? `<div class="mu-quiz-explanation" hidden>${parser.parseInline(next.tokens)}</div>`
            : '';
        return `<section class="mu-quiz-question mu-quiz-${mode}" data-quiz-key="${key.join(',')}">${prompt}`
            + `<div class="mu-quiz-options">${options.join('')}</div>${explanation}</section>`;
    });
    return clipboard ? questions.join('') : `<div class="mu-rich-group mu-quiz">${questions.join('')}</div>\n`;
}
