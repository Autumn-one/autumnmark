import type { MarkedExtension } from 'marked';

// A tag on its own line otherwise starts an HTML block, swallowing subsequent Markdown until a blank line.
export default function imageLayoutExtension(): MarkedExtension {
    return {
        extensions: [{
            name: 'positionedImage',
            level: 'block',
            tokenizer(src) {
                if (!/^ {0,3}<img\b/i.test(src))
                    return;
                const end = src.indexOf('\n');
                const line = end < 0 ? src : src.slice(0, end);
                if (!/\sdata-(?:align|am-layout)\s*=/i.test(line) || !/^ {0,3}<img\b(?:[^<>"']|"[^"]*"|'[^']*')+>\s*$/i.test(line))
                    return;
                return this.lexer.options.tokenizer?.paragraph(src);
            },
        }],
    };
}
