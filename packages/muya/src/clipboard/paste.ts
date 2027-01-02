import type Content from '../block/base/content';
import type Parent from '../block/base/parent';
import type TreeNode from '../block/base/treeNode';
import type Paragraph from '../block/commonMark/paragraph';
import type { Muya } from '../muya';
import type { IParagraphMeta, IParagraphState, TDrawingWidth, TLeafState, TState } from '../state/types';
import type { Nullable } from '../types';
import type { IPastedImageRange } from './embedPastedImages';
import type { IClipboardImage } from './image';
import type Clipboard from './index';
import type { IPastedSpreadsheet } from './spreadsheet';
import CodeBlockContent from '../block/content/codeBlockContent';
import LangInputContent from '../block/content/langInputContent';
import Table from '../block/gfm/table';
import { ScrollPage } from '../block/scrollPage';
import { BLOCK_TYPE6 } from '../config';
import { parseInline } from '../inline/parser/lexer';
import { atxHeadingBody, splitAtxHeading } from '../state/headings';
import HtmlToMarkdown from '../state/htmlToMarkdown';
import { MarkdownToState } from '../state/markdownToState';
import { isAnyListState, isParagraphState, markdownListMarker } from '../state/types';
import { countParagraphDrawings, mergeDrawingWidths, normalizeDrawingWidths, splitDrawingWidths } from '../utils/drawingLayout';
import { standaloneRemoteMarkdownImage } from '../utils/image';
import { getClipboardImageFile, getCopyTextType, isHttpUrl, isStandaloneTableHtml, normalizePastedHTML, standaloneImageSource } from '../utils/paste';
import { embedAfterPaste, embedPastedRange } from './embedPastedImages';
import { pasteClipboardImage, readClipboardImage } from './image';
import { hasMarkdownSource, imageDocumentFlavor } from './markdownSource';
import { mergePasteIntoHeading } from './mergePasteIntoHeading';
import { insertImageSrc, pasteEmbeddedImage, replaceImageAt, resolveImageSrc } from './pasteImage';
import { getUrlPaste, pasteUrl } from './pasteUrl';
import { readSpreadsheet } from './spreadsheet';
import { escapeCellText } from './spreadsheetCells';
import { PasteType } from './types';

interface IPasteContext {
    anchorBlock: Content;
    wrapperBlock: Nullable<Parent>;
    originWrapperBlock: Nullable<Parent>;
    start: { offset: number };
    end: { offset: number };
    content: string;
    insertedTable?: Table;
}

function isSingleCellSelected(clipboard: Clipboard): boolean {
    const state = clipboard.selection.table.getStateForCopy();
    if (state == null)
        return false;

    return state.children.length === 1 && state.children[0].children.length === 1;
}

function lastLeafState(state: TState): Nullable<TLeafState> {
    if ('text' in state)
        return state;
    const last = state.children.at(-1);
    return last ? lastLeafState(last) : null;
}

// Return the caret offset before the anchor's trailing text is appended.
function sewTail(states: TState[], tail: string): number {
    if (tail && states[states.length - 1]?.name === 'table') {
        states.push({ name: 'paragraph', text: tail });
        return 0;
    }
    const leaf = lastLeafState(states[states.length - 1]);
    if (leaf == null)
        return 0;

    if (tail && (
        leaf.name === 'code-block'
        || leaf.name === 'html-block'
        || leaf.name === 'math-block'
        || leaf.name === 'diagram'
        || leaf.name === 'frontmatter'
        || leaf.name === 'thematic-break'
    )) {
        states.push({ name: 'paragraph', text: tail });
        return 0;
    }

    const offset = leaf.text.length;
    if (tail.length > 0)
        leaf.text += tail;

    return offset;
}

function insertStatesAfter(
    muya: Muya,
    wrapperBlock: Nullable<Parent>,
    states: TState[],
): Nullable<Parent> {
    let wb = wrapperBlock;
    for (const state of states) {
        const newBlock = ScrollPage.loadBlock(state.name).create(muya, state);
        wb?.parent?.insertAfter(newBlock, wb);
        wb = newBlock;
    }

    return wb;
}

function removeEmptyOriginWrapper(originWrapperBlock: Nullable<Parent>): void {
    const blockName = originWrapperBlock?.blockName;
    if (
        blockName !== 'paragraph'
        && blockName !== 'atx-heading'
        && blockName !== 'setext-heading'
    ) {
        return;
    }

    const originState = originWrapperBlock!.getState() as { text?: string };
    if (originState.text === '')
        originWrapperBlock!.remove();
}

function isSinglePlainUrl(text: string): boolean {
    return isHttpUrl(text);
}

