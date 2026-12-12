import type { MarkedExtension, Token, TokenizerStartFunction, TokensList } from 'marked';
import type { IFrontmatterToken, ILexOption, TLexedToken } from './types';
import { Lexer, Marked } from 'marked';
import compatibleTaskList from './compatibleTaskList';
import drawingLayoutExtension from './extensions/drawingLayout';
import fancyListsExtension, { endListItemsAtFancyMarkers } from './extensions/fancyLists';
import footnoteExtension from './extensions/footnote';
import githubAlertsExtension, { normalizeGithubAlertTokens } from './extensions/githubAlerts';
import mathExtension, { doubleBackslashMathExtension, gfmMathExtension, singleBackslashMathExtension } from './extensions/math';
import multilineBlockquoteExtension from './extensions/multilineBlockquote';
import referenceDefinitionTabs from './extensions/referenceDefinitionTabs';
import tableLayoutExtension from './extensions/tableLayout';
import fm from './frontMatter';
import { DEFAULT_OPTIONS } from './options';
import { restoreCodeTabs } from './restoreCodeTabs';
import walkTokens from './walkTokens';

const markedCache = new Map<string, Marked>();
const blockMarkers = new WeakMap<TokenizerStartFunction, string>();

function useBlockHint(marked: Marked, extension: MarkedExtension, marker: string) {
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

class SourceLexer extends Lexer {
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

function markedCacheKey(options: ILexOption): string {
    return [
        options.texMathDollars ? 1 : 0,
        options.texMathGfm ? 1 : 0,
        options.texMathSingleBackslash ? 1 : 0,
        options.texMathDoubleBackslash ? 1 : 0,
        options.footnote ? 1 : 0,
        options.multilineBlockquote === true ? 1 : 0,
        options.fancyLists ? 1 : 0,
        options.githubAlerts === true ? 1 : 0,
    ].join('');
}

function getMarkedInstance(options: ILexOption): Marked {
    const key = markedCacheKey(options);
    const cached = markedCache.get(key);
    if (cached)
        return cached;

    const m = new Marked(referenceDefinitionTabs(), tableLayoutExtension(), drawingLayoutExtension());

    if (options.texMathDollars) {
        useBlockHint(m, mathExtension({
            throwOnError: false,
            useKatexRender: false,
        }), '$');
    }

    if (options.texMathGfm) {
        m.use(
            gfmMathExtension({
                throwOnError: false,
                useKatexRender: false,
            }),
        );
    }

    if (options.texMathSingleBackslash) {
        m.use(
            singleBackslashMathExtension({
                throwOnError: false,
                useKatexRender: false,
            }),
        );
    }

    if (options.texMathDoubleBackslash) {
        m.use(
            doubleBackslashMathExtension({
                throwOnError: false,
                useKatexRender: false,
            }),
        );
    }

    if (options.footnote) {
        useBlockHint(m, footnoteExtension(), '[^');
    }

    useBlockHint(m, multilineBlockquoteExtension(options.multilineBlockquote === true), '>>>');

    if (options.fancyLists)
        m.use(fancyListsExtension());

    // Lexer must receive this instance’s defaults to see its registered extensions.
    m.use(githubAlertsExtension(options.githubAlerts === true));
    markedCache.set(key, m);
    return m;
}

/** Keep the original root tokens for consumers that need exact source positions. */
export function lexSourceBlocks(
    src: string,
    options: ILexOption = DEFAULT_OPTIONS,
) {
    options = Object.assign({}, DEFAULT_OPTIONS, options);
    const { frontMatter, fancyLists } = options;
    const tokens: (Token | IFrontmatterToken)[] = [];

    const m = getMarkedInstance(options);

    if (frontMatter) {
        const { token } = fm(src);
        if (token) {
            // Leave the line endings after the closing delimiter to the block lexer.
            const raw = token.raw.trimEnd();
            tokens.push({ ...token, raw });
            src = src.slice(raw.length);
        }
    }

    const lexer = new SourceLexer({ ...m.defaults });
    if (fancyLists)
        endListItemsAtFancyMarkers(lexer);
    const parsed = lexer.blockTokens(src);
    if (src.includes('\t'))
        restoreCodeTabs(parsed, src);
    tokens.push(...parsed);
    return { tokens, lexer, marked: m };
}

export function lexBlock(src: string, options: ILexOption = DEFAULT_OPTIONS): TLexedToken[] {
    const { tokens: source, lexer, marked } = lexSourceBlocks(src, options);
    const tokens = compatibleTaskList(source as Token[]);
    if (options.githubAlerts)
        normalizeGithubAlertTokens(tokens as Token[], lexer);
    marked.walkTokens(tokens as Token[], walkTokens(options));

    // walkTokens and compatibleTaskList populate Muya fields absent from marked’s declared token types.
    return tokens as TLexedToken[];
}
