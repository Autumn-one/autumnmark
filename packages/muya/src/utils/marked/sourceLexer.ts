import type { Marked, MarkedExtension, MarkedOptions, Token, TokenizerStartFunction, TokensList } from 'marked';
import { Lexer } from 'marked';

const blockMarkers = new WeakMap<TokenizerStartFunction, string>();

export function useBlockHint(marked: Marked, extension: MarkedExtension, marker: string) {
    for (const rule of extension.extensions ?? []) {
        if ('level' in rule && rule.level === 'block' && rule.start)
            blockMarkers.set(rule.start, marker);
    }
    marked.use(extension);
}

// Marked gives each paragraph's start hints the remaining source minus one
// character. The next match stays put as the root lexer consumes that suffix.
function cachedStart(source: string, start: TokenizerStartFunction): TokenizerStartFunction {
    let next = -1;
    return function (suffix) {
        const offset = source.length - suffix.length;
        if (offset < 1 || source[offset] !== suffix[0])
            return start.call(this, suffix);
        // A hint can point just past its required newline. At equality the
        // newline is already gone and the original matcher must run again.
        if (offset < next)
            return next === Infinity ? undefined : next - offset;
        const found = start.call(this, suffix);
        next = typeof found === 'number' && found >= 0 ? offset + found : Infinity;
        return found;
    };
}

function rootHints(source: string, starts: TokenizerStartFunction[]) {
    const hints: TokenizerStartFunction[] = [];
    for (const start of starts) {
        const marker = blockMarkers.get(start);
        if (!marker)
            hints.push(start);
        else if (source.includes(marker))
            hints.push(cachedStart(source, start));
    }
    return hints;
}

class SourceLexer<ParserOutput, RendererOutput> extends Lexer<ParserOutput, RendererOutput> {
    private _depth = 0;
    private readonly _originalStarts = this.options.extensions?.startBlock ?? [];

    override blockTokens(src: string, tokens?: Token[], clipped?: boolean): Token[];
    override blockTokens(src: string, tokens?: TokensList, clipped?: boolean): TokensList;
    override blockTokens(src: string, tokens?: Token[], clipped?: boolean): Token[] {
        const { extensions, pedantic } = this.options;
        if (!extensions?.startBlock || pedantic || this._depth > 1)
            return super.blockTokens(src, tokens, clipped);

        // Deindented list, quote and footnote bodies have independent offsets.
        // They must never read or advance the root's next-match positions.
        const hints = this._depth ? this._originalStarts : rootHints(src, extensions.startBlock);
        this.options.extensions = { ...extensions, startBlock: hints.length ? hints : undefined };
        this._depth++;
        try {
            return super.blockTokens(src, tokens, clipped);
        }
        finally {
            this._depth--;
            this.options.extensions = extensions;
        }
    }
}

export function createSourceLexer<P, R>(options?: MarkedOptions<P, R>): Lexer<P, R> {
    return new SourceLexer({ ...options });
}