function canPlainUrlFallbackAutoLink(
    text: string,
    content: string,
    start: { offset: number },
    end: { offset: number },
): boolean {
    const candidate
        = content.substring(0, start.offset)
            + text
            + content.substring(end.offset);

    return parseInline(candidate, { profile: 'inline' }).some(token =>
        token.type === 'auto_link_extension'
        && token.linkType === 'url'
        && token.range.start === start.offset
        && token.range.end === start.offset + text.length,
    );
}

function shouldPreserveBareUrlLinkForPaste(
    text: string,
    content: string,
    start: { offset: number },
    end: { offset: number },
): boolean {
    return isSinglePlainUrl(text) && !canPlainUrlFallbackAutoLink(text, content, start, end);
}

function seatCursorAtSeam(last: Nullable<Parent>, offset: number): void {
    if (last instanceof Table) {
        const anchor = last.visibleCellAt(last.rowCount - 1, last.columnCount - 1)?.firstContentInDescendant();
        if (anchor)
            anchor.setCursor(anchor.text.length, anchor.text.length, true);
        return;
    }
    last?.lastContentInDescendant()?.setCursor(offset, offset, true);
}

const BLOCK_HTML_TAGS = new Set([
    ...BLOCK_TYPE6,
    'pre',
    'script',
    'style',
    'textarea',
]);

// CommonMark Type 7 parses a standalone inline tag (e.g. a multi-line `<span>`
// snippet or lone opening/closing tag) as an html-block. Keep it inline when
// surrounding paragraph text will keep it off column 0 on reload.
function isInlineHtmlMergeCandidate(
    state: TState,
    ctx: IPasteContext,
    head: string,
    tail: string,
): boolean {
    if (state.name !== 'html-block')
        return false;

    const tagMatch = /^<\/?([a-z][a-z0-9-]*)(?=[\s/>]|$)/i.exec(state.text.trimStart());
    if (!tagMatch || BLOCK_HTML_TAGS.has(tagMatch[1].toLowerCase()))
        return false;

    const hasNewline = state.text.includes('\n');
    const allowedAnchor = ctx.anchorBlock.blockName === 'paragraph.content'
        || (!hasNewline && (ctx.wrapperBlock?.blockName === 'atx-heading' || ctx.wrapperBlock?.blockName === 'setext-heading'));
    if (!allowedAnchor)
        return false;

    return head.length > 0 || (tail.length > 0 && !hasNewline);
}

// Paragraphs merge inline; headings merge only into non-empty anchors.
// Return null when the pasted state must start a new block.
function inlineMergeText(state: TState, ctx: IPasteContext, head: string, tail: string): Nullable<string> {
    switch (state.name) {
        case 'paragraph':
            return state.text;
        case 'atx-heading':
            return head.length > 0 ? atxHeadingBody(state.text) : null;
        case 'setext-heading':
            return head.length > 0 ? state.text : null;
        case 'html-block':
            return isInlineHtmlMergeCandidate(state, ctx, head, tail) ? state.text : null;
        default:
            return null;
    }
}

// Keep the anchor's trailing text after the entire paste, not after its first line.
function finishPaste(muya: Muya, ctx: IPasteContext, remaining: TState[], tail: string, removeEmptyOrigin = false): void {
    const { anchorBlock } = ctx;

    if (remaining.length === 0) {
        const offset = anchorBlock.text.length;
        if (tail.length > 0) {
            anchorBlock.text += tail;
            anchorBlock.update();
        }
        anchorBlock.setCursor(offset, offset, true);

        return;
    }

    if (ctx.wrapperBlock?.blockName === 'atx-heading') {
        const split = splitAtxHeading(ctx.content, ctx.start.offset, ctx.end.offset);
        anchorBlock.text += split.suffix;
        anchorBlock.update();
        tail = split.tail;
    }
    const sewOffset = sewTail(remaining, tail);
    const last = insertStatesAfter(muya, ctx.wrapperBlock, remaining);
    const first = ctx.wrapperBlock?.next;
    if (first instanceof Table)
        ctx.insertedTable = first;
    if (removeEmptyOrigin)
        removeEmptyOriginWrapper(ctx.originWrapperBlock);
    seatCursorAtSeam(last, sewOffset);
}

