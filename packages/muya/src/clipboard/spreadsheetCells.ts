import type { ITableCellState, TTableAlign } from '../state/types';
import { DEFAULT_TURNDOWN_CONFIG } from '../config';
import { normalizeTableAlign } from '../utils/tableCellAligns';
import TurndownService, { usePluginsAddRules } from '../utils/turndownService';

// Every position, including an empty or covered cell, becomes an editable block.
export const MAX_PASTE_CELLS = 50_000;

export function spreadsheetCell(text: string, align: TTableAlign = 'none'): ITableCellState {
    return { name: 'table.cell', text, meta: { align } };
}

// The table serializer owns pipe escaping. Only escape syntax interpreted inside a cell.
export function escapeCellText(text: string): string {
    return text.replace(/[\\\x60*_[\]~<>$]/g, '\\$&')
        .replace(/&(?=#\d+;|#x[\da-f]+;|[a-z]+\d*;)/gi, '&amp;')
        .replace(/\n/g, '<br/>');
}

export function cellText(cell: HTMLTableCellElement) {
    if (!cell.childElementCount) {
        return cell.style.whiteSpace.startsWith('pre')
            ? cell.textContent
            : cell.textContent.replace(/[\t\n\r ]+/g, ' ').trim();
    }
    const copy = cell.cloneNode(true) as HTMLTableCellElement;
    for (const br of copy.querySelectorAll('br'))
        br.replaceWith('\n');
    for (const block of copy.querySelectorAll('p, div, pre')) {
        if (block.nextSibling)
            block.after('\n');
    }
    return copy.textContent.trim();
}

export function cellConverter(styles: ReturnType<typeof cellStyles>) {
    const service = new TurndownService(DEFAULT_TURNDOWN_CONFIG as TurndownService.Options);
    usePluginsAddRules(service);
    service.escape = escapeCellText;
    service.addRule('cellBreak', { filter: 'br', replacement: () => '<br/>' });
    service.addRule('cellPre', {
        filter: 'pre',
        replacement: (_, node) => escapeCellText(node.textContent ?? ''),
    });
    return (cell: HTMLTableCellElement) => {
        const { align, strong, italic, strike } = formatting(cell, styles);
        if (strong)
            unwrap(cell, 'b, strong', 'font-weight');
        if (italic)
            unwrap(cell, 'i, em', 'font-style');
        if (strike)
            unwrap(cell, 's, del, strike', 'text-decoration');

        // Paragraphs and explicit breaks must stay outside of Markdown delimiters.
        const emphasis = (strong ? '**' : '') + (italic ? '*' : '');
        const strikeMarker = strike ? '~~' : '';
        const text = cell.childElementCount
            ? service.turndown(cell).replace(/\n+/g, '<br/>')
            : escapeCellText(cellText(cell));
        const formatted = emphasis || strikeMarker
            ? text.split('<br/>').map(line => line ? emphasis + strikeMarker + line + strikeMarker + emphasis : '').join('<br/>')
            : text;
        return spreadsheetCell(formatted, align);
    };
}

function unwrap(cell: HTMLTableCellElement, tags: string, property: string) {
    for (const node of cell.querySelectorAll(tags)) {
        while (node.firstChild)
            node.before(node.firstChild);
        node.remove();
    }
    for (const span of cell.querySelectorAll('span'))
        span.style.removeProperty(property);
}

function declarationsForCell(declarations: string) {
    const values = new Map<string, string>();
    for (const declaration of declarations.split(';')) {
        const [name, value] = declaration.split(':');
        const property = name.trim().toLowerCase();
        if (value && /^(?:text-align|font-weight|font-style|text-decoration(?:-line)?)$/.test(property))
            values.set(property, value.toLowerCase().replace(/!\s*important\s*$/, '').trim());
    }
    return values;
}

export function cellStyles(html: string) {
    const styles = new Map<string, Map<string, string>>();
    if (!/<style\b/i.test(html))
        return styles;
    // DOMPurify drops Excel's comment-wrapped styles. A template keeps the
    // original CSS inert and separate from the sanitized cell content.
    const template = document.createElement('template');
    template.innerHTML = html;
    for (const style of template.content.querySelectorAll('style')) {
        const css = style.textContent.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--|-->/g, '');
        for (const rule of css.split('}')) {
            const [selector, declarations] = rule.split('{');
            if (!declarations)
                continue;
            const values = declarationsForCell(declarations);
            for (const entry of selector.split(',')) {
                const key = entry.trim();
                if (/^(?:td|th)?\.[\w-]+$/.test(key))
                    styles.set(key, new Map([...styles.get(key) ?? [], ...values]));
            }
        }
    }
    return styles;
}

function formatting(cell: HTMLTableCellElement, styles: ReturnType<typeof cellStyles>) {
    const classes = Array.from(cell.classList).flatMap(name => [styles.get(`${cell.localName}.${name}`), styles.get(`.${name}`)]);
    function property(name: string) {
        return cell.style.getPropertyValue(name) || classes.find(rule => rule?.has(name))?.get(name) || '';
    }
    const weight = property('font-weight');
    const italic = /^(?:italic|oblique)$/.test(property('font-style'));
    const strong = /^(?:bold|bolder|[6-9]00)$/.test(weight);
    const strike = (property('text-decoration-line') || property('text-decoration')).split(/\s+/).includes('line-through');
    const align = normalizeTableAlign((property('text-align') || cell.getAttribute('align') || '').toLowerCase());
    return { strong, italic, strike, align };
}
