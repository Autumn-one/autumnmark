import type { MarkedExtension } from 'marked';
import type { IMuyaOptions } from '../../types';
import type { ILexOption } from './types';
import { Marked } from 'marked';
import { markedHighlight } from 'marked-highlight';
import Prism from 'prismjs';
import { projectMarkdownMedia } from '../../state/mediaProjection';
import { codeLineIndent } from '../codeBlockLineNumbers';
import { codeFenceLanguage, codeHighlightLanguage, parseCodeFenceAnnotations } from '../codeFenceAnnotations';
import { diagramTypeOfLang } from '../diagram/fence';
import { escapeHTML } from '../index';
import { transformAliasToOrigin } from '../prism/loadLanguage';
import compactNestedLists from './compactNestedLists';
import codeFenceAnnotationsExtension, { renderAnnotatedLines } from './extensions/codeFenceAnnotations';
import contentTabsExtension from './extensions/contentTabs';
import drawingLayoutExtension from './extensions/drawingLayout';
import emojiExtension from './extensions/emoji';
import fancyListsHtmlExtension from './extensions/fancyListsHtml';
import foldBlocksExtension from './extensions/foldBlocks';
import footnoteExtension from './extensions/footnote';
import githubAlertsExtension from './extensions/githubAlerts';
import imageLayoutExtension from './extensions/imageLayout';
import inlineDelimitersExtension from './extensions/inlineDelimiters';
import inlineDiffExtension from './extensions/inlineDiff';
import markExtension from './extensions/mark';
import mathExtension, { doubleBackslashMathExtension, gfmMathExtension, singleBackslashMathExtension } from './extensions/math';
import multilineBlockquoteExtension from './extensions/multilineBlockquote';
import referenceDefinitionTabs from './extensions/referenceDefinitionTabs';
import richBlocksExtension from './extensions/richBlocks';
import spoilerExtension from './extensions/spoiler';
import superSubScriptExtension from './extensions/superSubscript';
import tableLayoutExtension from './extensions/tableLayout';
import fm, { frontMatterRender } from './frontMatter';
import { DEFAULT_OPTIONS } from './options';
import { useBlockHint } from './sourceLexer';
import walkTokens from './walkTokens';

type THighlightOptions = ILexOption & { preserveTabGroups?: boolean };

function grammarName(info: string) {
    const lang = codeHighlightLanguage(info);
    return lang && !diagramTypeOfLang(lang) ? transformAliasToOrigin([lang])[0] : '';
}

function highlightCode(code: string, language: string) {
    const grammar = Prism.languages[language];
    if (!grammar || typeof grammar !== 'object' || !Object.hasOwn(Prism.languages, language))
        return code;
    return Prism.highlight(code, grammar, language);
}

/** Render the literal block without reinterpreting embedded fences as Markdown. */
export async function renderCodeBlockLines(text: string, info: string, options?: Pick<IMuyaOptions, 'codeBlockLineNumbers' | 'readOnly' | 'wrapCodeBlocks'>) {
    const language = grammarName(info);
    if (language && !Prism.languages[language]) {
        const { loadLanguage } = await import('../prism');
        await loadLanguage(language).catch(() => {});
    }
    const { title, ranges } = parseCodeFenceAnnotations(info);
    const html = highlightCode(text, language);
    const indents = options?.readOnly && options.wrapCodeBlocks && /^[\t ]/m.test(text)
        ? text.split('\n').map(codeLineIndent)
        : undefined;
    return {
        language: codeFenceLanguage(info),
        title,
        lines: renderAnnotatedLines(html === text ? escapeHTML(text) : html, ranges, {
            lineNumbers: options?.codeBlockLineNumbers,
            indents,
        }),
    };
}

export function getHighlightHtml(src: string, options: THighlightOptions = {}) {
    const highlighter = markedHighlight((code, _language, info) => highlightCode(code, grammarName(info)));
    const { marked, markdown, finish } = prepareRender(src, options, highlighter);
    return finish(marked.parse(markdown, { async: false }));
}

