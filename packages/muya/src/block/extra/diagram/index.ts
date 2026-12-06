import type { Muya } from '../../../muya';
import type { IDiagramMeta, IDiagramState, IParagraphState, TDrawingWidth } from '../../../state/types';
import type { TBlockPath } from '../../types';
import type DiagramPreview from './diagramPreview';
import flowchartIcon from '../../../assets/icons/flowchart/2.png';
import { adjustOffset, getUniqueId } from '../../../utils';
import { inlineDrawingToMarkdown } from '../../../utils/diagram/drawingSource';
import logger from '../../../utils/logger';
import { loadLanguage } from '../../../utils/prism';
import Parent from '../../base/parent';
import { createCodeBlockSettingsButton } from '../../codeBlockSettings';
import { ScrollPage } from '../../scrollPage';
import { embeddedDrawingFor } from './embedded';

const debug = logger('diagram:');

const diagramNames = {
    'mermaid': 'Mermaid',
    'plantuml': 'PlantUML',
    'vega-lite': 'Vega-Lite',
    'flowchart': 'Flowchart.js',
    'sequence': 'Sequence',
} as const;

function createCaption(doc: Document, text: string) {
    const caption = doc.createElement('span');
    caption.className = 'mu-diagram-caption mu-copy-remove mu-output-remove';
    caption.contentEditable = 'false';
    caption.textContent = text;
    return caption;
}

class DiagramBlock extends Parent {
    public meta: IDiagramMeta;
    private _sourcePanel: { region: HTMLElement; toggle: HTMLButtonElement } | null = null;
    private _sourcePinned = false;
    static override blockName = 'diagram';

    static create(muya: Muya, state: IDiagramState) {
        const diagramBlock = new DiagramBlock(muya, state);
        const { type } = state.meta;
        const lang = type === 'mermaid' || type === 'flowchart' ? type : state.meta.lang;
        const diagramPreview = ScrollPage.loadBlock('diagram-preview').create(
            muya,
            state,
        );
        const diagramContainer = ScrollPage.loadBlock('diagram-container').create(
            muya,
            { ...state, meta: { ...state.meta, lang } },
        );

        diagramBlock.appendAttachment(diagramPreview);
        diagramBlock.append(diagramContainer);
        if (state.meta.type !== 'excalidraw')
            diagramBlock._addSourcePanel(state.meta.type, diagramContainer.domNode!, diagramPreview.domNode!);
        else if (muya.options.embeddedDrawing)
            diagramBlock._addDrawingGap();

        if (lang)
            void diagramBlock._loadSyntax(lang);

        return diagramBlock;
    }

    private async _loadSyntax(lang: string): Promise<void> {
        const page = this.previewScope;
        const target = this.domNode!;
        await Promise.resolve();
        if (page && !await page.whenVisible(target))
            return;
        try {
            const results = await loadLanguage(lang);
            if (page && !await page.whenVisible(target))
                return;
            if (Array.isArray(results) && results.some(({ status }) => status === 'loaded' || status === 'cached'))
                this.lastContentInDescendant()?.update();
        }
        catch (error) {
            debug.warn(error);
        }
    }

    override get path() {
        const { path: pPath } = this.parent!;
        const offset = this.parent!.offset(this);

        return [...pPath, offset];
    }

    constructor(muya: Muya, { meta }: IDiagramState) {
        super(muya);
        this.tagName = 'figure';
        this.meta = { ...meta };
        this.classList = ['mu-diagram-block'];
        if (meta.type !== 'excalidraw')
            this.classList.push('mu-diagram-card');
        else if (muya.options.embeddedDrawing)
            this.classList.push('mu-embedded-drawing-block');
        this.createDomNode();
    }

    override get active() {
        return super.active;
    }

    override set active(value: boolean) {
        super.active = value;
        if (this.muya.isReadOnly)
            this._sourcePinned = false;
        this._syncSourcePanel();
    }

    get preview(): DiagramPreview | null {
        const attachment = this.attachments.head;
        return attachment?.blockName === 'diagram-preview' ? attachment as DiagramPreview : null;
    }