function attachTailDrawingMeta(states: TState[], tailWidths: Record<string, TDrawingWidth>): void {
    let last: TState | undefined = states.at(-1);
    while (last && 'children' in last && last.children.length > 0)
        last = last.children.at(-1);
    if (!last || !isParagraphState(last))
        return;
    const baseCount = countParagraphDrawings(last.text);
    const merged: Record<string, TDrawingWidth> = { ...last.meta?.drawingWidths };
    for (const [key, value] of Object.entries(tailWidths)) {
        const index = Number(key);
        if (Number.isSafeInteger(index) && index >= 1)
            merged[String(baseCount + index)] = value;
    }
    const normalized = normalizeDrawingWidths(merged);
    if (normalized)
        (last as IParagraphState).meta = { drawingWidths: normalized };
}

function pasteInlineMerge(
    muya: Muya,
    ctx: IPasteContext,
    states: TState[],
    mergeText: string,
    head: string,
    tail: string,
): void {
    const { anchorBlock } = ctx;
    const rest = states.slice(1);
    const anchorParagraph = anchorBlock.blockName === 'paragraph.content'
        && anchorBlock.parent?.blockName === 'paragraph'
        ? anchorBlock.parent as Paragraph
        : null;
    const incomingMeta = states[0] && isParagraphState(states[0]) ? states[0].meta : undefined;

    if (rest.length === 0) {
        if (anchorParagraph && (anchorParagraph.meta?.drawingWidths || incomingMeta?.drawingWidths)) {
            const oldText = anchorBlock.text;
            anchorParagraph.withExplicitDrawingMeta(() => {
                anchorParagraph.mergeDrawingMeta({
                    oldText,
                    head,
                    inserted: mergeText,
                    tail,
                    incomingMeta,
                });
                anchorBlock.text = head + mergeText + tail;
            });
        }
        else {
            anchorBlock.text = head + mergeText + tail;
        }
        anchorBlock.update();
        const offset = head.length + mergeText.length;
        anchorBlock.setCursor(offset, offset, true);

        return;
    }

    let detachedTailMeta: IParagraphMeta | undefined;
    if (anchorParagraph && (anchorParagraph.meta?.drawingWidths || incomingMeta?.drawingWidths)) {
        const oldText = anchorBlock.text;
        anchorParagraph.withExplicitDrawingMeta(() => {
            detachedTailMeta = anchorParagraph.mergeDrawingMeta({
                oldText,
                head,
                inserted: mergeText,
                tail: '',
                incomingMeta,
                detachedTail: tail,
            });
            anchorBlock.text = head + mergeText;
        });
    }
    else {
        anchorBlock.text = head + mergeText;
    }
    anchorBlock.update();
    if (detachedTailMeta?.drawingWidths)
        attachTailDrawingMeta(rest, detachedTailMeta.drawingWidths);
    finishPaste(muya, ctx, rest, tail);
}

function pasteNewline(
    muya: Muya,
    ctx: IPasteContext,
    states: TState[],
    head: string,
    tail: string,
): void {
    const { anchorBlock } = ctx;
    if (anchorBlock.text !== head) {
        anchorBlock.text = head;
        anchorBlock.update();
    }

    finishPaste(muya, ctx, states, tail, head.length === 0);
}

function itemParaContent(list: Parent, itemIndex: number, paraIndex: number): Nullable<Content> {
    const item = list.find(itemIndex) as Parent | undefined;
    const para = item?.find(paraIndex) as Parent | undefined;

    return para?.firstContentInDescendant() ?? null;
}

interface IListMergeSeam {
    foldedOnly: boolean;
    itemIndex: number;
    paraIndex: number;
    head: string;
    sewOffset: number;
    canFold: boolean;
    pastedCount: number;
    trailingStates: TState[];
}

// Seat the caret after a list-merge rebuilds the list block: inside the folded
// paragraph, on trailing non-list content, or on the last pasted item (which is
// spliced in after the anchor, so it is no longer the list's last descendant).
function seatListMergeCursor(muya: Muya, newList: Parent, seam: IListMergeSeam): void {
    const { foldedOnly, itemIndex, paraIndex, head, sewOffset, canFold, pastedCount, trailingStates } = seam;
    if (foldedOnly) {
        const cursor = itemParaContent(newList, itemIndex, paraIndex);
        const offset = head.length + sewOffset;
        cursor?.setCursor(offset, offset, true);

        return;
    }
    if (trailingStates.length > 0) {
        const last = insertStatesAfter(muya, newList, trailingStates);
        seatCursorAtSeam(last, sewOffset);

        return;
    }
    const lastPastedIndex = itemIndex + pastedCount - (canFold ? 1 : 0);
    seatCursorAtSeam(newList.find(lastPastedIndex) as Nullable<Parent>, sewOffset);
}

