import type { IMuyaOptions } from '../types';
import githubMarkdownCss from 'github-markdown-css/github-markdown-light.css?inline';
import katexCss from 'katex/dist/katex.css?inline';
import prismCss from 'prismjs/themes/prism.css?inline';
import exportStyle from '../assets/styles/exportStyle.css?inline';
import editorPrismCss from '../assets/styles/prismjs/light.theme.css?inline';
import { EXPORT_DOMPURIFY_CONFIG } from '../config';
import { isHTMLElement, sanitize, unescapeHTML } from '../utils';
import loadRenderer from '../utils/diagram';
import { renderMermaid } from '../utils/diagram/mermaid';

import { getHighlightHtmlAsync } from '../utils/marked/getHighlightHtml';
import { prepareExportPictures } from '../utils/pictureFlow';
import { sanitizeExportHtml } from '../utils/sanitizeExportHtml';
import { uniqueHeadingSlug } from '../utils/slug';
import { transformFootnotes } from './transformFootnotes';

// Inline core styles so exported documents render offline.

const CDN_STYLESHEET_LINKS = `  <!-- https://cdnjs.com/libraries/github-markdown-css -->
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/github-markdown-css/5.2.0/github-markdown-light.css" integrity="sha512-n5zPz6LZB0QV1eraRj4OOxRbsV7a12eAGfFcrJ4bBFxxAwwYDp542z5M0w24tKPEhKk2QzjjIpR5hpOjJtGGoA==" crossorigin="anonymous" referrerpolicy="no-referrer" />
  <!-- https://katex.org/docs/browser -->
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css" integrity="sha384-GvrOXuhMATgEsSwCs4smul74iXGOixntILdUW9XmUC6+HX0sLNAK3q71HotJqlAn" crossorigin="anonymous">
  <!-- https://cdnjs.com/libraries/prism -->
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/prism/9000.0.1/themes/prism.min.css" integrity="sha512-/mZ1FHPkg6EKcxo0fKXF51ak6Cr2ocgDi5ytaTBjsQZIH/RNs6GF6+oId/vPe3eJB836T36nXwVh/WBl/cWT4w==" crossorigin="anonymous" referrerpolicy="no-referrer" />`;

// Place after exportStyle to override paragraph and tight-list soft-break whitespace.
const SOFT_NEWLINE_AS_SPACE_OVERRIDE = `
.markdown-body p,
.markdown-body li:not(:has(> p)) {
    white-space: normal;
}
`;

export async function getKatexExportCss(): Promise<string> {
    const { embedExportFonts } = await import('../utils/embedExportFonts');
    return embedExportFonts(katexCss);
}

export interface IExportHeading {
    lvl: number;
    content: string;
    contentHtml: string;
    slug: string;
}

export interface IHtmlExport {
    html: string;
    /** Headings in document order, with the IDs assigned in `html`. */
    headings: IExportHeading[];
}

export interface IHtmlExportOptions {
    preserveTabGroups?: boolean;
    title?: string;
    extraCSS?: string;
    inlineStyles?: boolean;
    dir?: string;
}

const diagramSelector = 'code.language-vega-lite, code.language-plantuml, code.language-flowchart, code.language-sequence';

export function assignExportHeadingIds(container: HTMLElement): IExportHeading[] {
    const headings = container.querySelectorAll('h1, h2, h3, h4, h5, h6');
    const seen = new Set<string>();
    for (const heading of headings) {
        if (heading.id)
            seen.add(heading.id);
    }
    for (const heading of headings) {
        if (!heading.id)
            heading.id = uniqueHeadingSlug(heading.textContent ?? '', seen);
    }
    return [...headings].map(heading => ({
        lvl: Number(heading.tagName.slice(1)),
        content: heading.textContent ?? '',
        contentHtml: heading.innerHTML,
        slug: heading.id,
    }));
}

export class MarkdownToHtml {
    private _exportContainer: HTMLDivElement | null = null;

    constructor(
        public markdown: string,
        private _muya?: { options: Partial<IMuyaOptions> },
        private _useEditorTheme = false,
    ) {}

    private async _renderMermaid() {
        const codes = this._exportContainer!.querySelectorAll(
            'code.language-mermaid',
        );
        for (const code of codes) {
            const preEle = code.parentNode;
            if (!isHTMLElement(preEle))
                continue;
            const mermaidContainer = document.createElement('div');
            mermaidContainer.innerHTML = sanitize(
                unescapeHTML(code.innerHTML),
                EXPORT_DOMPURIFY_CONFIG,
                true,
            ) as string;
            mermaidContainer.classList.add('mermaid');
            preEle.replaceWith(mermaidContainer);
        }
        const nodes = [...this._exportContainer!.querySelectorAll<HTMLElement>('div.mermaid')];
        if (nodes.length === 0)
            return;

        // A missing renderer aborts export; individual diagram failures get placeholders.
        await loadRenderer('mermaid');
        // Isolate renders so one invalid Mermaid diagram cannot abort the entire export (#4812).
        for (const node of nodes) {
            try {
                const theme = this._useEditorTheme ? this._muya?.options.mermaidTheme : undefined;
                await renderMermaid({ target: node, theme: theme ?? 'default' });
            }
            catch {
                node.innerHTML = '< Invalid Diagram >';
            }
        }
    }

