import { describe, expect, it } from 'vitest';
import { parseMarkdownWithSourceOffsets } from '../../../state/markdownToState';
import { lexSourceBlocks } from '../lexBlock';

const options = { frontMatter: false, footnote: true, texMathDollars: true, multilineBlockquote: true };

describe('block extension start hints', () => {
    it('preserves the offsets of sparse markers after many paragraphs', () => {
        const blocks = Array.from({ length: 3200 }, (_, i) => `Row ${i} costs $100`);
        blocks[800] = '$$\na+b\n$$';
        blocks[1600] = '>>>\nquoted\n>>>';
        blocks[2400] = '$\nx\n$';
        blocks.push('[^end]: last footnote');
        const markdown = blocks.join('\n\n');
        const { state, offsets } = parseMarkdownWithSourceOffsets(markdown, options);
        let offset = 0;
        expect(offsets).toEqual(blocks.map((block) => {
            const start = offset;
            offset += block.length + 2;
            return start;
        }));
        expect(state[800]).toMatchObject({ name: 'math-block', text: 'a+b' });
        expect(state[1600]).toMatchObject({ name: 'block-quote', children: [{ text: 'quoted' }] });
        expect(state[2400]).toMatchObject({ name: 'math-block', text: 'x' });
        expect(state.at(-1)).toMatchObject({ name: 'footnote', meta: { identifier: 'end' } });
    });

    it('matches unmodified Marked across nested inputs and reuse of the same extensions', () => {
        for (const markdown of [
            'first\n\nsecond',
            'a\n\nb\n[^a]: one\n[^b]: two\n\nmore\n$$\nx\n$$',
            'start\n\n> before\n> $$\n> x\n> $$\n\nafter\n[^b]: last',
            'a\n\n- before\n  [^item]: body\n\n  $$\n  y\n  $$\n\nafter\n>>>\nz\n>>>',
            'a\n\n[^outer]: body\n    [^inner]: literal\n\nnext\n[^end]: end',
            'before\n$100\n\n>>>\nquote\n>>>\n\nplain',
            'first\n\nsecond',
        ]) {
            const { tokens, marked } = lexSourceBlocks(markdown, options);
            const baseline = new marked.Lexer({ ...marked.defaults });
            expect(tokens).toEqual([...baseline.blockTokens(markdown)]);
        }
    });
});
