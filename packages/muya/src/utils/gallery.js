const icons = {
    grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    masonry: 'M3 3h7v11H3zM14 3h7v6h-7zM3 18h7v3H3zM14 13h7v8h-7z',
    carousel: 'M5.5 4h13v16h-13zM1.5 7v10M22.5 7v10',
    filmstrip: 'M3 3h18v12H3zM3 19h3M10 19h4M18 19h3',
    zoom: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
    close: 'M5 5l14 14M5 19L19 5',
    previous: 'M15 5l-7 7 7 7',
    next: 'M9 5l7 7-7 7',
    earlier: 'M20 12H4m7-7l-7 7 7 7',
    later: 'M4 12h16m-7-7l7 7-7 7',
};

function control(name, title, action) {
    const node = document.createElement('button');
    node.type = 'button';
    node.className = `mu-gallery-${name}`;
    node.title = title;
    node.setAttribute('aria-label', title);
    node.addEventListener('click', (event) => {
        event.stopPropagation();
        action();
    });
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '18');
    svg.setAttribute('height', '18');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.7');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', icons[name]);
    svg.append(path);
    node.append(svg);
    return node;
}

function part(name, tag = 'div') {
    const node = document.createElement(tag);
    node.className = `mu-gallery-${name}`;
    return node;
}

function enableReorder(items, buttons, labels, reorder, signal) {
    let dragging = -1;
    let target = -1;
    function mark(to) {
        items[target]?.classList.remove('mu-gallery-target');
        target = to;
        items[to]?.classList.add('mu-gallery-target');
    }
    function clear() {
        mark(-1);
        items[dragging]?.classList.remove('mu-gallery-dragging');
        dragging = -1;
    }
    items.forEach((item, i) => {
        const earlier = control('earlier', labels.earlier, () => reorder(i, i - 1));
        const later = control('later', labels.later, () => reorder(i, i + 1));
        earlier.disabled = i === 0;
        later.disabled = i === items.length - 1;
        const move = part('move');
        move.append(earlier, later);
        item.append(move);
        buttons[i].draggable = true;
        buttons[i].addEventListener('dragstart', (event) => {
            event.stopPropagation();
            dragging = i;
            item.classList.add('mu-gallery-dragging');
            if (event.dataTransfer) {
                event.dataTransfer.setData('application/x-autumnmark-gallery', String(i));
                event.dataTransfer.effectAllowed = 'move';
            }
        });
        buttons[i].addEventListener('dragend', clear);
        item.addEventListener('dragover', (event) => {
            if (dragging < 0)
                return;
            event.preventDefault();
            event.stopPropagation();
            mark(i === dragging ? -1 : i);
        }, { signal });
        item.addEventListener('drop', (event) => {
            if (dragging < 0)
                return;
            event.preventDefault();
            event.stopPropagation();
            const from = dragging;
            clear();
            if (from !== i)
                reorder(from, i);
        }, { signal });
        signal.addEventListener('abort', () => move.remove(), { once: true });
    });
    signal.addEventListener('abort', clear, { once: true });
}

function updatePreview(image, caption, original) {
    const src = original.getAttribute('src');
    if (src !== image.getAttribute('src')) {
        if (src)
            image.setAttribute('src', src);
        else
            image.removeAttribute('src');
    }
    image.alt = original.alt;
    const label = original.parentElement.querySelector(':scope > figcaption')?.textContent || original.title || original.alt;
    if (caption.textContent !== label)
        caption.textContent = label;
    caption.hidden = !label;
}