    private _addSourcePanel(type: keyof typeof diagramNames, region: HTMLElement, preview: HTMLElement) {
        const figure = this.domNode!;
        const doc = figure.ownerDocument;
        const { i18n } = this.muya;
        const header = doc.createElement('div');
        header.className = 'mu-diagram-header mu-copy-remove mu-output-remove';
        header.contentEditable = 'false';

        const icon = doc.createElement('img');
        icon.className = 'mu-diagram-icon';
        icon.src = flowchartIcon;
        icon.alt = '';
        icon.draggable = false;

        const title = doc.createElement('span');
        title.className = 'mu-diagram-title';
        title.textContent = i18n.t('{type} diagram').replace('{type}', diagramNames[type]);

        const toggle = doc.createElement('button');
        toggle.type = 'button';
        toggle.className = 'mu-diagram-source-toggle';
        region.id = getUniqueId();
        toggle.setAttribute('aria-controls', region.id);
        toggle.addEventListener('mousedown', event => event.preventDefault());
        toggle.addEventListener('keydown', (event) => {
            if (event.key === 'Enter' || event.key === ' ')
                event.stopPropagation();
        });
        toggle.addEventListener('click', (event) => {
            event.stopPropagation();
            this._toggleSource();
        });
        header.append(icon, title, toggle);
        const settingsButton = createCodeBlockSettingsButton(doc, this.muya.options.codeBlockSettings);
        if (settingsButton)
            header.append(settingsButton);

        const previewPanel = doc.createElement('div');
        previewPanel.className = 'mu-diagram-preview-panel';
        previewPanel.contentEditable = 'false';
        previewPanel.append(createCaption(doc, i18n.t('Live preview')), preview);

        region.prepend(createCaption(doc, i18n.t('Source')));
        figure.prepend(header);
        figure.append(previewPanel);
        this._sourcePanel = { region, toggle };
        this._syncSourcePanel();
    }

    private get _sourceExpanded(): boolean {
        const { activeContentBlock } = this.muya.editor;
        return !this.muya.isReadOnly && (this._sourcePinned
            || (!!activeContentBlock && activeContentBlock === this.firstContentInDescendant()));
    }

    private _syncSourcePanel() {
        if (!this._sourcePanel)
            return;
        const { region, toggle } = this._sourcePanel;
        const expanded = this._sourceExpanded;
        this.domNode!.classList.toggle('mu-diagram-source-open', expanded);
        region.setAttribute('aria-hidden', String(!expanded));
        toggle.setAttribute('aria-expanded', String(expanded));
        toggle.textContent = this.muya.i18n.t(expanded ? 'Collapse source' : 'Edit source');
    }

    private _toggleSource() {
        const { muya } = this;
        muya.flush();
        if (!this._sourcePanel || muya.isReadOnly || !muya.isBlockInDocument(this))
            return;
        const content = this.firstContentInDescendant();
        if (!content)
            return;

        if (this._sourceExpanded) {
            this._sourcePinned = false;
            if (muya.editor.activeContentBlock === content)
                muya.editor.selection.clear();
            this._syncSourcePanel();
            this._sourcePanel.toggle.focus({ preventScroll: true });
        }
        else {
            this._sourcePinned = true;
            this._syncSourcePanel();
            content.setCursor(0, 0);
        }
    }

    setDrawingWidth(width: TDrawingWidth | undefined): void {
        if (this.meta.type !== 'excalidraw' || !this.muya.canMutate || !this.muya.isBlockInDocument(this))
            return;
        const next: TDrawingWidth | undefined = width === '100%' || (typeof width === 'number' && Number.isSafeInteger(width) && width > 0)
            ? width
            : undefined;
        const previous = this.meta.width;
        if (previous === next) {
            this.preview?.setDrawingWidth(previous);
            return;
        }

        const widthPath = [...this.path, 'meta', 'width'];
        this.muya.editor.history.cutoff();
        this.muya.transact(() => {
            if (next !== undefined)
                this.meta.width = next;
            else
                delete this.meta.width;
            if (previous === undefined && next !== undefined)
                this.transactions.insertValueOperation(widthPath, next);
            else if (previous !== undefined && next !== undefined)
                this.transactions.replaceOperation(widthPath, previous, next);
            else if (previous !== undefined && next === undefined)
                this.transactions.removeOperation(widthPath);
            this.preview?.setDrawingWidth(next);
            // Pointer-driven resizes commit while the text caret can sit far offscreen.
            this.muya.editor.selection.preventScrollOnNextNotification();
        });
        this.muya.editor.history.cutoff();
    }

