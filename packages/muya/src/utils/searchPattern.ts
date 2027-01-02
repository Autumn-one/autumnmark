// Match the word characters used by ripgrep --word-regexp, including combining marks.
const word = String.raw`[\p{Alphabetic}\p{M}\p{Decimal_Number}\p{Connector_Punctuation}\p{Join_Control}]`;
const beforeWord = new RegExp(`${word}$`, 'u');
const afterWord = new RegExp(`^${word}`, 'u');

export function searchPattern(source: string, flags: string, wholeWord: boolean, unicode: boolean): RegExp {
    if (unicode || wholeWord) {
        const bounded = wholeWord ? `(?<!${word})(?:${source})(?!${word})` : source;
        try {
            return new RegExp(bounded, `${flags}u`);
        }
        catch {
            // Legacy user patterns can contain escapes such as \- that require non-Unicode mode.
        }
    }
    return new RegExp(source, flags);
}

export function hasWordBoundaries(text: string, start: number, end: number): boolean {
    return !beforeWord.test(text.slice(Math.max(0, start - 2), start))
        && !afterWord.test(text.slice(end, end + 2));
}
