import type { MarkedExtension, Token } from 'marked';
import { spoilerMatch } from '../../spoiler';

interface ISpoilerToken {
    type: 'spoiler';
    raw: string;
    text: string;
    tokens: Token[];
}

export default function spoilerExtension(clipboard = false): MarkedExtension {
    return {
        extensions: [{
            name: 'spoiler',
            level: 'inline',
            start(source) {
                const index = source.indexOf('||');
                return index < 0 ? undefined : index;
            },
            tokenizer(source, tokens) {
                const { lexer } = this;
                if (lexer.state.inLink || lexer.state.inRawBlock || !source.startsWith('||'))
                    return;
                const previous = tokens.at(-1);
                if (previous?.type === 'text' && /[|$]$/.test(previous.raw))
                    return;
                const match = spoilerMatch(source);
                if (!match)
                    return;
                const text = match[2] + match[3];
                return { type: 'spoiler', raw: match[0], text, tokens: lexer.inlineTokens(text) };
            },
            renderer(token) {
                const body = this.parser.parseInline((token as ISpoilerToken).tokens);
                return clipboard ? body : `<span class="mu-spoiler"><span class="mu-spoiler-body">${body}</span></span>`;
            },
        }],
    };
}
