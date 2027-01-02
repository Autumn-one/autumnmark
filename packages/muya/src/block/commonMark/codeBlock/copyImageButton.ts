import type { Muya } from '../../../muya';
import type CodeBlock from './index';
import { showCopyFeedback } from '../../../utils/copyFeedback';

export function createCopyImageButton(muya: Muya, block: CodeBlock): HTMLButtonElement {
    const button = block.domNode!.ownerDocument.createElement('button');
    const label = muya.i18n.t('Copy as image');
    button.className = 'mu-code-copy-image mu-copy-remove mu-output-remove';
    button.type = 'button';
    button.contentEditable = 'false';
    button.title = label;
    button.setAttribute('aria-label', label);
    button.hidden = !block.lastContentInDescendant()?.text;
    button.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="M3 18l5-5 3 3 5-6 5 6"/></svg>';
    button.addEventListener('mousedown', event => event.preventDefault());
    button.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ')
            event.stopPropagation();
    });
    button.addEventListener('click', async (event) => {
        event.preventDefault();
        event.stopPropagation();
        const { copyCodeBlockImage, resolveCodeBlockText } = muya.options;
        if (!copyCodeBlockImage || button.disabled || !block.domNode)
            return;
        button.disabled = true;
        let copied = false;
        try {
            const resolved = resolveCodeBlockText?.(block.domNode);
            const text = resolved === undefined ? block.lastContentInDescendant()?.text : resolved;
            if (text) {
                // Let the host reserve the clipboard before any cross-page read completes.
                const source = typeof text === 'string' ? text : text.catch(() => null);
                copied = await copyCodeBlockImage(source, block.lang, muya.options, block.domNode);
            }
        }
        catch {
            copied = false;
        }
        finally {
            button.disabled = false;
            showCopyFeedback(button, copied, label, muya.i18n);
        }
    });
    return button;
}
