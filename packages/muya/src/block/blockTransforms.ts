import type { Muya } from '../muya';
import type { IAtxHeadingState, IFrontmatterMeta, TState } from '../state/types';
import type { TRichBlockName } from '../utils/richBlocks';
import type Content from './base/content';
import type Parent from './base/parent';
import emptyStates from '../config/emptyStates';
import { getCursorReference } from '../selection';
import { atxHeadingBodyRange, changeAtxHeadingLevel } from '../state/headings';
import { isParagraphState } from '../state/types';
import { deepClone } from '../utils';
import { BLANK_OPENING, EMPTY_BLANK, INPUT_FENCE } from '../utils/documentFields';
import { comparisonSamples, gallerySamples } from '../utils/landscapeSamples';
import { toListDelimiter } from '../utils/listMarker';
import logger from '../utils/logger';
import { isRichBlockName, richBlockRanges } from '../utils/richBlocks';
import { canConvertGithubAlert, convertGithubAlert } from './githubAlerts';
import { ScrollPage } from './scrollPage';

const debug = logger('quickInsert:');

// Frontmatter language and style must agree so the serializer emits the chosen delimiters.
export function frontmatterMeta(frontmatterType: string): IFrontmatterMeta {
    switch (frontmatterType) {
        case '+':
            return { lang: 'toml', style: '+' };
        case ';':
            return { lang: 'json', style: ';' };
        case '{':
            return { lang: 'json', style: '{' };
        case '-':
        default:
            return { lang: 'yaml', style: '-' };
    }
}

// Front matter is valid only at document start. No-op when it is already present.
export function insertFrontMatterAtStart(muya: Muya): boolean {
    const { scrollPage } = muya.editor;
    if (!scrollPage)
        return false;

    const firstBlock = scrollPage.firstChild as Parent | null;
    if (firstBlock?.blockName === 'frontmatter')
        return false;

    const fmState = deepClone(emptyStates.frontmatter);
    Object.assign(fmState.meta, frontmatterMeta(muya.options.frontmatterType));

    const frontmatter = ScrollPage.loadBlock('frontmatter').create(muya, fmState);
    scrollPage.insertBefore(frontmatter, firstBlock);
    frontmatter.firstContentInDescendant()?.setCursor(0, 0, true);

    return true;
}

// Open the dimension picker at the caret, falling back to the target block.
// Its callback supplies zero-based row/column indices; ignore unavailable or detached targets.
export function showTablePicker(muya: Muya, block: Parent) {
    const { eventCenter } = muya;
    const reference = getCursorReference() ?? block.domNode;
    if (!reference || !block.outMostBlock)
        return;

    // The `/` query the grid was opened on, or '' for the front-menu's empty
    // paragraph.
    const triggerText = block.firstContentInDescendant()?.text ?? '';

    const handler = (row: number, column: number) => {
        // Ignore picks if typing or undo changed or detached the original trigger (#5355).
        const text = block.firstContentInDescendant()?.text ?? '';
        if (!block.outMostBlock || (text !== triggerText && text.trim() !== ''))
            return;

        // Replace the disposable /table or empty trigger paragraph.
        muya.createTable({ rows: row + 1, columns: column + 1 }, { replace: true, block });
    };

    eventCenter.emit('muya-table-picker', { row: -1, column: -1 }, reference, handler);
}

type TLeafReplacementLabel
    = | 'paragraph'
        | 'thematic-break'
        | 'math-block'
        | 'html-block'
        | 'code-block'
        | 'block-quote';

function buildLeafBlock(label: TLeafReplacementLabel, muya: Muya, text: string) {
    const cloned = deepClone(emptyStates[label]);
    if (cloned.name === 'paragraph') {
        cloned.text = text;
    }
    else if (cloned.name === 'block-quote') {
        const inner = cloned.children[0];
        if (isParagraphState(inner))
            inner.text = text;
    }

    return ScrollPage.loadBlock(label).create(muya, cloned);
}

