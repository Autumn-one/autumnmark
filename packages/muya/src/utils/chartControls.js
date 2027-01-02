import { chartData, chartType, chartView } from './chartData.js';
import { chartPlot } from './chartPlot.js';

const chartIcons = {
    bar: 'M3 4v17h18M7 16v-5h2v5zM12 16V4h2v12zM17 16V8h2v8z',
    line: 'M3 4v17h18M6 15l5-6 4 3 6-9M17 3h4v4',
    area: 'M3 4v17h18M6 16v-3l6-7 4 4 5-6v12z',
    pie: 'M10 3a9 9 0 1 0 11 11H10zM14 2v8h8a9 9 0 0 0-8-8z',
    radar: 'M12 2l10 7-4 12H6L2 9zM12 7l5 4-2 6H9l-2-6z',
    chart: 'M3 4h18v16H3zM7 15v-3m5 3V8m5 7v-5',
    both: 'M3 3h18v18H3zM3 13h18M3 17h18M10 13v8M7 10V8m5 2V6m5 4V8',
    table: 'M3 4h18v16H3zM3 10h18M3 15h18M9 4v16',
};

function chartButton(key, label, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `mu-chart-${['both', 'table', 'chart'].includes(key) ? 'view-' : 'type-'}${key}`;
    button.title = label;
    button.setAttribute('aria-label', label);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '16');
    svg.setAttribute('height', '16');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const icon = document.createElementNS(svg.namespaceURI, 'path');
    icon.setAttribute('d', chartIcons[key]);
    icon.setAttribute('fill', 'none');
    icon.setAttribute('stroke', 'currentColor');
    icon.setAttribute('stroke-width', '1.7');
    icon.setAttribute('stroke-linejoin', 'round');
    icon.setAttribute('stroke-linecap', 'round');
    svg.append(icon);
    button.append(svg);
    button.addEventListener('click', (event) => {
        event.stopPropagation();
        action(key);
    });
    return button;
}

function chartToolbar(head, labels, chooseType, chooseView) {
    const tools = document.createElement('div');
    tools.className = 'mu-chart-tools';
    const buttons = new Map();
    function add(name, keys, action) {
        const group = document.createElement('div');
        group.className = `mu-chart-${name}`;
        for (const key of keys) {
            const button = chartButton(key, labels[key], action);
            buttons.set(key, button);
            group.append(button);
        }
        tools.append(group);
    }
    add('types', ['bar', 'line', 'area', 'pie', 'radar'], chooseType);
    add('views', ['chart', 'both', 'table'], chooseView);
    tools.addEventListener('keydown', event => event.stopPropagation());
    head.append(tools);
    return {
        select(type, view) {
            for (const [key, button] of buttons)
                button.setAttribute('aria-pressed', String(key === type || key === view));
        },
        remove() { tools.remove(); },
    };
}

function chartTooltip(plot, signal) {
    const tip = document.createElement('div');
    tip.className = 'mu-chart-tooltip';
    tip.hidden = true;
    tip.setAttribute('aria-hidden', 'true');
    function show(event) {
        const mark = event.target.closest?.('.mu-chart-point');
        if (!mark || !plot.contains(mark))
            return;
        tip.textContent = mark.getAttribute('aria-label');
        tip.hidden = false;
        const bounds = plot.getBoundingClientRect();
        const point = mark.getBoundingClientRect();
        const x = (event.type === 'pointerover' ? event.clientX : point.left + point.width / 2) - bounds.left;
        const y = (event.type === 'pointerover' ? event.clientY : point.top + point.height / 2) - bounds.top;
        const top = y > tip.offsetHeight + 14 ? y - tip.offsetHeight - 12 : y + 12;
        tip.style.left = `${Math.max(0, Math.min(x - tip.offsetWidth / 2, bounds.width - tip.offsetWidth))}px`;
        tip.style.top = `${Math.max(0, Math.min(top, bounds.height - tip.offsetHeight))}px`;
    }
    function hide() {
        tip.hidden = true;
    }
    for (const type of ['focusin', 'pointerover'])
        plot.addEventListener(type, show, { signal });
    for (const type of ['focusout', 'pointerout'])
        plot.addEventListener(type, hide, { signal });
    plot.addEventListener('keydown', (event) => {
        if (event.key === 'Escape')
            hide();
    }, { signal });
    return tip;
}

export function mountChart(root, options = {}) {
    const head = root.querySelector(':scope > .mu-chart-head');
    const plot = root.querySelector(':scope > .mu-chart-plot');
    const table = root.querySelector(':scope > .mu-chart-table > table, :scope > .mu-chart-table > figure.mu-table > table');
    if (!head || !plot || (!table && !options.data))
        return;
    const labels = {
        bar: 'Bar chart',
        line: 'Line chart',
        area: 'Area chart',
        pie: 'Pie chart',
        radar: 'Radar chart',
        chart: 'Chart only',
        both: 'Chart and table',
        table: 'Table only',
        unavailable: 'Use non-negative values with a positive total.',
        ...options.labels,
    };
    let data = options.data ?? chartData(Array.from(table.rows, row => Array.from(row.cells, cell => cell.textContent)));
    if (!data)
        return;
    let type = chartType(options.type ?? ['line', 'area', 'pie', 'radar'].find(key => root.classList.contains(`mu-chart-type-${key}`)));
    let view = chartView(options.view ?? ['table', 'chart'].find(key => root.classList.contains(`mu-chart-view-${key}`)));
    let compact = false;
    const controller = new AbortController();
    const tip = chartTooltip(plot, controller.signal);
    const toolbar = chartToolbar(head, labels, setType, setView);
    function draw() {
        tip.hidden = true;
        plot.innerHTML = chartPlot(data, type, compact, labels.unavailable);
        plot.append(tip);
    }
    function setType(next) {
        root.classList.remove(`mu-chart-type-${type}`);
        type = next;
        root.classList.add(`mu-chart-type-${type}`);
        draw();
        setView(view === 'table' ? 'both' : view);
    }
    function setView(next) {
        root.classList.remove(`mu-chart-view-${view}`);
        view = next;
        root.classList.add(`mu-chart-view-${view}`);
        toolbar.select(type, view);
        tip.hidden = true;
        options.changeView?.(view);
    }
    const observer = typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(([entry]) => {
                const width = entry.contentRect.width;
                if (width && compact !== (width < 460)) {
                    compact = width < 460;
                    draw();
                }
            });
    root.classList.add('mu-chart-ready');
    root.classList.add(`mu-chart-type-${type}`);
    draw();
    setView(view);
    observer?.observe(root);
    return {
        get view() { return view; },
        setView,
        update(next) {
            data = next;
            draw();
        },
        destroy() {
            controller.abort();
            observer?.disconnect();
            toolbar.remove();
            tip.remove();
            root.classList.remove('mu-chart-ready', `mu-chart-type-${type}`, `mu-chart-view-${view}`);
        },
    };
}
