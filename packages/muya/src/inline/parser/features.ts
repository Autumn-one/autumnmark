import type { IInlineFeatures } from './types';

// Live blocks pass the entire editor configuration for every inline parse.
export function resolveInlineFeatures(options: Partial<IInlineFeatures> = {}): IInlineFeatures {
    return {
        cjkEmphasis: options.cjkEmphasis ?? true,
        superSubScript: options.superSubScript ?? true,
        footnote: options.footnote ?? false,
        texMathDollars: options.texMathDollars ?? true,
        texMathGfm: options.texMathGfm ?? false,
        texMathSingleBackslash: options.texMathSingleBackslash ?? false,
        texMathDoubleBackslash: options.texMathDoubleBackslash ?? false,
        highlightSyntax: options.highlightSyntax ?? false,
        inlineDiff: options.inlineDiff ?? false,
    };
}
