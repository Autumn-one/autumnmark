// @vitest-environment happy-dom
import type { Token } from '../model/types';
import { describe, expect, it } from 'vitest';
import { MarkdownToState } from '../../state/markdownToState';
import ExportMarkdown from '../../state/stateToMarkdown';
import { tokenizer } from '../lexer';
import { tokenEvents } from '../model/traversal';
import { generator, SourceGenerationMode } from '../serialization';

function spoilers(tokens: Token[]) {
    return [...tokenEvents(tokens)].filter(event => !event.exiting && event.token.type === 'spoiler');
}

describe('spoiler syntax', () => {
    it('keeps source offsets and nested formats across CJK and astral characters', () => {
        const source = '答🌙||**月亮**||，||天空||。';
        const tokens = tokenizer(source);
        expect(tokens.map(token => token.type)).toEqual(['text', 'spoiler', 'text', 'spoiler', 'text']);
        const span = tokens[1];
        if (span.type !== 'spoiler')
            throw new Error('Expected a spoiler');
        expect(span.marker).toBe('||');
        expect(span.range).toEqual({ start: 3, end: 13 });
        expect(span.children.map(token => token.type)).toEqual(['strong']);
        expect(generator(tokens, SourceGenerationMode.RebuildWrappers)).toBe(source);
    });

    it.each([
        '||',
        '||||',
        '|||a|||',
        '|||a||',
        '||a|||',
        '||a',
        'a||',
        'a || b || c',
        '||  ||',
        '|| leading||',
        '||trailing ||',
        '||\u3000wide||',
        '||a\nb||',
        '||a\tb ||',
        '\\|\\|text\\|\\|',
        '\\||text||',
        '||text\\||',
        '`||code||`',
        '[||text||](/page)',
        '[link](/url/||path||)',
        '![||alt||](/image.png)',
        '$||v||$',
        '$$||v||$$',
        'math $1 + ||v||$ inside',
    ])('preserves literal or protected pipes in %j', (source) => {
        const tokens = tokenizer(source);
        expect(spoilers(tokens)).toHaveLength(0);
        expect(generator(tokens)).toBe(source);
    });

    it('distinguishes escaped closers from even backslash runs', () => {
        const source = '||one\\|\\|two|| and ||end\\\\||';
        const tokens = tokenizer(source);
        expect(spoilers(tokens)).toHaveLength(2);
        expect(generator(tokens, SourceGenerationMode.RebuildWrappers)).toBe(source);
    });

    it.each([
        ['texMathGfm', '$`||x||`$'],
        ['texMathSingleBackslash', '\\(||x||\\)'],
        ['texMathDoubleBackslash', '\\\\(||x||\\\\)'],
    ])('honors %s math', (option, source) => {
        const tokens = tokenizer(source, { options: { [option]: true } });
        expect(spoilers(tokens)).toHaveLength(0);
        expect(generator(tokens)).toBe(source);
    });

    it('only sees cell-local pipes after GFM has resolved separators and escapes', () => {
        const markdown = '| A | B | C |\n| --- | --- | --- |\n| a || b |\n| c | \\|\\|answer\\|\\| | d |\n';
        const parser = new MarkdownToState();
        const [table] = parser.generate(markdown);
        if (table.name !== 'table')
            throw new Error('Expected a table');
        const cells = table.children.map(row => row.children.map(cell => cell.text));
        expect(cells[1]).toEqual(['a', '', 'b']);
        expect(cells[2]).toEqual(['c', '||answer||', 'd']);
        expect(spoilers(tokenizer(cells[1][1], { profile: 'table-cell' }))).toHaveLength(0);
        expect(spoilers(tokenizer(cells[2][1], { profile: 'table-cell' }))).toHaveLength(1);
        const saved = new ExportMarkdown().generate([table]);
        expect(saved).toContain('\\|\\|answer\\|\\|');
        expect(parser.generate(saved)).toEqual([table]);
    });
});
