export function chartPlot(data, type, compact = false, unavailable = '…') {
    const { labels, series } = data;
    const width = compact ? 360 : 640;
    const height = type === 'radar' ? (compact ? 288 : 328) : (compact ? 228 : 262);
    const palette = ['#2779bd', '#e68437', '#2e9c84', '#9968b2', '#d7526c', '#648545', '#ac7540', '#4470ad'];
    const color = index => `var(--mu-chart-${index % palette.length + 1},${palette[index % palette.length]})`;
    const escape = value => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' })[ch]);
    const round = value => Math.round(value * 1000) / 1000;
    const markup = [];
    const count = labels.length;
    const cx = width / 2 + (compact && type === 'radar' ? 16 : 0);
    const cy = height / 2;
    const empty = () => `<div class="mu-chart-empty">${escape(unavailable)}</div>`;
    const point = (item, i) => {
        const description = [item.name, labels[i], item.display[i]].join(' · ');
        return `class="mu-chart-point" tabindex="0" role="img" aria-label="${escape(description)}"`;
    };
    const polar = (angle, radius) => [round(cx + radius * Math.sin(angle)), round(cy - radius * Math.cos(angle))];
    function caption(text, pixels) {
        let result = '';
        for (const char of text) {
            pixels -= char.charCodeAt(0) < 128 ? 8 : 14;
            if (pixels < 12)
                return `${result}…`;
            result += char;
        }
        return result;
    }
    function label(x, y, text, anchor = 'middle', large = false) {
        markup.push(`<text class="${large ? 'mu-chart-total' : 'mu-chart-label'}" x="${round(x)}" y="${round(y)}" fill="currentColor" font-size="${large ? 19 : 12}" text-anchor="${anchor}">${escape(text)}</text>`);
    }
    function path(d, base = false) {
        markup.push(`<path class="${base ? 'mu-chart-base' : 'mu-chart-grid'}" d="${d}" stroke="currentColor" opacity="${base ? 0.34 : 0.13}" fill="none" pointer-events="none"/>`);
    }
    function format(value) {
        if (!value)
            return '0';
        if (Math.abs(value) >= 1e6 || Math.abs(value) < 0.001)
            return value.toExponential(1).replace('.0e', 'e').replace('e+', 'e');
        return String(Number(value.toPrecision(6)));
    }
    function isPercentage(item) {
        return item.values.every((value, i) => value === null || /[%％]$/.test(item.display[i]));
    }
    function pie(item) {
        const scale = Math.max(...item.values.filter(Number.isFinite));
        if (!(scale > 0) || item.values.some(value => value < 0))
            return;
        const sum = item.values.reduce((total, n) => total + (n ?? 0) / scale, 0);
        const r = cy - 12;
        const inner = r * 0.68;
        const keys = [];
        let start = 0;
        item.values.forEach((value, i) => {
            if (!(value > 0))
                return;
            const share = value / scale / sum;
            const stop = start + share * Math.PI * 2;
            const gap = share === 1 ? 0 : Math.min(0.012, share * 0.35);
            const a = start + gap;
            const b = stop - gap;
            const mid = (a + b) / 2;
            // Two half-arcs also cover a single category occupying the full circle.
            const arc = (size, angle, flag) => `A${size} ${size} 0 0 ${flag} ${polar(angle, size)}`;
            const d = `M${polar(a, r)}${arc(r, mid, 1)}${arc(r, b, 1)}L${polar(b, inner)}${arc(inner, mid, 0)}${arc(inner, a, 0)}Z`;
            markup.push(`<path ${point(item, i)} d="${d}" fill="${color(i)}"/>`);
            keys.push({ name: `${labels[i]} · ${item.display[i]}`, index: i });
            start = stop;
        });
        const total = sum * scale;
        label(cx, cy - 8, caption(item.name, inner * 1.8));
        const value = Number.isFinite(total) ? format(total) : '…';
        label(cx, cy + 17, value + (isPercentage(item) ? '%' : ''), 'middle', true);
        return keys;
    }

    function drawSeries(item, index, points, baseline, radar) {
        const ink = color(index);
        const closed = radar && points.every(Boolean);
        const stroke = points.map((p, i) => p ? `${points[i - 1] ? 'L' : 'M'}${p}` : '').join('') + (closed ? 'Z' : '');
        let fill = '';
        if (closed) {
            fill = stroke;
        }
        else if (type === 'area') {
            for (let i = 0; i < points.length; i++) {
                const p = points[i];
                if (!p)
                    continue;
                if (!points[i - 1])
                    fill += `M${p[0]},${baseline}`;
                fill += `L${p}`;
                if (!points[i + 1])
                    fill += `L${p[0]},${baseline}Z`;
            }
        }
        if (fill)
            markup.push(`<path class="mu-chart-area" d="${fill}" fill="${ink}" opacity="0.14" pointer-events="none"/>`);
        if (stroke)
            markup.push(`<path class="mu-chart-line" d="${stroke}" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" pointer-events="none"/>`);
        const r = count > 48 ? 2 : 4;
        points.forEach((p, i) => {
            if (p)
                markup.push(`<circle ${point(item, i)} cx="${p[0]}" cy="${p[1]}" r="${r}" fill="${ink}" stroke="var(--editor-bg-color,#fff)" stroke-width="1.4"/>`);
        });
    }

    function plotAxes() {
        // Work in units of the largest order of magnitude so mixed signs cannot overflow the range.
        const values = series.flatMap(item => item.values.filter(Number.isFinite));
        const high = Math.max(0, ...values);
        const low = Math.min(0, ...values);
        const peak = Math.max(high, -low) || 1;
        const unit = 10 ** Math.floor(Math.log10(peak)) || peak;
        const range = high / unit - low / unit || 1;
        const step = [0.2, 0.25, 0.5, 1, 2, 2.5, 5].find(n => n * 5 >= range) ?? 5;
        const first = Math.floor(low / unit / step);
        const last = Math.ceil(high / unit / step) || (low ? 0 : 5);
        const ticks = last - first;
        const position = value => (value / unit / step - first) / ticks;
        const percent = series.every(isPercentage);
        const tickLabel = (i) => {
            const value = i * step * unit;
            const text = Number.isFinite(value) ? format(value) : `${round(i * step)}e${Math.floor(Math.log10(unit))}`;
            return text + (percent ? '%' : '');
        };
        if (type === 'radar') {
            const angle = i => i * 2 * Math.PI / count;
            const radius = cy - (compact ? 48 : 34);
            const axes = labels.map((_, i) => polar(angle(i), radius));
            const scaleX = compact ? 60 : 100;
            path(`M${scaleX} ${cy - radius}V${cy}`);
            for (let i = 0; i <= ticks; i++) {
                const distance = radius * i / ticks;
                const zero = first + i === 0;
                if (i && count > 2) {
                    const ring = axes.map((_, j) => polar(angle(j), distance));
                    path(`M${ring.join('L')}Z`, zero);
                }
                else if (i) {
                    markup.push(`<circle class="mu-chart-grid" cx="${cx}" cy="${cy}" r="${round(distance)}" stroke="currentColor" opacity="0.13" fill="none"/>`);
                }
                path(`M${scaleX - 4} ${round(cy - distance)}h8`, zero);
                label(scaleX - 8, cy - distance + 4, tickLabel(first + i), 'end');
            }
            const stride = Math.ceil(count / (compact ? 8 : 14));
            axes.forEach((p, i) => {
                if (i % stride)
                    return;
                path(`M${cx},${cy}L${p}`);
                const [x, y] = polar(angle(i), radius + 20);
                const space = Math.min(2 * (Math.min(x - scaleX, width - x) - 4), compact ? 78 : 120);
                label(x, y + 4, caption(labels[i], space));
            });
            series.forEach((item, index) => {
                const points = item.values.map((value, i) => value === null ? null : polar(angle(i), radius * position(value)));
                drawSeries(item, index, points, 0, true);
            });
            return;
        }

        const left = Math.max(34, ...Array.from({ length: ticks + 1 }, (_, i) => tickLabel(first + i).length * 8 + 14));
        const span = width - left - 10;
        const bottom = height - 36;
        const y = value => round(bottom - value * (bottom - 16));
        const baseline = y(position(0));
        const slot = span / count;
        const x = i => round(left + slot * (i + 0.5));
        for (let i = first; i <= last; i++) {
            const at = y((i - first) / ticks);
            label(left - 10, at + 4, tickLabel(i), 'end');
            path(`M${left},${at}H${width - 10}`, i === 0);
        }
        const stride = Math.ceil((compact ? 48 : 60) / slot);
        labels.forEach((text, i) => {
            if (i % stride)
                return;
            const space = Math.min(slot * stride, 2 * Math.min(x(i), width - x(i)));
            label(x(i), bottom + 23, caption(text, space - 3));
        });
        series.forEach((item, index) => {
            const points = item.values.map((value, i) => value === null ? null : [x(i), y(position(value))]);
            if (type !== 'bar') {
                drawSeries(item, index, points, baseline, false);
                return;
            }
            const step = Math.min(40, slot * 0.72 / series.length);
            const size = round(0.87 * step);
            points.forEach((p, i) => {
                if (!p)
                    return;
                const start = round(p[0] + step * (index - (series.length - 1) / 2) - size / 2);
                const h = Math.abs(baseline - p[1]);
                const top = h ? Math.min(baseline, p[1]) : baseline - 1;
                markup.push(`<rect ${point(item, i)} x="${start}" y="${top}" width="${size}" height="${round(h) || 2}" rx="${Math.min(4, size / 4)}" fill="${color(index)}"/>`);
            });
        });
    }

    if (!count || !series.length)
        return empty();
    let keys;
    if (type === 'pie') {
        keys = pie(series[0]);
        if (!keys)
            return empty();
    }
    else {
        plotAxes();
        keys = series.map((item, index) => ({ name: item.name, index }));
    }
    const legend = keys.map(({ name, index }) => `<span><i aria-hidden="true" style="background-color:${color(index)}"></i>${escape(name)}</span>`).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" class="mu-chart-svg" viewBox="0 0 ${width} ${height}" width="100%" role="group">${markup.join('')}</svg><div class="mu-chart-legend">${legend}</div>`;
}