function getListPasteTarget(
    ctx: IPasteContext,
    firstState: TState,
) {
    if (!isAnyListState(firstState))
        return null;

    const listItemName = firstState.name === 'task-list' ? 'task-list-item' : 'list-item';
    const listItem = ctx.anchorBlock.closestBlock(listItemName);
    const listBlock = listItem?.parent;
    if (listItem == null || listBlock == null || listBlock.blockName !== firstState.name)
        return null;

    const listState = listBlock.getState();
    if (!isAnyListState(listState) || markdownListMarker(listState) !== markdownListMarker(firstState))
        return null;

    const itemIndex = listBlock.offset(listItem);
    // Loose list items may contain several paragraphs; merge at the caret paragraph.
    const paraIndex = ctx.wrapperBlock ? (listItem as Parent).offset(ctx.wrapperBlock) : 0;
    const currentItem = listState.children[itemIndex];
    const anchorPara = currentItem?.children[paraIndex];
    if (anchorPara == null || !isParagraphState(anchorPara))
        return null;

    return { firstState, listBlock, listState, itemIndex, paraIndex, currentItem, anchorPara };
}

function mergeListPaste(
    clipboard: Clipboard,
    states: TState[],
    head: string,
    tail: string,
    target: NonNullable<ReturnType<typeof getListPasteTarget>>,
): void {
    const { firstState, listBlock, listState, itemIndex, paraIndex, currentItem, anchorPara } = target;
    const pastedItems = firstState.children;
    const pastedFirst = pastedItems[0].children[0];

    // Task lists append every pasted item; bullet and ordered lists merge the first paragraph inline.
    const canFold = firstState.name !== 'task-list' && isParagraphState(pastedFirst);
    const foldedOnly = canFold
        && pastedItems.length === 1
        && pastedItems[0].children.length === 1
        && states.length === 1;

    // Compute drawing metadata before `sewTail` mutates the target paragraph text in place.
    const anchorOldText = anchorPara.text;
    const anchorOldWidths = anchorPara.meta?.drawingWidths;
    if (canFold) {
        const pastedFirstWidths = pastedFirst.meta?.drawingWidths;
        if (anchorOldWidths || pastedFirstWidths) {
            if (foldedOnly) {
                const { merged } = mergeDrawingWidths({
                    existingWidths: anchorOldWidths,
                    oldText: anchorOldText,
                    head,
                    inserted: pastedFirst.text,
                    tail,
                    incomingWidths: pastedFirstWidths,
                });
                if (merged)
                    anchorPara.meta = { drawingWidths: merged };
                else
                    delete anchorPara.meta;
            }
            else {
                const { merged, detachedTail } = mergeDrawingWidths({
                    existingWidths: anchorOldWidths,
                    oldText: anchorOldText,
                    head,
                    inserted: pastedFirst.text,
                    tail: '',
                    incomingWidths: pastedFirstWidths,
                    detachedTail: tail,
                });
                if (merged)
                    anchorPara.meta = { drawingWidths: merged };
                else
                    delete anchorPara.meta;
                if (detachedTail)
                    attachTailDrawingMeta(states, detachedTail);
            }
        }
    }
    else if (anchorOldWidths) {
        const { head: headWidths, tail: tailWidths } = splitDrawingWidths(anchorOldWidths, anchorOldText, head, tail);
        if (headWidths)
            anchorPara.meta = { drawingWidths: headWidths };
        else
            delete anchorPara.meta;
        if (tailWidths)
            attachTailDrawingMeta(states, tailWidths);
    }

    const sewOffset = sewTail(states, tail);

    const mergedChildren = [...listState.children];
    if (canFold) {
        anchorPara.text = head + pastedFirst.text;
        currentItem.children = [...currentItem.children, ...pastedItems[0].children.slice(1)];
        mergedChildren.splice(itemIndex + 1, 0, ...pastedItems.slice(1));
    }
    else {
        anchorPara.text = head;
        mergedChildren.splice(itemIndex + 1, 0, ...pastedItems);
    }

    const loose = listState.meta.loose || firstState.meta.loose;
    const mergedListState = {
        ...listState,
        meta: { ...listState.meta, loose },
        children: mergedChildren,
    };

    const newList = ScrollPage.loadBlock(mergedListState.name).create(
        clipboard.muya,
        mergedListState,
    );
    listBlock.replaceWith(newList);

    seatListMergeCursor(clipboard.muya, newList as Parent, {
        foldedOnly,
        itemIndex,
        paraIndex,
        head,
        sewOffset,
        canFold,
        pastedCount: pastedItems.length,
        trailingStates: states.slice(1),
    });
}