// This module also runs unbundled in exported documents. Keep the controls independent of editor state.
export function mountGallery(root, options = {}) {
    const items = [...root.querySelectorAll(':scope > .mu-gallery-list > figure.mu-gallery-item')];
    const originals = items.map(item => item.querySelector(':scope > img'));
    if (!items.length || originals.some(image => !image))
        return;

    const controller = new AbortController();
    const { signal } = controller;
    const labels = {
        grid: 'Grid',
        masonry: 'Masonry',
        carousel: 'Carousel',
        filmstrip: 'Filmstrip',
        zoom: 'Enlarge image',
        close: 'Close',
        previous: 'Previous',
        next: 'Next',
        earlier: 'Move earlier',
        later: 'Move later',
        ...options.labels,
    };
    const modes = ['grid', 'masonry', 'carousel', 'filmstrip'];
    const initial = modes.find(name => root.classList.contains(`mu-gallery-${name}`)) || 'grid';
    let layout = initial;
    let index = 0;
    const toolbar = part('toolbar');
    const layouts = part('layouts');
    const pages = part('pages');
    const page = part('page', 'span');
    page.setAttribute('aria-live', 'polite');
    const stage = part('stage', 'figure');
    const large = document.createElement('img');
    const description = document.createElement('figcaption');
    const dialog = part('lightbox', 'dialog');
    dialog.setAttribute('aria-label', labels.zoom);
    const full = document.createElement('img');
    const caption = part('caption');
    const counter = part('page', 'span');
    counter.setAttribute('aria-live', 'polite');

    function change(by) {
        return () => reveal((index + by + items.length) % items.length);
    }
    function arrow(by) {
        const name = by < 0 ? 'previous' : 'next';
        const button = control(name, labels[name], change(by));
        if (by < 0)
            button.className = 'mu-gallery-prev';
        button.disabled = items.length === 1;
        return button;
    }

    const modesButtons = modes.map((mode) => {
        const button = control(mode, labels[mode], () => switchLayout(mode));
        button.className = `mu-gallery-layout-${mode}`;
        return button;
    });
    layouts.append(...modesButtons);
    pages.append(arrow(-1), page, arrow(1));
    toolbar.append(layouts, pages);
    const stageZoom = control('zoom', labels.zoom, () => open(index));
    stage.append(large, description, stageZoom);
    dialog.append(control('close', labels.close, close), arrow(-1), full, arrow(1), caption, counter);
    root.prepend(toolbar, stage);
    root.append(dialog);
    root.classList.add('mu-gallery-ready');

    const buttons = items.map((item, i) => {
        const button = control('zoom', labels.zoom, () => {
            if (layout === 'filmstrip')
                reveal(i);
            else
                open(i);
        });
        item.append(button);
        return button;
    });
    if (options.reorder && items.length > 1)
        enableReorder(items, buttons, labels, options.reorder, signal);

    function refresh() {
        if (layout === 'filmstrip')
            updatePreview(large, description, originals[index]);
        if (dialog.open)
            updatePreview(full, caption, originals[index]);
    }

    function reveal(next, scroll = true) {
        if (!Number.isInteger(next) || next < 0 || next >= items.length)
            return;
        items[index].classList.remove('mu-gallery-current');
        buttons[index].removeAttribute('aria-current');
        index = next;
        items[index].classList.add('mu-gallery-current');
        buttons[index].setAttribute('aria-current', 'true');
        const position = `${index + 1} / ${items.length}`;
        page.textContent = position;
        counter.textContent = position;
        refresh();
        if (!dialog.open && scroll && layout !== 'carousel')
            items[index].scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }

    function switchLayout(mode) {
        root.classList.replace(`mu-gallery-${layout}`, `mu-gallery-${mode}`);
        layout = mode;
        modesButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(modes[i] === layout)));
        buttons.forEach((button, i) => {
            const label = `${i + 1} ${originals[i].alt || originals[i].title || ''}`;
            button.setAttribute('aria-label', layout === 'filmstrip' ? label : `${labels.zoom} ${label}`);
            button.title = layout === 'filmstrip' ? label : labels.zoom;
        });
        stage.hidden = layout !== 'filmstrip';
        if (stage.hidden)
            large.removeAttribute('src');
        reveal(index, false);
    }

    function open(next) {
        if (!dialog.open)
            dialog.showModal();
        reveal(next);
    }

    function close() {
        if (!dialog.open)
            return;
        dialog.close();
        full.removeAttribute('src');
        reveal(index);
        const target = layout === 'filmstrip' ? stageZoom : buttons[index];
        target.focus({ preventScroll: true });
    }

    function navigate(event) {
        const { key } = event;
        if (event.target.closest('button') || dialog.open)
            event.stopPropagation();
        if (key === 'Escape' && dialog.open) {
            event.preventDefault();
            close();
            return;
        }
        const focused = buttons.indexOf(event.target);
        if (!dialog.open && focused < 0 && event.target !== stageZoom)
            return;
        const start = focused < 0 ? index : focused;
        const next = { ArrowLeft: start - 1, ArrowRight: start + 1, Home: 0, End: items.length - 1 }[key];
        if (!Number.isInteger(next))
            return;
        event.preventDefault();
        reveal((next + items.length) % items.length);
        if (!dialog.open && focused >= 0)
            buttons[index].focus({ preventScroll: true });
    }

    root.addEventListener('keydown', navigate, { signal });
    dialog.addEventListener('cancel', (event) => {
        event.preventDefault();
        close();
    });
    dialog.addEventListener('click', (event) => {
        if (event.target === dialog)
            close();
    });

    // Embedded sources may resolve after a hidden thumbnail has been mounted.
    const observer = new MutationObserver(refresh);
    observer.observe(root.querySelector(':scope > .mu-gallery-list'), {
        attributes: true,
        subtree: true,
        attributeFilter: ['src', 'alt', 'title'],
    });
    switchLayout(layout);
    function destroy() {
        observer.disconnect();
        controller.abort();
        if (dialog.open)
            dialog.close();
        dialog.remove();
        toolbar.remove();
        stage.remove();
        buttons.forEach(button => button.remove());
        root.classList.remove('mu-gallery-ready');
        root.classList.replace(`mu-gallery-${layout}`, `mu-gallery-${initial}`);
        items[index].classList.remove('mu-gallery-current');
    }

    return {
        destroy,
        reveal: next => reveal(next, false),
        close,
        refresh,
        get index() { return index; },
        get layout() { return layout; },
    };
}