    private async _renderDiagram() {
        const codes = this._exportContainer!.querySelectorAll(diagramSelector);

        for (const code of codes) {
            const rawCode = unescapeHTML(code.innerHTML);
            const functionType = (() => {
                if (/plantuml/.test(code.className))
                    return 'plantuml';
                else if (/flowchart/.test(code.className))
                    return 'flowchart';
                else if (/sequence/.test(code.className))
                    return 'sequence';
                else
                    return 'vega-lite';
            })();
            const render = await loadRenderer(functionType);
            const preParent = code.parentNode;
            if (!isHTMLElement(preParent))
                continue;
            const diagramContainer = document.createElement('div');
            diagramContainer.classList.add(functionType);
            preParent.replaceWith(diagramContainer);
            const options = {};
            if (functionType === 'vega-lite') {
                Object.assign(options, {
                    actions: false,
                    tooltip: false,
                    renderer: 'svg',
                    theme: this._useEditorTheme ? this._muya?.options.vegaTheme ?? 'latimes' : 'latimes',
                    // Parse the spec to an AST and evaluate expressions with the
                    // interpreter instead of compiling them via `new Function`,
                    // which the sandboxed renderer's CSP blocks (`unsafe-eval`
                    // is not granted) — without this the embed throws and the
                    // chart renders as `< Invalid Diagram >`.
                    ast: true,
                });
            }
            else if (functionType === 'sequence') {
                Object.assign(options, {
                    theme: this._muya?.options.sequenceTheme ?? 'hand',
                });
            }

            try {
                if (functionType === 'plantuml') {
                    const diagram = render.parse(rawCode, this._muya?.options.plantumlServer);
                    diagramContainer.innerHTML = '';
                    diagram.insertImgElement(diagramContainer);
                }
                else if (functionType === 'flowchart' || functionType === 'sequence') {
                    const diagram = render.parse(rawCode);
                    diagramContainer.innerHTML = '';
                    await diagram.drawSVG(diagramContainer, options);
                }
                else if (functionType === 'vega-lite') {
                    await render(diagramContainer, JSON.parse(rawCode), options);
                }
            }
            catch {
                diagramContainer.innerHTML = '< Invalid Diagram >';
            }
        }
    }

    private async _renderEmbeddedDrawings() {
        const drawing = this._muya?.options.embeddedDrawing;
        if (!drawing)
            return;
        const codes = this._exportContainer!.querySelectorAll('pre > code.language-excalidraw');
        await Promise.all(Array.from(codes, async (code) => {
            try {
                const src = await drawing.preview(code.textContent ?? '');
                const image = code.ownerDocument.createElement('img');
                image.alt = drawing.label();
                image.src = src;
                const widthStyle = code.parentElement?.style.width;
                if (widthStyle === '100%') {
                    image.style.width = '100%';
                    image.style.height = 'auto';
                }
                else if (widthStyle) {
                    image.style.width = widthStyle;
                    image.style.maxWidth = '100%';
                    image.style.height = 'auto';
                }
                const figure = code.ownerDocument.createElement('figure');
                figure.append(image);
                code.parentElement?.replaceWith(figure);
            }
            catch {
                // An invalid scene remains available as source in the export.
            }
        }));
    }

    async renderHtml(): Promise<string> {
        return (await this.renderHtmlWithHeadings()).html;
    }

    private async _renderMarkdown(frontMatter: boolean, deferFootnotes: boolean, preserveTabGroups: boolean): Promise<string> {
        const options: Partial<IMuyaOptions> = this._muya?.options ?? {};
        const footnote = options.footnote ?? false;
        let html = await getHighlightHtmlAsync(this.markdown, {
            preserveTabGroups,
            frontMatter,
            cjkEmphasis: options.cjkEmphasis ?? true,
            superSubScript: options.superSubScript ?? true,
            footnote,
            texMathGfm: options.texMathGfm ?? false,
            texMathSingleBackslash: options.texMathSingleBackslash ?? false,
            texMathDoubleBackslash: options.texMathDoubleBackslash ?? false,
            texMathDollars: options.texMathDollars ?? true,
            highlightSyntax: options.highlightSyntax ?? false,
            inlineDiff: options.inlineDiff ?? false,
            multilineBlockquote: options.multilineBlockquote ?? false,
            githubAlerts: options.githubAlerts ?? false,
            fancyLists: options.fancyLists ?? false,
        });

        // Transform footnotes before DOMPurify strips their data-identifier markers.
        if (footnote && !deferFootnotes)
            html = transformFootnotes(html);

        return sanitizeExportHtml(html, footnote && deferFootnotes);
    }