function applyParsedPaste(
    clipboard: Clipboard,
    ctx: IPasteContext,
    markdown: string,
): void {
    const { muya } = clipboard;
    // Literal plain-text insertion handles whitespace that block parsing would discard.
    if (markdown.trim().length === 0)
        return;

    const states = new MarkdownToState({
        ...muya.options,
        githubAlerts: muya.options.githubAlerts && ctx.wrapperBlock?.parent?.isScrollPage === true,
    }).generate(markdown);

    applyPasteStates(clipboard, ctx, states);
}

function applyPasteStates(clipboard: Clipboard, ctx: IPasteContext, states: TState[]): void {
    const { muya } = clipboard;
    const { anchorBlock, start, end, content } = ctx;
    if (states.length === 0)
        return;

    const head = content.substring(0, start.offset);
    const tail = content.substring(end.offset);

    const remaining = mergePasteIntoHeading(
        anchorBlock,
        ctx.wrapperBlock,
        states,
        { startOffset: start.offset, endOffset: end.offset },
    );
    if (remaining !== states) {
        finishPaste(muya, ctx, remaining, tail);

        return;
    }

    const listTarget = getListPasteTarget(ctx, states[0]);
    if (listTarget) {
        mergeListPaste(clipboard, states, head, tail, listTarget);
        return;
    }

    let mergeText = inlineMergeText(states[0], ctx, head, tail);

    // Pasting into a link destination `[text](|)`: a pasted whole markdown link
    // (e.g. a URL the clipboard delivered as a smart-link `[Title](url)`) must
    // contribute only its URL, otherwise it nests as `[text]([Title](url))`.
    if (mergeText != null && head.endsWith('](') && tail.startsWith(')')) {
        const linkMatch = mergeText.match(/^\[.*?\]\((.*)\)$/);
        if (linkMatch)
            mergeText = linkMatch[1];
    }

    if (mergeText != null)
        pasteInlineMerge(muya, ctx, states, mergeText, head, tail);
    else
        pasteNewline(muya, ctx, states, head, tail);
}

function applyLiteralPaste(
    clipboard: Clipboard,
    ctx: IPasteContext,
    initialMarkdown: string,
): void {
    const { anchorBlock, start, end, content } = ctx;
    let markdown = initialMarkdown;

    if (
        anchorBlock.blockName === 'table.cell.content'
        && clipboard.selection.table.hasSelection
    ) {
        if (!isSingleCellSelected(clipboard))
            return;

        anchorBlock.text = markdown.replace(/^(?:\r?\n)+|(?:\r?\n)+$/g, '').replace(/\r?\n/g, '<br/>');
        const offset = anchorBlock.text.length;
        anchorBlock.setCursor(offset, offset, true);
        clipboard.selection.table.clear();

        return;
    }

    // A language input accepts only the first line and must update the owning code block.
    if (anchorBlock.blockName === 'language-input') {
        const firstLine = initialMarkdown.split('\n')[0];
        const newLang
            = content.substring(0, start.offset)
                + firstLine
                + content.substring(end.offset);
        const offset = start.offset + firstLine.length;
        if (anchorBlock instanceof LangInputContent)
            anchorBlock.updateLanguage(newLang);
        else
            anchorBlock.text = newLang;
        anchorBlock.setCursor(offset, offset, true);

        return;
    }

    // Table cells preserve line breaks as <br/> within a single Markdown row.
    if (anchorBlock.blockName === 'table.cell.content')
        markdown = markdown.replace(/^(?:\r?\n)+|(?:\r?\n)+$/g, '').replace(/\r?\n/g, '<br/>');

    anchorBlock.text
        = content.substring(0, start.offset)
            + markdown
            + content.substring(end.offset);
    const offset = start.offset + markdown.length;
    anchorBlock.setCursor(offset, offset, true);
    if (
        anchorBlock instanceof CodeBlockContent
        && anchorBlock.outContainer
        && /html-block|math-block|diagram/.test(
            anchorBlock.outContainer.blockName,
        )
    ) {
        // The first attachment is the preview; narrow its shape before invoking update.
        const head = anchorBlock.outContainer.attachments.head;
        const updater = head as TreeNode & { update?: (text: string) => void };
        if (typeof updater.update === 'function')
            updater.update(anchorBlock.text);
    }
}

// Plain-text block HTML keeps its first line literal at the caret; remaining lines form an HTML block.
function applyPlainTextBlockHtml(clipboard: Clipboard, ctx: IPasteContext, text: string): void {
    const { anchorBlock, start, end, content } = ctx;
    const head = content.substring(0, start.offset);
    const tail = content.substring(end.offset);
    const lines = text.trim().split('\n');

    anchorBlock.text = head + lines[0] + tail;
    anchorBlock.update();
    const offset = head.length + lines[0].length;
    anchorBlock.setCursor(offset, offset, true);

    if (lines.length === 1)
        return;

    const htmlState = { name: 'html-block', text: lines.slice(1).join('\n') };
    const newBlock = ScrollPage.loadBlock(htmlState.name).create(clipboard.muya, htmlState);
    ctx.wrapperBlock?.parent?.insertAfter(newBlock, ctx.wrapperBlock);
}

