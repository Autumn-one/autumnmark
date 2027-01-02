/** Single-line spans only. Runs of pipes stay available to table and plain text parsers. */
export function spoilerMatch(src: string): [string, string, string, string] | undefined {
    if (!src.startsWith('||') || !src[2] || /[\s|]/.test(src[2]))
        return;
    for (let index = 2; index < src.length; index++) {
        const ch = src[index];
        if (ch === '\n' || ch === '\r')
            return;
        if (ch === '\\' && (src[index + 1] === '|' || src[index + 1] === '\\')) {
            index++;
            continue;
        }
        if (ch !== '|' || src[index + 1] !== '|')
            continue;
        if (src[index + 2] === '|' || /\s/.test(src[index - 1]))
            return;
        let end = index;
        while (end > 2 && src[end - 1] === '\\')
            end--;
        if (end === 2 || (index - end) % 2)
            return;
        return [src.slice(0, index + 2), '||', src.slice(2, end), src.slice(end, index)];
    }
}