    async renderHtmlWithHeadings(assignHeadings = true, frontMatter = true, deferFootnotes = false): Promise<IHtmlExport> {
        return this._renderArticle({ assignHeadings, frontMatter, deferFootnotes });
    }

    private async _renderArticle({
        assignHeadings = true,
        frontMatter = true,
        deferFootnotes = false,
        preserveTabGroups = false,
    }): Promise<IHtmlExport> {
        // A detached element in the live document still fetches image URLs, including temporary attachment references.
        const inertDocument = document.createElement('template').content.ownerDocument;
        const exportContainer = inertDocument.createElement('div');
        exportContainer.classList.add('mu-render-container');
        exportContainer.innerHTML = await this._renderMarkdown(frontMatter, deferFootnotes, preserveTabGroups);
        prepareExportPictures(exportContainer);
        const needsLayout = exportContainer.querySelector(`${diagramSelector}, code.language-mermaid, div.mermaid, code.language-excalidraw`);

        let result: string;
        let headings: IExportHeading[];
        try {
            if (needsLayout) {
                this._exportContainer = exportContainer;
                document.body.appendChild(exportContainer);
                await this._renderMermaid();
                await this._renderDiagram();
                await this._renderEmbeddedDrawings();
            }

            // Exported TOC links require matching heading IDs; spec conformance rendering omits this pass.
            headings = assignHeadings ? assignExportHeadingIds(exportContainer) : [];

            result = exportContainer.innerHTML;
        }
        finally {
            exportContainer.remove();
            this._exportContainer = null;
        }

        // Include Raphael arrow markers in exported diagrams.
        const paths = document.querySelectorAll('path[id^=raphael-marker-]');
        const def = '<defs style="-webkit-tap-highlight-color: rgba(0, 0, 0, 0);">';
        result = result.replace(def, () => {
            let str = '';
            for (const path of paths)
                str += path.outerHTML;

            return `${def}${str}`;
        });

        return { html: `<article class="markdown-body">${result}</article>`, headings };
    }

    /**
     * Get HTML with style.
     *
     * @param options Document options.
     * @param options.title Document `<title>`.
     * @param options.extraCSS Extra CSS appended after the base stylesheets.
     * @param options.inlineStyles Inline the core stylesheets so the output is
     * self-contained and renders offline (default `true`); pass `false` to fall
     * back to CDN `<link>` tags.
     * @param options.dir Text direction set on the root `<html>` (`rtl` / `auto`);
     * `ltr` is the HTML default and stays implicit.
     */
    async generate(options: IHtmlExportOptions = {}): Promise<string> {
        return (await this.generateWithHeadings(options)).html;
    }

    /** Return the document and heading metadata from the same render pass. */
    async generateWithHeadings(options: IHtmlExportOptions = {}): Promise<IHtmlExport> {
        const { html, headings } = await this._renderArticle({ preserveTabGroups: options.preserveTabGroups });
        const { embedExportFonts } = await import('../utils/embedExportFonts');

        const { title = '', extraCSS = '', inlineStyles = true, dir } = options;

        const exportStyleFinal = this._muya?.options.softNewlineAsSpace
            ? exportStyle + SOFT_NEWLINE_AS_SPACE_OVERRIDE
            : exportStyle;

        // Export outside the editor root, where its custom properties no longer inherit.
        const codeFontFamily = this._muya?.options.codeFontFamily || '';
        const codeFontCSS = codeFontFamily
            ? `.markdown-body{--mu-code-font-family:${codeFontFamily};}`
            : '';

        // Preserve RTL direction in exports; leave default LTR implicit (#4553).
        const dirAttr = dir === 'rtl' || dir === 'auto' ? ` dir="${dir}"` : '';

        let baseStyles: string;
        if (this._useEditorTheme) {
            baseStyles = `  <style>${embedExportFonts(katexCss)}</style>\n  <style>${editorPrismCss}</style>`;
        }
        else if (inlineStyles) {
            baseStyles = [githubMarkdownCss, embedExportFonts(katexCss), prismCss]
                .map(css => `  <style>${css}</style>`)
                .join('\n');
        }
        else {
            baseStyles = CDN_STYLESHEET_LINKS;
        }

        const documentHtml = `<!DOCTYPE html>
<html lang="en"${dirAttr}>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${sanitize(title, EXPORT_DOMPURIFY_CONFIG, true)}</title>
${baseStyles}
  <style>${embedExportFonts(exportStyleFinal)}${codeFontCSS}</style>
  <style>${extraCSS.replace(/<(?=\/style)/gi, '\\3c ')}</style>
</head>
<body>
  ${html}
</body>
</html>`;
        return { html: documentHtml, headings };
    }
}