function buildHeadingBlock(label: string, muya: Muya, text: string, source?: IAtxHeadingState) {
    const headingState = deepClone(emptyStates['atx-heading']);

    const [blockName, level] = label.split(' ');
    headingState.meta.level = +level;
    // An ATX heading is a single line; a newline left in its text is dropped
    // with everything after it when the document is saved (#5366).
    headingState.text = source
        ? changeAtxHeadingLevel(source.text, +level)
        : `${'#'.repeat(+level)} ${text.replace(/\n/g, ' ')}`;

    return ScrollPage.loadBlock(blockName).create(muya, headingState);
}

function buildOrderListBlock(muya: Muya, text: string) {
    const { preferLooseListItem, orderListDelimiter } = muya.options;
    const orderState = deepClone(emptyStates['order-list']);
    orderState.meta.loose = preferLooseListItem;
    orderState.meta.delimiter = toListDelimiter(orderListDelimiter);
    const firstChild = orderState.children[0].children[0];
    if (text && isParagraphState(firstChild))
        firstChild.text = text;

    return ScrollPage.loadBlock('order-list').create(muya, orderState);
}

function buildListBlock(label: 'bullet-list' | 'task-list', muya: Muya, text: string) {
    const { preferLooseListItem, bulletListMarker } = muya.options;
    const listState = deepClone(emptyStates[label]);
    listState.meta.loose = preferLooseListItem;
    if ('marker' in listState.meta)
        listState.meta.marker = bulletListMarker;
    const firstChild = listState.children[0].children[0];
    if (text && isParagraphState(firstChild))
        firstChild.text = text;

    return ScrollPage.loadBlock(label).create(muya, listState);
}

function buildDiagramBlock(label: string, muya: Muya) {
    const diagramState = deepClone(emptyStates.diagram);

    const [name, type] = label.split(' ');
    if (
        type === 'mermaid'
        || type === 'plantuml'
        || type === 'vega-lite'
        || type === 'flowchart'
        || type === 'sequence'
    ) {
        diagramState.meta.type = type;
        diagramState.meta.lang = type === 'vega-lite' ? 'json' : 'yaml';
    }

    return ScrollPage.loadBlock(name).create(muya, diagramState);
}

// Menus and insertion paths must reject math blocks when their serialized $$ syntax is disabled (#5446).
export function canInsertLabel(label: string, muya: Muya): boolean {
    if (label.startsWith('github-alert '))
        return muya.options.githubAlerts;
    return label !== 'math-block' || muya.options.texMathDollars;
}

export function buildReplacementBlock(label: string, muya: Muya, text: string, source?: IAtxHeadingState) {
    if (!canInsertLabel(label, muya))
        return null;

    if (label.startsWith('atx-heading '))
        return buildHeadingBlock(label, muya, text, source);
    if (label.startsWith('diagram '))
        return buildDiagramBlock(label, muya);

    switch (label) {
        case 'input-box': {
            const state = deepClone(emptyStates['code-block']);
            state.meta.lang = INPUT_FENCE;
            state.text = text;
            return ScrollPage.loadBlock('code-block').create(muya, state);
        }
        case 'paragraph':
            // fall through
        case 'thematic-break':
            // fall through
        case 'math-block':
            // fall through
        case 'html-block':
            // fall through
        case 'code-block':
            // fall through
        case 'block-quote':
            return buildLeafBlock(label, muya, text);

        case 'order-list':
            return buildOrderListBlock(muya, text);

        case 'bullet-list':
            // fall through
        case 'task-list':
            return buildListBlock(label, muya, text);

        default:
            debug.log('Unknown label in quick insert');
            return null;
    }
}