export async function getHighlightHtmlAsync(src: string, options: THighlightOptions = {}) {
    // A PDF renderer has its own Prism registry, independent of the visible editor.
    const { loadLanguage } = await import('../prism');
    const pending = new Map<string, Promise<unknown>>();
    const highlighter = markedHighlight({
        async: true,
        async highlight(code, _language, info) {
            const language = grammarName(info);
            if (language && !Prism.languages[language]) {
                if (!pending.has(language)) {
                    const loading = loadLanguage(language).catch((error) => {
                        console.warn(`Unable to load the "${language}" grammar for export.`, error);
                    });
                    pending.set(language, loading);
                }
                await pending.get(language);
            }
            return highlightCode(code, language);
        },
    });
    const { marked, markdown, finish } = prepareRender(src, options, highlighter);
    return finish(await marked.parse(markdown, { async: true }));
}

function prepareRender(src: string, options: THighlightOptions, highlighter: MarkedExtension) {
    options = Object.assign({}, DEFAULT_OPTIONS, options);
    const { footnote, frontMatter, texMathDollars, texMathGfm, texMathSingleBackslash, texMathDoubleBackslash, superSubScript, highlightSyntax, inlineDiff, multilineBlockquote, fancyLists }
        = options;

    // Use a fresh Marked instance; repeated use() chains walkTokens and corrupts repeated renders.
    const marked = new Marked(highlighter, foldBlocksExtension(), referenceDefinitionTabs());
    marked.use(codeFenceAnnotationsExtension());
    marked.use(tableLayoutExtension());
    marked.use(drawingLayoutExtension(), imageLayoutExtension());

    marked.use({
        walkTokens: walkTokens({ texMathDollars, texMathGfm }),
        renderer: {
            paragraph(token) {
                // The desktop exporter sees only rendered paragraphs, after Markdown escapes are gone.
                if (!token.text.includes('\\') || !/^\s*\\?\[toc\\?\]\s*$/i.test(token.text))
                    return false;
                return `<p><span>${this.parser.parseInline(token.tokens)}</span></p>\n`;
            },
        },
    });

    marked.use(inlineDelimitersExtension(options.cjkEmphasis, fancyLists));
    if (src.includes('|'))
        marked.use(spoilerExtension());

    marked.use(emojiExtension({ isRenderEmoji: true }));

    if (texMathDollars) {
        useBlockHint(marked, mathExtension({
            throwOnError: false,
            useKatexRender: true,
        }), '$');
    }

    if (texMathGfm) {
        marked.use(
            gfmMathExtension({
                throwOnError: false,
                useKatexRender: true,
            }),
        );
    }

    if (texMathSingleBackslash) {
        marked.use(
            singleBackslashMathExtension({
                throwOnError: false,
                useKatexRender: true,
            }),
        );
    }

    if (texMathDoubleBackslash) {
        marked.use(
            doubleBackslashMathExtension({
                throwOnError: false,
                useKatexRender: true,
            }),
        );
    }

    if (superSubScript)
        marked.use(superSubScriptExtension());

    if (highlightSyntax)
        marked.use(markExtension());

    if (inlineDiff)
        marked.use(inlineDiffExtension());

    useBlockHint(marked, multilineBlockquoteExtension(multilineBlockquote === true), '>>>');
    marked.use(contentTabsExtension(options.preserveTabGroups));
    // Marked runs these hooks in reverse order. Rich groups need the original tab boundaries.
    marked.use(richBlocksExtension());
    marked.use(githubAlertsExtension(options.githubAlerts === true));

    if (footnote)
        useBlockHint(marked, footnoteExtension(), '[^');

    if (fancyLists)
        marked.use(fancyListsHtmlExtension());
    else
        // Export's pre-wrap stylesheet exposes marked's list-wrapper newlines (#5767).
        marked.use(compactNestedLists());

    let html = '';

    if (frontMatter) {
        const { token, src: newSrc } = fm(src);
        if (token) {
            html = frontMatterRender(token);
            src = newSrc;
        }
    }

    const projection = projectMarkdownMedia(src);
    return {
        marked,
        markdown: projection?.markdown ?? src,
        finish: (body: string) => html + (projection ? projection.restoreText(body) : body),
    };
}