// Block-level HTML renders as a live HTML block instead of a fenced code block.
function applyHtmlBlockPaste(
    clipboard: Clipboard,
    ctx: IPasteContext,
    text: string,
): void {
    const { muya } = clipboard;
    const { wrapperBlock, originWrapperBlock } = ctx;
    const state = {
        name: 'html-block',
        text: text.trim(),
    };
    const newBlock = ScrollPage.loadBlock(state.name).create(muya, state);
    wrapperBlock?.parent?.insertAfter(newBlock, wrapperBlock);

    removeEmptyOriginWrapper(originWrapperBlock);

    const offset = state.text.length;
    newBlock.lastContentInDescendant().setCursor(offset, offset, true);
}

// Clipboard values must be captured before async work can detach the DataTransfer.
interface IPasteData {
    text: string;
    html: string;
    imageFile: File | null;
    pasteType: PasteType;
    internalImage?: IClipboardImage | null;
    imageDocument?: boolean;
    spreadsheet?: IPastedSpreadsheet;
}

function pasteContext(anchorBlock: Content): IPasteContext {
    const { start, end } = anchorBlock.getCursor()!;
    const wrapperBlock = anchorBlock.getAnchor();
    return { anchorBlock, wrapperBlock, originWrapperBlock: wrapperBlock, start, end, content: anchorBlock.text };
}

function isLiteralTarget(block: Content) {
    return block.blockName === 'language-input'
        || block.blockName === 'table.cell.content'
        || block.blockName === 'codeblock.content';
}

async function pasteSpreadsheet(clipboard: Clipboard, sheet: IPastedSpreadsheet) {
    const { muya, selection } = clipboard;
    const range = muya.transact((): IPastedImageRange | undefined => {
        if (selection.getTextSelection()?.isSelectionInSameBlock === false)
            clipboard.cutHandler();
        const block = selection.getTextSelection()?.anchor.block;
        if (!block?.getCursor())
            return;
        const ctx = pasteContext(block);
        const { table, text } = sheet;
        if (isLiteralTarget(block)) {
            applyLiteralPaste(clipboard, ctx, text);
            return;
        }
        if (!table) {
            const lines = text.replace(/\n+$/, '').split('\n');
            applyPasteStates(clipboard, ctx, [{ name: 'paragraph', text: lines.map(escapeCellText).join('\n') }]);
            return;
        }
        if (table.children.length === 1 && table.children[0].children.length === 1) {
            const value = table.children[0].children[0].text;
            applyPasteStates(clipboard, ctx, [{ name: 'paragraph', text: value }]);
            return { target: block, original: ctx.content, from: ctx.start.offset, end: block, endOffset: ctx.start.offset + value.length };
        }
        pasteNewline(muya, ctx, [table], ctx.content.slice(0, ctx.start.offset), ctx.content.slice(ctx.end.offset));
        // A rowspan can place the visible caret several rows before the final cell.
        const target = ctx.insertedTable?.firstContentInDescendant();
        const end = ctx.insertedTable?.lastContentInDescendant();
        if (target && end)
            return { target, from: 0, end, endOffset: end.text.length };
    });
    if (range && sheet.hasImages && muya.options.embedPastedImages)
        await embedPastedRange(range, muya.options.embedPastedImages);
}

function applyNormalizedPaste(
    clipboard: Clipboard,
    anchorBlock: Content,
    text: string,
    html: string,
    data: IPasteData,
): void {
    const { pasteType } = data;
    const { bulletListMarker } = clipboard.muya.options;
    const copyType = html && data.imageDocument ? 'html' : getCopyTextType(html, text, pasteType);

    const ctx = pasteContext(anchorBlock);
    const isLiteralAnchor = isLiteralTarget(anchorBlock);
    if (isLiteralAnchor || /html|text/.test(copyType)) {
        const markdown
            = copyType === 'html' && anchorBlock.blockName !== 'codeblock.content'
                ? new HtmlToMarkdown({ bulletListMarker }).generate(html)
                : text;

        const isPlainInlineSpaces = /^ +$/.test(text);

        if (isLiteralAnchor || isPlainInlineSpaces)
            applyLiteralPaste(clipboard, ctx, isPlainInlineSpaces ? text : markdown);
        else
            applyParsedPaste(clipboard, ctx, markdown);
    }
    else if (pasteType === PasteType.PASTE_AS_PLAIN_TEXT) {
        applyPlainTextBlockHtml(clipboard, ctx, text);
    }
    else {
        applyHtmlBlockPaste(clipboard, ctx, text);
    }
}

