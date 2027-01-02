import type { MarkedExtension, Token, Tokens } from 'marked';
import { Lexer } from 'marked';
import { contentTabHeading, contentTabsMarker, findContentTabGroups } from '../../contentTabs';

function boundary(text: string): Tokens.HTML {
    return { type: 'html', block: true, pre: false, raw: '', text };
}

function expandContentTabs(tokens: Token[], lexer: Lexer, preserveGroups: boolean): void {
    const descriptions = tokens.map(token => ({
        marker: token.type === 'html' ? contentTabsMarker(token.raw) : undefined,
        heading: token.type === 'heading' ? contentTabHeading(token.raw.replace(/\r?\n$/, '')) : undefined,
    }));
    const openings = new Map<number, Tokens.HTML>();
    for (const group of findContentTabGroups(descriptions)) {
        tokens[group.start] = { type: 'space', raw: tokens[group.start].raw };
        tokens[group.end] = preserveGroups ? boundary('</div></div>') : { type: 'space', raw: tokens[group.end].raw };
        for (const index of group.headings) {
            const heading = tokens[index] as Tokens.Heading;
            const text = descriptions[index].heading!.label;
            tokens[index] = { ...heading, text, tokens: lexer.inlineTokens(text) };
            if (preserveGroups) {
                // A preamble belongs outside the switchable panels, even for nested groups.
                const prefix = index === group.headings[0] ? '<div class="mu-export-tabs">' : '</div>';
                openings.set(index, boundary(`${prefix}<div class="mu-export-panel">`));
            }
        }
    }
    for (const token of tokens) {
        if (token.type === 'list') {
            for (const item of token.items)
                expandContentTabs(item.tokens, lexer, preserveGroups);
        }
        else if (['blockquote', 'githubAlert', 'multilineBlockquote', 'footnote'].includes(token.type) && 'tokens' in token && Array.isArray(token.tokens)) {
            expandContentTabs(token.tokens, lexer, preserveGroups);
        }
    }
    if (openings.size) {
        const original = tokens.slice();
        tokens.length = 0;
        for (const [index, token] of original.entries()) {
            const opening = openings.get(index);
            if (opening)
                tokens.push(opening);
            tokens.push(token);
        }
    }
}

export default function contentTabsExtension(preserveGroups = false): MarkedExtension {
    return {
        hooks: {
            processAllTokens(tokens) {
                const lexer = new Lexer(this.options);
                if ('links' in tokens)
                    lexer.tokens.links = tokens.links;
                expandContentTabs(tokens, lexer, preserveGroups);
                return tokens;
            },
        },
    };
}
