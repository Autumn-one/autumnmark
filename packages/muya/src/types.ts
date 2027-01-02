import type { IClipboardImageCopy } from './clipboard/image';
import type { ITocItem } from './state/getTOC';
import type { TState } from './state/types';

export enum ChangeSource {
    User = 'user',
    Api = 'api',
}

/** The insertion is valid for the captured Markdown snapshot, with the index measured after insertion. */
export interface IDrawingInsertion {
    markdown: string;
    embeddedIndex: number;
    replace: (markup: string) => string;
}

export type TDrawingInsertTrace = (stage: string, details?: Record<string, boolean | string>) => void;

export interface IMuyaOptions {
    /** In a read-only view, let the host handle task clicks without mutating this editor. */
    interactiveReadOnlyTaskList?: boolean;
    readOnly: boolean;
    fontSize: number;
    lineHeight: number;
    editorFontFamily?: string;
    codeFontSize?: number;
    codeFontFamily?: string;
    compactMode?: boolean;
    compactImageMaxHeight?: number;
    compactVideoMaxHeight?: number;
    compactCodeMaxLines?: number;
    wrapCodeBlocks?: boolean;
    focusMode: boolean;
    trimUnnecessaryCodeBlockEmptyLines: boolean;
    preferLooseListItem: boolean;
    autoPairBracket: boolean;
    autoPairMarkdownSyntax: boolean;
    autoPairQuote: boolean;
    bulletListMarker: string;
    orderListDelimiter: string;
    tabSize: number | 'tab';
    codeBlockLineNumbers: boolean;
    codeBlockSettings?: { popoverId: string; label: () => string };
    listIndentation: number | 'dfm' | 'tab';
    frontMatter: boolean;
    frontmatterType: string; // '-' | '+' | ';' | '{';
    mermaidTheme: string;
    vegaTheme: string;
    plantumlServer: string;
    sequenceTheme: 'hand' | 'simple';
    hideQuickInsertHint: boolean;
    hideLinkPopup: boolean;
    autoCheck: boolean;
    spellcheckEnabled: boolean;
    spellcheckHideMarks: boolean;
    cjkEmphasis: boolean;
    superSubScript: boolean;
    footnote: boolean;
    resolveExternalFootnote?: (identifier: string) => Promise<{ preview: string; reveal: () => void } | null>;
    /** Hosts mounting a slice of a document can supply headings outside that slice. */
    getViewportOutline?: (id: string) => { items: ITocItem[]; reveal: (slug: string) => void } | undefined;
    texMathDollars: boolean;
    texMathGfm: boolean;
    texMathSingleBackslash: boolean;
    texMathDoubleBackslash: boolean;
    highlightSyntax: boolean;
    inlineDiff: boolean;
    multilineBlockquote: boolean;
    githubAlerts: boolean;
    fancyLists: boolean;
    softNewlineAsSpace: boolean;
    selectAllBehavior: 'progressive' | 'document';
    copyParagraphNewlines: 'double' | 'single';
    autoMoveCheckedToEnd: boolean;
    disableHtml: boolean;
    locale: {
        name: string;
        resource: {
            [key: string]: string;
        };
    };
    json?: TState[];
    markdown?: string;
    /**
     * Resolve the OS clipboard to a local file path on paste.
     *
     * When the user pastes and the system clipboard holds a file (for
     * example an image copied from a file manager rather than image bytes),
     * the embedder resolves it to an absolute path. If this hook is provided
     * and returns a non-empty path with an image extension, muya inserts that
     * path as an inline image at the cursor instead of running the default
     * text/HTML paste. Return `''` to fall through to the normal paste flow.
     */
    clipboardFilePath?: () => Promise<string>;
    /**
     * Read the OS clipboard's plain text for "Paste as Plain Text".
     *
     * The embedder supplies this because Chromium removed programmatic
     * clipboard reads via `document.execCommand('paste')`, and a sandboxed
     * renderer cannot reach the system clipboard directly. Electron embedders
     * typically wire this to an IPC bridge over the native `clipboard` module.
     * When omitted, muya falls back to `navigator.clipboard.readText()`.
     */
    clipboardText?: () => Promise<string>;
    clipboardWriteText?: (text: string) => Promise<boolean>;
    copyCodeBlockImage?: (source: string | Promise<string | null>, info: string, options: IMuyaOptions, block: HTMLElement) => Promise<boolean>;
    /**
     * Resolve the complete code text when the host mounts a clipped code-block slice.
     * Return `undefined` for ordinary unclipped blocks to copy the mounted content;
     * return `null` (or resolve to `null`) to abort without writing truncated text.
     */
    resolveCodeBlockText?: (codeBlock: HTMLElement) => Promise<string | null> | string | null | undefined;
    /** Stable document identity, including unsaved tabs, for preserving copied image references. */
    documentId?: () => string;
    /** Called after the copy event commits its text/HTML fallback to the OS clipboard. */
    clipboardWriteImage?: (data: IClipboardImageCopy) => Promise<boolean>;
    /** Persist a different document's absolute image URL using the target's insert preferences. */
    clipboardImageAction?: (src: string) => Promise<string>;
    /**
     * Fetch HTML for pasted HTTP(S) links when the host can bypass browser
     * CSP/CORS restrictions. Muya parses the title and falls back to the URL
     * after 1.5 seconds or on failure. Without this hook, browser fetch is used.
     * Return an empty string when the response is unavailable or is not HTML.
     */
    fetchLinkHtml?: (url: string) => Promise<string>;
    /**
     * Persist an image per the embedder's insert preference (copy into the
     * document's assets folder, upload to an image host, or keep the path) and
     * resolve to the src that should be written into the document.
     *
     * Invoked on paste — both when a clipboard FILE path is resolved and when
     * an in-memory bitmap is read from `clipboardData` — by the image-edit
     * toolbar, and by the drag-and-drop image handler, so a dropped local image
     * file is persisted exactly like one inserted through the toolbar. `src` is
     * an absolute local path (or a `data:` URL for a freshly pasted bitmap).
     * Returning the original `src` keeps the path as-is; omitting the hook uses
     * the raw `src` verbatim.
     */
    imageAction?: (state: IImageActionState) => Promise<string>;
    /** Resolve preview bytes without changing the image destination in Markdown. */
    resolveImagePreview?: (src: string, documentPathname?: string) => { key: string; load: (signal?: AbortSignal) => Promise<string> } | undefined;
    /** Synchronous URL for a host-owned image attachment in DOM and clipboard output. */
    resolveImageAttachment?: (src: string) => string | undefined;
    deferOffscreenPreviews?: boolean;
    deferOffscreenBlockLayout?: boolean;
    /** Host viewport when scrolling belongs to an ancestor of the editor root. */
    scrollViewport?: HTMLElement;
    /** Lets the host distinguish layout compensation above the viewport from user scrolling. */
    onPreviewScrollAdjustment?: (previous: number, current: number) => void;
    embeddedDrawing?: {
        preview: (source: string, signal?: AbortSignal) => Promise<string>;
        open: (source: string, index: number) => void;
        label: () => string;
        quickInsert?: {
            title: () => string;
            startTrace?: () => TDrawingInsertTrace;
            open: (target: IDrawingInsertion, trace?: TDrawingInsertTrace) => void;
        };
    };
    editEmbeddedImage?: (image: import('./utils/embeddedImage').IEmbeddedImageEdit, event?: MouseEvent) => void;
    /** A single web image can also have a bitmap in the same clipboard event. */
    embedImage?: (image: File | string, fallbackBitmap?: File) => Promise<string> | undefined;
    /** Omitted sources keep their original destinations in the pasted document. */
    embedPastedImages?: (sources: string[]) => Promise<ReadonlyMap<string, string>>;
    importVideo?: (input: File | string) => Promise<string>;
    /** The host owns tab-scoped attachment references and their playback URLs. */
    videoAttachments?: {
        compact: (text: string, documentId?: string) => string;
        expand: (text: string, documentId?: string) => string;
        playback: (src: string, documentId?: string) => string | undefined;
    };
    /**
     * Check whether a local image drop can proceed before changing the document.
     * Return undefined for immediate insertion, or a promise resolving to false
     * to abort. Image persistence still uses imageAction after the check.
     */
    beforeImageDrop?: () => Promise<boolean> | undefined;
    /**
     * Resolve a dropped `File` to a local filesystem path.
     *
     * The DnD `DataTransfer` exposes a `File` object but not its on-disk
     * path; only the embedder (e.g. Electron's `webUtils.getPathForFile`)
     * can resolve it. Provide this hook to enable dropping a local image
     * file into the document. Return `''` when no path is available.
     */
    getPathForFile?: (file: File) => string;
}

/** Explicit per-document identity and path scope so offscreen rendering never reads ambient window.DIRNAME. */
export interface IDocumentContext {
    readonly id: string;
    readonly pathname?: string;
    readonly dirname?: string;
}

/**
 * Image descriptor passed to {@link IMuyaOptions.imageAction}. Mirrors the
 * `{ src, alt, title }` shape used by the image-edit toolbar.
 */
export interface IImageActionState {
    /** Image source — an absolute local path or a `data:` URL for a bitmap. */
    src: string;
    /** Image alt text. */
    alt: string;
    /** Image title. */
    title: string;
}

export type Nullable<T> = T | null | undefined | void;