async function applyTextPaste(
    clipboard: Clipboard,
    anchorBlock: Content,
    text: string,
    data: IPasteData,
): Promise<void> {
    let { html } = data;
    const { pasteType } = data;
    // Preserve source provenance before synthetic URL/table HTML promotion.
    const hasClipboardHtml = html !== '';
    if (text.length > 0 && hasMarkdownSource(html))
        html = '';

    // Firefox can supply a pasted URL without HTML.
    if (isHttpUrl(text) && !html) {
        const link = document.createElement('a');
        link.setAttribute('href', text);
        link.textContent = text;
        html = link.outerHTML;
    }

    // Apple Numbers may supply table HTML only in text/plain; route it through HTML conversion.
    if (!html && isStandaloneTableHtml(text))
        html = text;

    const cursorBeforeNormalize = anchorBlock.getCursor();

    html = await normalizePastedHTML(html, {
        fetchLinkHtml: clipboard.muya.options.fetchLinkHtml,
        resolveLinkTitles: pasteType === PasteType.NORMAL,
        preserveBareUrlLinks: hasClipboardHtml
            && cursorBeforeNormalize != null
            && shouldPreserveBareUrlLinkForPaste(
                text,
                anchorBlock.text,
                cursorBeforeNormalize.start,
                cursorBeforeNormalize.end,
            ),
    });
    const { muya } = clipboard;
    if (muya.isReadOnly || !muya.isBlockInDocument(anchorBlock) || !anchorBlock.getCursor())
        return;
    const paste = () => muya.transact(() => applyNormalizedPaste(clipboard, anchorBlock, text, html, data));
    if (data.imageDocument && muya.options.embedPastedImages)
        await embedAfterPaste(anchorBlock, paste, muya.options.embedPastedImages);
    else
        paste();
}

async function pasteInternalImageText(clipboard: Clipboard, data: IPasteData): Promise<void> {
    if (clipboard.selection.getTextSelection()?.isSelectionInSameBlock === false)
        clipboard.cutHandler();
    // Cutting from a language input can replace its entire code block with a paragraph.
    const textTarget = clipboard.selection.getTextSelection()?.anchor.block;
    if (textTarget)
        await applyTextPaste(clipboard, textTarget, data.text, { ...data, html: '' });
}

async function pasteExternalData(clipboard: Clipboard, data: IPasteData, target: Content): Promise<void> {
    const { muya } = clipboard;
    const { imageFile, pasteType } = data;
    const selectedImage = clipboard.selection.image;
    if (selectedImage && pasteType === PasteType.NORMAL) {
        const { block, imageInfo: { token } } = selectedImage;
        const range = { ...token.range };
        const original = block.text.slice(range.start, range.end);
        const src = await resolveImageSrc(clipboard, imageFile);
        // A stale image paste must not fall through into a different text selection.
        if (muya.isReadOnly || !muya.isBlockInDocument(block)
            || block.text.slice(range.start, range.end) !== original) {
            return;
        }
        if (src !== null) {
            await replaceImageAt(clipboard, block, range, src);
            return;
        }
    }

    const selection = clipboard.selection.getTextSelection();
    if (!selection)
        return;

    const { isSelectionInSameBlock, anchor } = selection;
    const anchorBlock = anchor.block;
    if (!anchorBlock || anchorBlock !== target || muya.isReadOnly || !muya.isBlockInDocument(anchorBlock))
        return;

    if (!isSelectionInSameBlock) {
        clipboard.cutHandler();
        await applyPaste(clipboard, data);
        return;
    }

    // Normalize newlines before computing offsets or splitting lines.
    const text = data.text.replace(/\r\n?/g, '\n');
    if (!imageFile && !clipboard.selection.image) {
        const urlPaste = getUrlPaste(clipboard, anchorBlock, text, pasteType);
        if (urlPaste) {
            pasteUrl(clipboard, anchorBlock, urlPaste);
            return;
        }
    }

    if (pasteType === PasteType.NORMAL) {
        const src = await resolveImageSrc(clipboard, imageFile);
        if (src !== null) {
            await insertImageSrc(clipboard, anchorBlock, src);
            return;
        }
    }

    if (muya.isReadOnly || !muya.isBlockInDocument(target))
        return;
    await applyTextPaste(clipboard, anchorBlock, text, data);
}

