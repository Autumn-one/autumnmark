/** Half-open offsets exclude the header and padding, which affect Markdown's HTML attribute grammar. */
export function* mediaPayloads(source: string, minimum: number) {
    const header = /data:(?:(?:image|video)\/[\w.+-]+(?:;[\w-]+=[\w.%+-]+)*|application\/x-excalidraw);base64,|am3:/gi;
    const base64End = /[^a-z0-9+/]/gi;
    const compactEnd = /[^\u00A1-\uD7FF\uE000-\uFFFD]|\s/g;
    while (header.lastIndex < source.length) {
        const match = header.exec(source);
        if (!match)
            break;
        const start = header.lastIndex;
        const delimiter = match[0].length === 4 ? compactEnd : base64End;
        delimiter.lastIndex = start;
        const stop = delimiter.exec(source);
        const end = stop?.index ?? source.length;
        header.lastIndex = end;
        if (end - start >= minimum)
            yield { start, end };
    }
}
