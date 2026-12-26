import { describe, expect, it } from 'vitest';
import { MarkdownToState } from '../markdownToState';
import ExportMarkdown from '../stateToMarkdown';

// #1841 — a fenced code block whose info-string fence is longer than 3
// backticks (needed when the block's content itself contains a ``` line) was
// always re-serialized with exactly 3 backticks, so the first ``` inside the
// content prematurely closed the block and the saved markdown was corrupt.

function gen(markdown: string, texMathGfm = false): Parameters<ExportMarkdown['generate']>[0] {
    return new MarkdownToState({
        footnote: false,
        texMathDollars: false,
        texMathGfm,
        texMathSingleBackslash: false,
        texMathDoubleBackslash: false,
        trimUnnecessaryCodeBlockEmptyLines: false,
        frontMatter: false,
    }).generate(markdown) as unknown as Parameters<ExportMarkdown['generate']>[0];
}

function openingFence(md: string): string {
    return md.split('\n')[0];
}

describe('code fence length (#1841)', () => {
    it('keeps a fence long enough to wrap content that contains ```', () => {
        const input = '````\n```\nfoo\n```\n````\n';

        const md = new ExportMarkdown().generate(gen(input));

        expect(openingFence(md)).toMatch(/^`{4,}$/);

        const reparsed = gen(md) as Array<{ name: string; text?: string }>;
        const codeBlocks = reparsed.filter(b => b.name === 'code-block');
        expect(codeBlocks).toHaveLength(1);
        expect(codeBlocks[0].text).toContain('```');
    });

    it('round-trips a long-fenced block byte-stably', () => {
        const input = '````js\n```\nconst a = 1\n```\n````\n';
        const once = new ExportMarkdown().generate(gen(input));
        const twice = new ExportMarkdown().generate(gen(once));
        expect(twice).toBe(once);
    });

    it('still uses a plain 3-backtick fence for ordinary blocks', () => {
        const input = '```js\nconst a = 1\n```\n';
        const md = new ExportMarkdown().generate(gen(input));
        expect(openingFence(md)).toBe('```js');
    });
});

it.each(['mermaid', 'math'])('protects interior fence lines in nested %s blocks', (lang) => {
    for (const prefix of ['', '> ', '- ']) {
        const indent = prefix === '- ' ? '  ' : prefix;
        const input = [`${prefix}\`\`\`\`${lang}`, `${indent}before`, `${indent}\`\`\``, `${indent}after`, `${indent}\`\`\`\``].join('\n');
        const original = gen(input, true);
        const exported = new ExportMarkdown().generate(original);
        expect(exported).toContain(`\`\`\`\`${lang}`);
        expect(gen(exported, true)).toEqual(original);
    }
});

it('keeps table columns and reaches stable GFM escapes after the first parse', () => {
    for (const marker of ['', '`']) {
        for (let count = 0; count <= 5; count++) {
            const state = gen('| head | end |\n| --- | --- |\n| body | last |\n');
            const table = state[0];
            if (table.name !== 'table')
                throw new Error('Expected table');
            const cell = (n: number) => `${marker}a${'\\'.repeat(n)}|b${marker}`;
            for (const row of table.children)
                row.children[0].text = cell(count);
            const once = new ExportMarkdown().generate(state);
            const parsed = gen(once);
            // GFM consumes one escape even inside code spans, leaving an even run.
            for (const row of table.children)
                row.children[0].text = cell(count - count % 2);
            expect(parsed).toEqual(state);
            expect(new ExportMarkdown().generate(parsed)).toBe(once);
        }
    }
});