    syncDrawingLayout(state: unknown): void {
        const width = state && typeof state === 'object' && 'meta' in state
            ? (state as IDiagramState).meta?.width
            : undefined;
        if (width === '100%' || (typeof width === 'number' && Number.isSafeInteger(width) && width > 0))
            this.meta.width = width;
        else
            delete this.meta.width;
        this.preview?.setDrawingWidth(this.meta.width);
    }

    queryBlock(path: TBlockPath) {
        return path.length && path[0] === 'text'
            ? this.firstContentInDescendant()
            : this;
    }

    private _hasAdjacentDrawing(backwards: boolean): boolean {
        const sibling = backwards ? this.prev : this.next;
        return !!sibling?.isParent() && sibling.blockName === 'diagram'
            && embeddedDrawingFor(sibling.firstContentInDescendant()) === sibling;
    }

    private _addDrawingGap() {
        const figure = this.domNode!;
        const gap = figure.ownerDocument.createElement('div');
        gap.className = 'mu-embedded-drawing-gap';
        gap.contentEditable = 'false';
        gap.onmousedown = (event) => {
            if (event.button !== 0 || event.shiftKey || !this.muya.canMutate)
                return;
            this.muya.flush();
            if (!this.muya.isBlockInDocument(this) || !this._hasAdjacentDrawing(false))
                return;
            event.preventDefault();
            event.stopPropagation();
            this.moveCaretOutside(false);
        };
        figure.append(gap);
    }

    moveCaretOutside(backwards: boolean, event?: KeyboardEvent) {
        const source = this.firstContentInDescendant();
        const parent = this.parent;
        if (!source || !parent || !this.muya.canMutate)
            return;

        this.muya.transact(() => {
            // A visible text search can land past the entire run of drawings.
            let target = this._hasAdjacentDrawing(backwards)
                ? null
                : backwards ? source.previousContentInContext(true) : source.nextContentInContext(true);
            if (!target) {
                const paragraph = ScrollPage.loadBlock('paragraph').create(this.muya, { name: 'paragraph', text: '' });
                if (backwards)
                    parent.insertBefore(paragraph, this);
                else
                    parent.insertAfter(paragraph, this);
                target = paragraph.firstContentInDescendant();
            }
            if (target) {
                const offset = backwards ? target.text.length : event ? adjustOffset(0, target, event) : 0;
                target.setCursor(offset, offset, true);
            }
        });
    }

    moveCaretBesideDrawing(before: boolean) {
        const source = this.firstContentInDescendant();
        const drawing = this.muya.options.embeddedDrawing;
        if (!source || !drawing || !this.muya.canMutate)
            return;
        // Entering the same row needs image markup so text can share it with the drawing.
        const text = inlineDrawingToMarkdown(source.text, drawing.label());
        const paragraphState: IParagraphState = {
            name: 'paragraph',
            ...(this.meta.width !== undefined ? { meta: { drawingWidths: { 1: this.meta.width } } } : {}),
            text,
        };
        this.muya.transact(() => {
            const paragraph = ScrollPage.loadBlock('paragraph').create(this.muya, paragraphState);
            this.replaceWith(paragraph);
            const offset = before ? 0 : text.length;
            paragraph.firstContentInDescendant()?.setCursor(offset, offset, true);
        });
    }

    override getState(): IDiagramState {
        const { meta } = this;
        const text = this.firstContentInDescendant()?.text;

        if (text == null)
            throw new Error('text is null when getState in diagram block.');

        return {
            name: 'diagram',
            text,
            meta: { ...meta },
        };
    }
}

export default DiagramBlock;
