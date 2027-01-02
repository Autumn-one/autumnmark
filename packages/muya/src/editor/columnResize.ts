import type { Muya } from '../muya';
import { columnTracks, MIN_COLUMN_PERCENT } from '../utils/richBlocks';

interface IDrag {
    id: number;
    start: number;
    width: number;
    widths: number[];
}

function gcd(a: number, b: number): number {
    return b === 0 ? a : gcd(b, a % b);
}

// Keep the neighboring pair's total constant. Use small fractions for common splits.
function split(initial: number[], index: number, left: number): number[] {
    const pair = initial[index] + initial[index + 1];
    const fraction = left / pair;
    let scale = 100;
    for (let denominator = 2; denominator <= 10; denominator++) {
        if (Math.abs(Math.round(fraction * denominator) / denominator - fraction) < 0.005) {
            scale = denominator;
            break;
        }
    }
    const widths = initial.map(value => value * scale);
    widths[index] = pair * Math.round(fraction * scale);
    widths[index + 1] = pair * scale - widths[index];
    const divisor = widths.reduce(gcd);
    const sum = widths.reduce((a, b) => a + b);
    if (Math.max(...widths) / divisor <= 10000 && Math.min(...widths) * 100 >= sum * MIN_COLUMN_PERCENT)
        return widths.map(value => value / divisor);

    // Rounding near a limit must not produce an invalid ratio when the file reopens.
    const bounded = widths.map(value => Math.max(MIN_COLUMN_PERCENT * 100, Math.round(value * 10000 / sum)));
    bounded[bounded.indexOf(Math.max(...bounded))] += 10000 - bounded.reduce((a, b) => a + b);
    return bounded;
}

function stop(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
}

export function columnSeparator(muya: Muya, root: HTMLElement, index: number, initial: number[], commit: (widths: number[]) => void): HTMLElement {
    const handle = document.createElement('div');
    handle.className = 'mu-column-separator mu-block-chrome';
    handle.contentEditable = 'false';
    handle.tabIndex = 0;
    handle.setAttribute('role', 'separator');
    handle.setAttribute('aria-orientation', 'vertical');
    handle.setAttribute('aria-label', `${muya.i18n.t('Resize columns')} ${index + 1} / ${index + 2}`);
    handle.title = muya.i18n.t('Drag to resize or double-click to balance');
    const label = document.createElement('span');
    label.className = 'mu-column-ratio';
    handle.append(label);
    const total = initial.reduce((a, b) => a + b);
    const pair = initial[index] + initial[index + 1];
    const limit = total * MIN_COLUMN_PERCENT / 100;
    const min = Math.min(limit, initial[index]);
    const max = pair - Math.min(limit, initial[index + 1]);
    handle.setAttribute('aria-valuemin', String(Math.round(min * 100 / pair)));
    handle.setAttribute('aria-valuemax', String(Math.round(max * 100 / pair)));
    let drag: IDrag | undefined;

    function feedback(widths: number[]): void {
        const a = widths[index];
        const b = widths[index + 1];
        const divisor = gcd(a, b);
        label.textContent = `${a / divisor} : ${b / divisor}`;
        handle.setAttribute('aria-valuenow', String(Math.round(100 * a / (a + b))));
        handle.setAttribute('aria-valuetext', label.textContent);
    }

    function adjust(left: number): number[] {
        const target = Math.max(min, Math.min(max, left));
        return target === initial[index] ? initial : split(initial, index, target);
    }

    function apply(widths: number[]): void {
        const changed = widths[index] * initial[index + 1] !== widths[index + 1] * initial[index];
        if (changed && muya.isEditable && root.contains(handle))
            commit(widths);
    }

    function preview(event: PointerEvent): void {
        if (!drag || event.pointerId !== drag.id || !muya.isEditable)
            return;
        const delta = event.clientX - drag.start;
        drag.widths = Math.abs(delta) < 2 ? initial : adjust(initial[index] + total * delta / drag.width);
        root.style.gridTemplateColumns = columnTracks(drag.widths);
        feedback(drag.widths);
    }

    function finish(id: number, save: boolean): void {
        if (!drag || id !== drag.id)
            return;
        const { widths } = drag;
        drag = undefined;
        handle.classList.remove('mu-column-dragging');
        if (handle.hasPointerCapture?.(id))
            handle.releasePointerCapture(id);
        if (!root.contains(handle))
            return;
        root.style.gridTemplateColumns = columnTracks(initial);
        feedback(initial);
        if (save)
            apply(widths);
    }

    feedback(initial);
    handle.addEventListener('pointerdown', (event) => {
        if (!muya.isEditable || event.button !== 0 || root.querySelector('.mu-column-dragging'))
            return;
        const gap = Number.parseFloat(getComputedStyle(root).columnGap) || 0;
        const width = root.getBoundingClientRect().width - (initial.length - 1) * gap;
        if (width <= 0)
            return;
        stop(event);
        if (event.isTrusted)
            handle.setPointerCapture(event.pointerId);
        drag = { id: event.pointerId, start: event.clientX, width, widths: initial };
        handle.classList.add('mu-column-dragging');
        muya.hideAllFloatTools();
        handle.focus({ preventScroll: true });
    });
    handle.addEventListener('pointermove', preview);
    handle.addEventListener('pointerup', (event) => {
        preview(event);
        finish(event.pointerId, true);
    });
    handle.addEventListener('pointercancel', event => finish(event.pointerId, false));
    handle.addEventListener('lostpointercapture', event => finish(event.pointerId, false));
    handle.addEventListener('mousedown', stop);
    handle.addEventListener('click', stop);
    handle.addEventListener('dblclick', (event) => {
        stop(event);
        apply(adjust(pair / 2));
    });
    handle.addEventListener('keydown', (event) => {
        if (drag && event.key === 'Escape') {
            stop(event);
            finish(drag.id, false);
            return;
        }
        if (drag || !muya.isEditable || event.ctrlKey || event.metaKey || event.altKey)
            return;
        const step = total * (event.shiftKey ? 0.1 : 0.02);
        const targets: Record<string, number> = { ArrowLeft: initial[index] - step, ArrowRight: initial[index] + step, Home: min, End: max };
        if (Object.hasOwn(targets, event.key)) {
            stop(event);
            apply(adjust(targets[event.key]));
        }
    });
    handle.addEventListener('keyup', event => event.stopPropagation());
    return handle;
}
