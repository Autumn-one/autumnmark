export function mountComparison(root, label = 'Compare images') {
    const figures = [...root.children];
    if (figures.length !== 2 || !figures.every(child => child.matches('figure.mu-compare-item') && child.firstElementChild?.matches('img')))
        return { destroy: () => undefined };
    const controller = new AbortController();
    const { signal } = controller;
    const handle = document.createElement('div');
    handle.className = 'mu-compare-handle';
    handle.tabIndex = 0;
    handle.setAttribute('role', 'slider');
    handle.setAttribute('aria-label', label);
    handle.setAttribute('aria-valuemin', '0');
    handle.setAttribute('aria-valuemax', '100');
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('viewBox', '0 0 24 24');
    icon.setAttribute('width', '20');
    icon.setAttribute('height', '20');
    icon.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(icon.namespaceURI, 'path');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '2');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    path.setAttribute('fill', 'none');
    path.setAttribute('d', 'M9 6l-6 6 6 6m6-12 6 6-6 6');
    icon.append(path);
    handle.append(icon);
    root.append(handle);
    root.classList.add('mu-compare-ready');

    let position = 50;
    let pointer = null;
    function setPosition(value) {
        position = Math.max(0, Math.min(100, Math.round(value)));
        root.style.setProperty('--mu-compare-position', `${position}%`);
        handle.setAttribute('aria-valuenow', String(position));
        handle.setAttribute('aria-valuetext', `${position}%`);
    }
    setPosition(position);

    function stop(event) {
        event.preventDefault();
        event.stopPropagation();
    }
    function track(event) {
        if (event.pointerId !== pointer)
            return;
        stop(event);
        const { left, width } = root.getBoundingClientRect();
        if (width > 0)
            setPosition(100 * (event.clientX - left) / width);
    }
    function release() {
        const id = pointer;
        pointer = null;
        root.classList.remove('mu-compare-dragging');
        if (id !== null && root.hasPointerCapture?.(id))
            root.releasePointerCapture(id);
    }
    root.addEventListener('pointerdown', (event) => {
        if (pointer !== null || event.button !== 0)
            return;
        pointer = event.pointerId;
        if (event.isTrusted)
            root.setPointerCapture(pointer);
        root.classList.add('mu-compare-dragging');
        handle.focus({ preventScroll: true });
        track(event);
    }, { signal });
    root.addEventListener('pointermove', track, { signal });
    root.addEventListener('pointerup', (event) => {
        if (event.pointerId === pointer) {
            track(event);
            release();
        }
    }, { signal });
    for (const type of ['lostpointercapture', 'pointercancel']) {
        root.addEventListener(type, (event) => {
            if (event.pointerId === pointer)
                release();
        }, { signal });
    }
    for (const type of ['mousedown', 'click', 'dragstart', 'selectstart'])
        root.addEventListener(type, stop, { signal });
    handle.addEventListener('keydown', (event) => {
        event.stopPropagation();
        const by = event.shiftKey ? 10 : 1;
        const next = { ArrowLeft: position - by, ArrowRight: position + by, Home: 0, End: 100 }[event.key];
        if (Number.isInteger(next)) {
            event.preventDefault();
            setPosition(next);
        }
    });
    handle.addEventListener('keyup', event => event.stopPropagation());
    return {
        destroy() {
            controller.abort();
            release();
            handle.remove();
            root.classList.remove('mu-compare-ready');
            root.style.removeProperty('--mu-compare-position');
        },
    };
}