export function replaceBlockByLabel({ block, muya, label, text = '' }: {
    block: Parent;
    muya: Muya;
    label: string;
    text?: string;
}) {
    if (label === 'content-tabs') {
        insertContentTabs(block, muya, text);
        return;
    }
    if (label === 'fold-block') {
        insertFoldBlock(block, muya, text);
        return;
    }
    if (isRichBlockName(label)) {
        insertRichBlock(block, muya, label);
        return;
    }
    if (label.startsWith('github-alert ') || (['block-quote', 'github-alert'].includes(block.blockName) && muya.options.githubAlerts && (label === 'paragraph' || label === 'block-quote'))) {
        convertGithubAlert(block, label, text);
        return;
    }

    // Front matter must be prepended, never substituted for a block in the document body.
    if (label === 'frontmatter') {
        // Prepending leaves the / query behind; clear it only when front matter was actually inserted.
        if (insertFrontMatterAtStart(muya)) {
            const triggerContent = block.firstContentInDescendant();
            if (triggerContent) {
                triggerContent.text = '';
                triggerContent.update();
            }
        }
        return;
    }

    if (label === 'table') {
        showTablePicker(muya, block);
        return;
    }

    const source = block.blockName === 'atx-heading' && label.startsWith('atx-heading ')
        ? block.getState()
        : undefined;
    const newBlock = buildReplacementBlock(label, muya, text, source?.name === 'atx-heading' ? source : undefined);
    if (!newBlock)
        return;

    block.replaceWith(newBlock);
    finishInsertedBlock(newBlock, muya, label);
}

export function insertInlineSpoiler(content: Content, start: number, end: number): void {
    if (start < 0 || end > content.text.length || !/^[/、]\S*$/.test(content.text.slice(start, end)))
        return;
    replaceWithSpoiler(content, start, end, content.muya.i18n.t('Hidden text'));
}

export function replaceWithSpoiler(content: Content, start: number, end: number, body: string): void {
    const { muya } = content;
    if (!muya.isEditable || content.outMostBlock?.parent !== muya.editor.scrollPage || content.blockName !== 'paragraph.content')
        return;
    muya.transact(() => content.replaceTextRange(start, end, `||${body}||`));
    content.setCursor(start + 2, start + 2 + body.length, true);
}

export function insertInlineBlank(content: Content, start: number, end: number): void {
    const { muya } = content;
    if (!muya.canMutate || !muya.isBlockInDocument(content))
        return;
    content.replaceTextRange(start, end, EMPTY_BLANK);
    const caret = start + EMPTY_BLANK.length;
    content.setCursor(caret, caret, true);
    queueMicrotask(() => muya.editor.inlineEngine.blankEditor.openAt(content, start + BLANK_OPENING.length));
}

function richBlockTemplate(label: TRichBlockName, muya: Muya): string[] {
    const { i18n } = muya;
    switch (label) {
        case 'quiz':
            return [
                `### ${i18n.t('Which ocean is the largest by area?')}`,
                `- [ ] ${i18n.t('Atlantic Ocean')}\n- [x] ${i18n.t('Pacific Ocean')}\n- [ ] ${i18n.t('Indian Ocean')}`,
                i18n.t('The Pacific Ocean stretches from Asia and Oceania to the Americas.'),
                `### ${i18n.t('Which symbols can mark a Markdown bullet list?')}`,
                '- [x] `-`\n- [x] `+`\n- [ ] `#`\n- [x] `*`',
                i18n.t('Use `-`, `+` or `*` followed by a space. `#` marks a heading.'),
            ];
        case 'kanban':
            return [
                `### ${i18n.t('To do')}`,
                `- [ ] ${i18n.t('Proofread and publish')}\n- [ ] ${i18n.t('Gather feedback')}`,
                `### ${i18n.t('In progress')}`,
                `- [ ] ${i18n.t('Write the first draft')}`,
                `### ${i18n.t('Done')}`,
                `- [x] ${i18n.t('Prepare an outline')}`,
            ];
        case 'chart':
            return [[
                `| ${i18n.t('Month')} | ${i18n.t('Income')} | ${i18n.t('Expenses')} |`,
                '| :--- | ---: | ---: |',
                '| 01 | 5200 | 3100 |',
                '| 02 | 6100 | 3800 |',
                '| 03 | 5600 | 2600 |',
                '| 04 | 7600 | 4100 |',
                '| 05 | 6800 | 3200 |',
                '| 06 | 9000 | 4600 |',
            ].join('\n')];
        case 'gallery':
            return gallerySamples(i18n);
        case 'compare':
            return comparisonSamples(i18n);
        case 'columns':
            return [
                `### ${i18n.t('Main text')}`,
                i18n.t('Write the main idea here.'),
                '<!-- column -->',
                `### ${i18n.t('Notes')}`,
                i18n.t('Add a detail or example.'),
            ];
        case 'timeline':
            return [
                `### ${i18n.t('Project kickoff')}`,
                i18n.t('Set goals and agree on the schedule.'),
                `### ${i18n.t('First release')}`,
                i18n.t('Share the first version and collect feedback.'),
            ];
        case 'steps':
            return [
                `### ${i18n.t('Install dependencies')}`,
                `${i18n.t('In the project folder, run')} \`pnpm install\``,
                `### ${i18n.t('Start the project')}`,
                `${i18n.t('In the project folder, run')} \`pnpm dev\``,
            ];
        case 'progress':
            return [[
                `- [x] ${i18n.t('Prepare an outline')}`,
                `- [ ] ${i18n.t('Write the first draft')}`,
                `- [ ] ${i18n.t('Proofread and publish')}`,
            ].join('\n')];
    }
}

