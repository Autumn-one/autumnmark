export function chartType(name) {
    return ['bar', 'line', 'area', 'pie', 'radar'].includes(name) ? name : 'bar';
}

export function chartView(name) {
    return name === 'table' || name === 'chart' ? name : 'both';
}

function chartNumber(text) {
    const value = text.replace(/\s*[%％]$/, '').replace(/^−/, '-');
    if (!/^[+-]?(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d*)?|\.\d+)$/.test(value))
        return null;
    const number = Number(value.replaceAll(',', ''));
    return Number.isFinite(number) && Math.abs(number) < 1e100 ? number : null;
}

export function chartData(rows) {
    if (rows.length < 2 || rows[0].length < 2 || (rows.length - 1) * (rows[0].length - 1) > 10000)
        return;
    const [header, ...body] = rows;
    const labels = body.map((row, index) => row[0]?.trim() || String(index + 1));
    const series = [];
    for (let index = 1; index < header.length; index++) {
        const display = body.map(row => row[index]?.trim() ?? '');
        const values = display.map(chartNumber);
        if (values.some(value => value !== null))
            series.push({ name: header[index].trim() || String(index), values, display });
    }
    return series.length ? { labels, series } : undefined;
}
