import type { UponSanitizeAttributeHook, UponSanitizeElementHook } from 'dompurify';
import { EXPORT_DOMPURIFY_CONFIG } from '../config';
import { addHook, removeHook } from './dompurify';
import { resolveExportImageSrc } from './fileUrl';
import { imageLayout, layoutAttributes } from './imageLayout';
import { sanitize } from './index';

function quizOptionCount(node: Element): number {
    if (!node.matches('section.mu-quiz-question') || !node.parentElement?.matches('div.mu-rich-group.mu-quiz'))
        return 0;
    const [heading, choices, explanation] = node.children;
    if (!heading?.matches('h1,h2,h3,h4,h5,h6') || !choices?.matches('div.mu-quiz-options'))
        return 0;
    if (node.children.length > 3 || (explanation && !explanation.matches('div.mu-quiz-explanation[hidden]')))
        return 0;
    for (const item of choices.children) {
        if (!item.matches('div.mu-quiz-option') || item.children.length !== 1 || !item.firstElementChild?.matches('span.mu-quiz-text'))
            return 0;
    }
    return choices.children.length;
}

function validQuizKey(node: Element, value: string): boolean {
    const count = quizOptionCount(node);
    if (count < 2 || value.length > count * 10)
        return false;
    const keys = value.split(',');
    const multiple = keys.length > 1;
    if (multiple !== node.classList.contains('mu-quiz-multiple') || multiple === node.classList.contains('mu-quiz-single'))
        return false;
    let previous = -1;
    for (const key of keys) {
        if (!/^(?:0|[1-9]\d{0,8})$/.test(key))
            return false;
        const index = Number(key);
        if (index <= previous || index >= count)
            return false;
        previous = index;
    }
    return true;
}

// Resolve local URLs before DOMPurify validates schemes, or Windows drives are rejected as c: URLs.
const validateExportAttribute: UponSanitizeAttributeHook = (node, data) => {
    if (data.attrName === 'data-quiz-key') {
        data.keepAttr = validQuizKey(node, data.attrValue);
        return;
    }
    if (data.attrName === 'data-step') {
        data.keepAttr = node.nodeName === 'BUTTON' && node.classList.contains('mu-step-toggle') && /^[1-9]\d{0,8}$/.test(data.attrValue);
        return;
    }
    if (data.attrName === 'data-am-layout' || data.attrName === 'data-am-opacity' || (node.nodeName === 'IMG' && data.attrName === 'data-align')) {
        if (node.nodeName !== 'IMG') {
            data.keepAttr = false;
            return;
        }
        const attrs = { 'data-align': node.getAttribute('data-align'), 'data-am-layout': node.getAttribute('data-am-layout') };
        const value = layoutAttributes(imageLayout(attrs), data.attrValue)[data.attrName];
        if (value)
            data.attrValue = value;
        else
            data.keepAttr = false;
    }
    if (node.nodeName === 'IMG' && data.attrName === 'src')
        data.attrValue = resolveExportImageSrc(data.attrValue);
};

// MathML is removed on export; retain its TeX annotation for accessible and plain-text labels.
const preserveMathSource: UponSanitizeElementHook = (node) => {
    if (!(node instanceof Element) || !node.classList.contains('katex'))
        return;

    const source = node.querySelector('annotation[encoding="application/x-tex"]')?.textContent;
    if (source != null)
        node.setAttribute('aria-label', source);
};

// Sanitize export HTML after resolving local image sources to absolute file URLs.
export function sanitizeExportHtml(html: string, preserveFootnoteIdentifiers = false): string {
    // The purifier is shared, so these hooks are attached for this call only.
    addHook('uponSanitizeAttribute', validateExportAttribute);
    addHook('uponSanitizeElement', preserveMathSource);
    try {
        const attrs = [...EXPORT_DOMPURIFY_CONFIG.ADD_ATTR, 'data-step', 'data-quiz-key'];
        if (preserveFootnoteIdentifiers)
            attrs.push('data-identifier');
        return sanitize(html, { ...EXPORT_DOMPURIFY_CONFIG, ADD_ATTR: attrs }, false) as string;
    }
    finally {
        removeHook('uponSanitizeElement', preserveMathSource);
        removeHook('uponSanitizeAttribute', validateExportAttribute);
    }
}