function richBlockOpener(label: TRichBlockName, muya: Muya): string {
    if (label === 'gallery')
        return 'gallery columns="3"';
    if (label === 'columns')
        return 'columns ratio="1:1"';
    if (label === 'chart') {
        const title = muya.i18n.t('Monthly cash flow').replaceAll('"', '&quot;').replaceAll('--', '–').replace(/[\r\n]/g, ' ');
        return `chart type="bar" title="${title}"`;
    }
    return label;
}

function insertRichBlockStates(page: ScrollPage, block: Parent, states: TState[], placement: 'replace' | 'after'): Parent[] {
    // A top-level paragraph can still be inside a pair of hidden Markdown markers.
    const index = page.offset(block);
    const group = richBlockRanges(page.transactions.candidateState).find(range => range.start < index && index < range.end);
    const closing = group && page.find(group.end);
    if (!closing?.isParent())
        return page.insertBlocks(block, states, placement);

    return page.muya.transact(() => {
        const inserted = page.insertBlocks(closing, states, 'after');
        if (placement === 'replace')
            block.remove();
        return inserted;
    });
}

export function insertRichBlock(block: Parent, muya: Muya, label: TRichBlockName, placement: 'replace' | 'after' = 'replace'): void {
    const { scrollPage, jsonState } = muya.editor;
    if (!muya.canMutate || !scrollPage || block.parent !== scrollPage || block.blockName !== 'paragraph')
        return;
    const trigger = block.firstContentInDescendant()?.text ?? '';
    if (placement === 'replace' && trigger.trim() && !/^[/、]\S*$/.test(trigger))
        return;

    const marker = richBlockOpener(label, muya);
    const markdown = [`<!-- ${marker} -->`, ...richBlockTemplate(label, muya), `<!-- /${label} -->`].join('\n\n');
    const states = jsonState.markdownToState(markdown);
    const caretAfter = ['gallery', 'compare', 'chart', 'quiz'].includes(label);
    if (caretAfter)
        states.push({ name: 'paragraph', text: '' });
    const replacements = insertRichBlockStates(scrollPage, block, states, placement);
    if (caretAfter) {
        replacements.at(-1)?.firstContentInDescendant()?.setCursor(0, 0, true);
        return;
    }
    const first = replacements[1]?.firstContentInDescendant();
    if (!first)
        return;
    const { start, end } = first.parent?.blockName === 'atx-heading'
        ? atxHeadingBodyRange(first.text)
        : { start: 0, end: first.text.length };
    first.setCursor(start, end, true);
}

