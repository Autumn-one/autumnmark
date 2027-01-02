// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { getClipBoardHtml, getSanitizeClipboardHtml } from '../../utils/marked';
import { MarkdownToHtml } from '../markdownToHtml';
import { renderToStaticHTML } from '../renderToStaticHTML';

function render(source: string) {
    const html = renderToStaticHTML(source, { highlightSyntax: true });
    return new DOMParser().parseFromString(html, 'text/html').body;
}

it('renders formatting inside and around inline spoilers without leaking control markers into headings', async () => {
    const doc = render('中文||**剧透** _结局_||中文 *||hidden||* ==||one||== ||==two==||');
    expect(doc.querySelector('.mu-spoiler-body strong')?.textContent).toBe('剧透');
    expect(doc.querySelector('.mu-spoiler-body em')?.textContent).toBe('结局');
    expect(doc.querySelector('em .mu-spoiler')?.textContent).toBe('hidden');
    expect(doc.querySelector('mark .mu-spoiler')?.textContent).toBe('one');
    expect(doc.querySelector('.mu-spoiler mark')?.textContent).toBe('two');
    expect(doc.querySelector('[aria-expanded], [aria-hidden]')).toBeNull();
    const { html, headings } = await new MarkdownToHtml('## A ||**Surprise**||').renderHtmlWithHeadings();
    expect(headings).toMatchObject([{ content: 'A Surprise', slug: 'a-surprise' }]);
    expect(html).not.toContain('||');
});

it('skips code, math, HTML code and anchor content, Markdown link labels and image descriptions', () => {
    const doc = render([
        '`||code||` and $||v||$',
        '<code>||raw||</code> and <a href="/url">||anchor||</a>',
        '[||link||](/url) [||reference||][ref] ![||image||](/image.jpg)',
        '[ref]: /url',
        '~~~md\n||literal||\n~~~',
    ].join('\n\n'));
    expect(doc.querySelector('.mu-spoiler')).toBeNull();
    expect(doc.querySelector('code')?.textContent).toBe('||code||');
    expect(doc.querySelector('.katex')?.getAttribute('aria-label')).toBe('||v||');
    expect(doc.querySelector('img')?.getAttribute('alt')).toBe('||image||');
    expect([...doc.querySelectorAll('a')].map(link => link.textContent)).toEqual(['||anchor||', '||link||', '||reference||']);
});

it.each(['a || b || c', '|| missing||', '||gap ||', '||never closed', '|||word||', '||word|||', '||one\ntwo||', String.raw`\|\|safe\|\|`, String.raw`||safe\||`])(
    'keeps unmatched, escaped and whitespace-delimited pipes literal (%s)',
    (source) => {
        const doc = render(source);
        expect(doc.querySelector('.mu-spoiler')).toBeNull();
        expect(doc.textContent).toContain('||');
    },
);

it('splits GFM cells before considering escaped pipe pairs in their content', () => {
    const doc = render(['| A | B | C |', '|---|---|---|', '| a || c |', String.raw`| x | \|\|inner\|\| | z |`].join('\n'));
    const rows = doc.querySelectorAll('tbody tr');
    expect(rows[0].children).toHaveLength(3);
    expect(rows[0].children[1].textContent).toBe('');
    expect(rows[1].children[1].querySelector('.mu-spoiler')?.textContent).toBe('inner');
});

it('respects escaped closing pipes and leaves mathematical norms literal with math disabled', () => {
    const doc = render(String.raw`||first\\|| ||left\|\|right||`);
    expect([...doc.querySelectorAll('.mu-spoiler')].map(item => item.textContent)).toEqual(['first\\', 'left||right']);
    expect(renderToStaticHTML('$||v||$', { texMathDollars: false })).toContain('$||v||$');
});

it.each([getClipBoardHtml, getSanitizeClipboardHtml])('copies ordinary formatted content without controls', (copy) => {
    const html = copy('||**Answer**|| and `||literal||`');
    expect(html).not.toContain('mu-spoiler');
    expect(html).toContain('<strong>Answer</strong>');
    expect(html).toContain('<code>||literal||</code>');
});