function getEmbeddedPaste(target: Content, data: IPasteData) {
    const url = target.getCursor()?.isCollapsed ? data.text : '';
    const markdown = /^(?:codeblock\.content|language-input)$/.test(target.blockName) ? null : standaloneRemoteMarkdownImage(data.text);
    const source = markdown?.src ?? standaloneImageSource(data.html, url) ?? data.imageFile;
    const alt = markdown?.alt ?? data.imageFile?.name.replace(/[\\[\]]/g, '\\$&') ?? '';
    return { source, alt, title: markdown?.title };
}

function imageDocumentPaste(clipboard: Clipboard, target: Content, data: IPasteData) {
    if (!clipboard.muya.options.embedPastedImages || data.pasteType !== PasteType.NORMAL || clipboard.selection.image)
        return;
    if (target.blockName === 'language-input' || (target.blockName === 'codeblock.content' && !target.closestBlock('html-block')))
        return;
    const flavor = imageDocumentFlavor(data.text, data.html, data.imageFile);
    if (flavor)
        return { ...data, html: flavor === 'markdown' ? '' : data.html, imageDocument: true };
}

async function pasteImageDocument(clipboard: Clipboard, data: IPasteData) {
    if (clipboard.selection.getTextSelection()?.isSelectionInSameBlock === false)
        clipboard.cutHandler();
    const block = clipboard.selection.getTextSelection()?.anchor.block;
    if (block)
        await applyTextPaste(clipboard, block, data.text.replace(/\r\n?/g, '\n'), data);
}

async function applyPaste(clipboard: Clipboard, data: IPasteData): Promise<void> {
    const target = clipboard.selection.image?.block ?? clipboard.selection.getTextSelection()?.anchor.block;
    if (!target || clipboard.muya.isReadOnly || !clipboard.muya.isBlockInDocument(target))
        return;

    if (data.pasteType === PasteType.PASTE_AS_PLAIN_TEXT && clipboard.selection.image)
        clipboard.cutHandler();

    if (data.pasteType === PasteType.NORMAL && data.internalImage) {
        if (/^(?:codeblock\.content|language-input)$/.test(target.blockName))
            await pasteInternalImageText(clipboard, data);
        else
            await pasteClipboardImage(clipboard, data.internalImage);
        return;
    }

    // The bitmap accompanying a spreadsheet range is a preview of the same data.
    if (data.spreadsheet) {
        await pasteSpreadsheet(clipboard, data.spreadsheet);
        return;
    }
    const imageDocument = imageDocumentPaste(clipboard, target, data);
    if (imageDocument) {
        await pasteImageDocument(clipboard, imageDocument);
        return;
    }

    if (clipboard.muya.options.embedImage && data.pasteType === PasteType.NORMAL) {
        const { source, alt, title } = getEmbeddedPaste(target, data);
        const fallback = typeof source === 'string' ? data.imageFile ?? undefined : undefined;
        const embedded = source ? clipboard.muya.options.embedImage(source, fallback) : undefined;
        if (embedded) {
            await pasteEmbeddedImage(clipboard, target, embedded, alt, title);
            return;
        }
    }
    await pasteExternalData(clipboard, data, target);
}

export function pasteSelection(
    clipboard: Clipboard,
    event: ClipboardEvent,
    // DataTransfer is valid only during event dispatch; recursive paste calls reuse this snapshot.
    rawText?: string,
    rawHtml?: string,
): Promise<void> {
    event.preventDefault();
    event.stopPropagation();

    if (!event.clipboardData)
        return Promise.resolve();

    const { videoAttachments } = clipboard.muya.options;
    const plain = rawText ?? event.clipboardData.getData('text/plain');
    const rich = rawHtml ?? event.clipboardData.getData('text/html');
    const text = videoAttachments?.compact(plain) ?? plain;
    const html = videoAttachments?.compact(rich) ?? rich;
    const internalImage = readClipboardImage(html, text);
    const spreadsheet = clipboard.pasteType === PasteType.NORMAL && !clipboard.selection.image && !internalImage
        ? readSpreadsheet(event.clipboardData, { text, html })
        : undefined;
    const imageFile = spreadsheet ? null : getClipboardImageFile(event.clipboardData);

    return applyPaste(clipboard, { text, html, imageFile, pasteType: clipboard.pasteType, internalImage, spreadsheet });
}

// Treat the supplied text as Markdown source without synthesizing rich HTML.
export function pastePlainText(clipboard: Clipboard, text: string): Promise<void> {
    return applyPaste(clipboard, {
        text: clipboard.muya.options.videoAttachments?.compact(text) ?? text,
        html: '',
        imageFile: null,
        pasteType: PasteType.PASTE_AS_PLAIN_TEXT,
    });
}