function insertContentTabs(block: Parent, muya: Muya, text: string): void {
    if (!block.parent?.isScrollPage)
        return;
    const title = muya.i18n.t('Tab');
    const replacements = insertRichBlockStates(muya.editor.scrollPage!, block, [
        { name: 'html-block', text: '<!-- tabs -->' },
        { name: 'atx-heading', meta: { level: 4 }, text: `#### | ${title} 1` },
        { name: 'paragraph', text },
        { name: 'atx-heading', meta: { level: 4 }, text: `#### | ${title} 2` },
        { name: 'paragraph', text: '' },
        { name: 'html-block', text: '<!-- /tabs -->' },
    ], 'replace');
    muya.editor.contentTabs.selectTitle(replacements[1]);
}

function insertFoldBlock(block: Parent, muya: Muya, text: string): void {
    if (!block.parent?.isScrollPage)
        return;
    const title = muya.i18n.t('Fold block');
    const replacements = insertRichBlockStates(muya.editor.scrollPage!, block, [
        { name: 'html-block', text: '<!-- fold -->' },
        { name: 'atx-heading', meta: { level: 3 }, text: `### ${title}` },
        { name: 'paragraph', text },
        { name: 'html-block', text: '<!-- /fold -->' },
    ], 'replace');
    muya.editor.foldBlocks.editTitle(replacements[1]);
}

// A thematic break needs a trailing paragraph so the user can continue typing.
function finishInsertedBlock(newBlock: Parent, muya: Muya, label: string) {
    if (label === 'thematic-break') {
        const nextParagraphBlock = ScrollPage.loadBlock('paragraph').create(
            muya,
            deepClone(emptyStates.paragraph),
        );
        newBlock.parent!.insertAfter(nextParagraphBlock, newBlock);
        nextParagraphBlock.firstContentInDescendant()?.setCursor(0, 0, true);
        return;
    }

    placeCaretInNewBlock(newBlock, label);
}

// HTML-block carets start between the opening and closing tags.
function placeCaretInNewBlock(newBlock: Parent, label: string) {
    const cursorBlock = label === 'input-box' ? newBlock.lastContentInDescendant() : newBlock.firstContentInDescendant();
    if (!cursorBlock)
        return;

    const offset = label === 'html-block' ? 6 : cursorBlock.text.length;
    cursorBlock.setCursor(offset, offset, true);
}

export function insertBlockBelowByLabel({ block, muya, label }: {
    block: Parent;
    muya: Muya;
    label: string;
}) {
    const newBlock = buildReplacementBlock(label, muya, '');
    if (!newBlock)
        return;
    block.parent!.insertAfter(newBlock, block);
    finishInsertedBlock(newBlock, muya, label);
}

// Whether `block` can be turned into `label` in place (the front-menu's
// turn-into set). The label-matching regexes are the single source of truth and
// must stay in sync with `MENU_CONFIG`'s labels and `PARAGRAPH_LABEL_MAP`.
export function canTurnInto(block: Parent, label: string): boolean {
    const { blockName } = block;
    if (label.startsWith('github-alert ') || (['block-quote', 'github-alert'].includes(blockName) && block.muya.options.githubAlerts))
        return canConvertGithubAlert(block, label);

    if (!canInsertLabel(label, block.muya))
        return false;

    switch (blockName) {
        case 'paragraph': {
            const paragraphIsEmpty = /^\s*$/.test(block.firstContentInDescendant()!.text);
            if (isRichBlockName(label))
                return paragraphIsEmpty && !!block.parent?.isScrollPage;
            if (paragraphIsEmpty)
                return label !== 'frontmatter' && label !== 'inline-blank' && label !== 'inline-spoiler';

            return /paragraph|atx-heading|block-quote|order-list|bullet-list|task-list/.test(label);
        }

        case 'atx-heading':
        case 'setext-heading':
            return /atx-heading|paragraph/.test(label);

        case 'order-list':
            // fall through
        case 'bullet-list':
            // fall through
        case 'task-list':
            return /order-list|bullet-list|task-list/.test(label);

        default:
            return false;
    }
}
