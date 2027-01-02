import type { Muya } from '../../muya';
import type { SpoilerToken } from '../model/types';
import type Renderer from './index';
import type { IContainerRenderOptions, IInlineCursor, IRenderBlock } from './types';
import { CLASS_NAMES } from '../../config';
import { findContentDOM, getOffsetOfParagraph } from '../../selection/dom';
import { getBlock } from '../../utils/dom';
import { tokenEvents } from '../model/traversal';

const revealed = new WeakMap<HTMLElement, { source: string; starts: Set<number> }>();

export function bindSpoilers(muya: Muya): void {
    const { domNode, eventCenter } = muya;
    const activate = (event: Event) => {
        if (!(event.target instanceof Element))
            return;
        if (event instanceof KeyboardEvent && (event.key !== 'Enter' && event.key !== ' '))
            return;
        if (event instanceof MouseEvent && (event.button !== 0 || event.shiftKey))
            return;
        const wrapper = event.target.closest<HTMLElement>('.mu-spoiler[role="button"]');
        const content = wrapper && findContentDOM(wrapper);
        const block = content && getBlock(content);
        if (!wrapper || !content || !block?.isContent())
            return;
        event.stopPropagation();
        event.preventDefault();
        if (event.type === 'mousedown' || (event instanceof KeyboardEvent && event.repeat))
            return;
        const start = Number(wrapper.dataset.spoiler);
        if (!Number.isInteger(start))
            return;
        if (event instanceof MouseEvent && event.detail === 2 && muya.isEditable) {
            const offset = getOffsetOfParagraph(wrapper, content);
            block.setCursor(offset + 2, offset + 2, true);
            return;
        }
        const show = wrapper.getAttribute('aria-expanded') !== 'true';
        const previous = revealed.get(content);
        const starts = previous?.source === block.text ? previous.starts : new Set<number>();
        if (show)
            starts.add(start);
        else
            starts.delete(start);
        revealed.set(content, { source: block.text, starts });
        wrapper.setAttribute('aria-expanded', String(show));
        wrapper.setAttribute('aria-label', muya.i18n.t(show ? 'Hide text' : 'Show hidden text'));
        wrapper.querySelector('.mu-spoiler-body')?.setAttribute('aria-hidden', String(!show));
    };
    for (const type of ['mousedown', 'click', 'keydown'] as const)
        eventCenter.attachDOMEvent(domNode, type, activate, true);
}

function editingSpan(block: IRenderBlock, cursor: IInlineCursor, { range }: SpoilerToken): boolean {
    const anchor = cursor.anchor?.offset ?? cursor.start?.offset;
    const focus = cursor.focus?.offset ?? cursor.end?.offset;
    return (!cursor.block || cursor.block === block) && anchor !== undefined && focus !== undefined
        && Math.min(anchor, focus) <= range.end && Math.max(anchor, focus) >= range.start;
}

function hasControls(span: SpoilerToken): boolean {
    for (const { token } of tokenEvents(span.children)) {
        if (token.type === 'link' || token.type === 'reference_link' || token.type === 'auto_link' || token.type === 'auto_link_extension'
            || token.type === 'image' || token.type === 'reference_image' || token.type === 'footnote_identifier') {
            return true;
        }
    }
    return false;
}

export default function spoiler(this: Renderer, {
    h,
    block,
    cursor,
    token,
    childNodes,
}: IContainerRenderOptions & { token: SpoilerToken }) {
    const { start, end } = token.range;
    const editing = !this.environment.readOnly && editingSpan(block, cursor, token);
    const activeMatch = token.highlights?.some(match => match.active);
    const state = block.domNode && revealed.get(block.domNode);
    const interactive = hasControls(token);
    const open = Boolean(interactive || activeMatch || (state && state.source === block.text && state.starts.has(start)));
    const marker = editing ? CLASS_NAMES.MU_GRAY : CLASS_NAMES.MU_HIDE;
    const attrs: Record<string, string> = editing || interactive
        ? {}
        : {
                'role': 'button',
                'tabindex': '0',
                'data-spoiler': String(start),
                'aria-expanded': String(open),
                'aria-label': this.environment.translate(open ? 'Hide text' : 'Show hidden text'),
            };
    const body = [
        ...childNodes(token.children),
        ...this.backlashInToken(h, token.backlash, marker, end - 2 - token.backlash.length, token),
    ];
    return [
        h(editing ? 'span.mu-spoiler.mu-spoiler-editing' : 'span.mu-spoiler', { attrs }, [
            h(`span.${marker}.${CLASS_NAMES.MU_REMOVE}`, this.highlight(h, block, start, start + 2, token)),
            h('span.mu-spoiler-body', { attrs: { 'aria-hidden': String(!open && !editing) } }, body),
            h(`span.${marker}.${CLASS_NAMES.MU_REMOVE}.${CLASS_NAMES.MU_INLINE_FORMAT_END}`, this.highlight(h, block, end - 2, end, token)),
        ]),
    ];
}
