import type Content from '../block/base/content';

export interface ISearchOption {
    isCaseSensitive?: boolean;
    isWholeWord?: boolean;
    isRegexp?: boolean;
    selectHighlight?: boolean;
    highlightIndex?: number;
}

export interface IReplaceOption extends ISearchOption {
    isSingle?: boolean;
    /** Editor commands select the next result before replacing an unrelated selection. */
    fromSelection?: boolean;
    onAmbiguousCapture?: () => void;
}

export interface IMatch {
    start: number;
    end: number;
    block: Content;
    match: string;
    subMatches: (string | undefined)[];
    ambiguousCaptures?: number[];
}
