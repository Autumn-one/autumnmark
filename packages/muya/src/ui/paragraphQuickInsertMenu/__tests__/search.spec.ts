// @vitest-environment happy-dom
import type ParagraphContent from '../../../block/content/paragraphContent';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { canTurnInto, insertInlineSpoiler, replaceBlockByLabel } from '../../../block/blockTransforms';
import { zhCN } from '../../../locales';
import { Muya } from '../../../muya';
import { inlineBlankQuery, inlineInsertQuery, ParagraphQuickInsertMenu } from '../index';

// Characterization of `ParagraphQuickInsertMenu.search()` + `render()`:
//   • `search('')` returns the full MENU_CONFIG (frontmatter included when the
//     cursor block can host front matter — an empty paragraph at the document
//     start with `frontMatter: true`).
//   • `search(localizedFragment)` fuzzy-matches (fuse.js) over each child's
//     `i18nTitle` (i18n.t(title)) and `title`, keeps only sections that have a
//     match, sets `child.i18nTitle`, and sorts the surviving sections by their
//     best child score (ascending = best first).
//   • `search('zzzzz')` yields `renderData === []` and `render()` paints a
//     `.no-result` node carrying the localized "No result".
//
// We boot a real Muya with the zh-CN locale (mirrors localeRefresh.spec /
// updateParagraph.spec), construct the menu directly, and point `menu.block` at
// the booted empty paragraph's content leaf — exactly what `listen()` does when
// the `/` trigger fires.

const bootedHosts: HTMLElement[] = [];
let originalVersion: string | undefined;
let hadVersion = false;

beforeEach(() => {
    hadVersion = 'MUYA_VERSION' in window;
    originalVersion = window.MUYA_VERSION;
    window.MUYA_VERSION = 'test';
});

afterEach(() => {
    while (bootedHosts.length) {
        const host = bootedHosts.pop()!;
        host.remove();
    }
    if (hadVersion)
        window.MUYA_VERSION = originalVersion as string;
    else
        delete (window as Partial<Window>).MUYA_VERSION;
});

function bootMuya(markdown: string): Muya {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const muya = new Muya(host, {
        markdown,
        locale: zhCN,
    } as ConstructorParameters<typeof Muya>[1]);
    muya.init();
    bootedHosts.push(muya.domNode);
    return muya;
}

// Boot the editor over a single empty paragraph and hand back the menu with its
// `block` already pointed at the paragraph's content leaf.
// White-box view onto the menu's private `_block` field and `_search` method,
// which these characterization tests drive directly.
interface IMenuView {
    _block: ParagraphContent | null;
    _inlineRange: ReturnType<typeof inlineInsertQuery>;
    _search: (text: string) => void;
    renderData: ParagraphQuickInsertMenu['renderData'];
    renderArray: ParagraphQuickInsertMenu['renderArray'];
    scrollElement: ParagraphQuickInsertMenu['scrollElement'];
    activeItem: ParagraphQuickInsertMenu['activeItem'];
    selectItem: ParagraphQuickInsertMenu['selectItem'];
}

function bootMenu(): { muya: Muya; menu: IMenuView } {
    const muya = bootMuya('\n');
    const menu = new ParagraphQuickInsertMenu(muya) as unknown as IMenuView;
    const first = muya.editor.scrollPage!.firstContentInDescendant()!;
    menu._block = first as unknown as ParagraphContent;

    return { muya, menu };
}

describe('paragraphQuickInsertMenu search() — zh-CN localized matching', () => {
    it.each(['spoiler', '遮挡', '剧透'])('inserts /%s without replacing surrounding text', (query) => {
        const source = `答案是/${query}。`;
        const muya = bootMuya(source);
        const menu = new ParagraphQuickInsertMenu(muya) as unknown as IMenuView;
        menu._block = muya.editor.scrollPage!.firstContentInDescendant() as ParagraphContent;
        menu._search(query);
        expect(menu.activeItem?.label).toBe('inline-spoiler');
        menu._inlineRange = inlineInsertQuery(source, source.length - 1);
        expect(menu._inlineRange).toEqual({ start: 3, end: source.length - 1, query });
        menu._search(query);
        expect(menu.renderArray.map(item => item.label)).toEqual(['inline-spoiler']);
        menu.selectItem(menu.activeItem);
        expect(muya.getMarkdown()).toBe('答案是||隐藏文字||。\n');
        expect(muya.getCursorOffset()).toMatchObject({ anchor: { line: 0, ch: 5 }, focus: { line: 0, ch: 9 } });
        expect(muya.getHistory().stack.undo).toHaveLength(1);
        muya.undo();
        expect(muya.getMarkdown()).toBe(`${source}\n`);
    });

    it('keeps inline blanks independent and does not treat URL segments as commands', () => {
        expect(inlineBlankQuery('A /blank', 8)).toMatchObject({ start: 2, end: 8 });
        expect(inlineBlankQuery('A /s', 4)).toBeNull();
        expect(inlineInsertQuery('A /SP', 5)).toMatchObject({ start: 2, end: 5 });
        expect(inlineInsertQuery('https://x/spoiler', 17)).toBeNull();
        expect(inlineInsertQuery('foo/spoiler', 11)).toBeNull();
        expect(inlineInsertQuery('A /spoilers', 11)).toBeNull();
    });

    it('also selects the spoiler placeholder in a detached source-mode fragment', () => {
        const muya = new Muya(document.createElement('div'), { markdown: '/spoiler' });
        try {
            muya.editor.setViewportSuspended(true);
            muya.init({ focus: false, plugins: false });
            const content = muya.editor.scrollPage!.firstContentInDescendant()!;
            insertInlineSpoiler(content, 0, content.text.length);
            expect(muya.getMarkdown()).toBe('||Hidden text||\n');
            expect(muya.getCursorOffset()).toMatchObject({ anchor: { line: 0, ch: 2 }, focus: { line: 0, ch: 13 } });
            muya.undo();
            expect(muya.getMarkdown()).toBe('/spoiler\n');
        }
        finally {
            muya.destroy();
        }
    });

    it.each([
        ['timeline', '时间轴', '项目启动', '确定项目目标和时间安排。', '首次发布', '发布首个版本，收集用户反馈。'],
        ['steps', '步骤', '安装依赖', '在项目目录运行 `pnpm install`', '启动项目', '在项目目录运行 `pnpm dev`'],
    ])('finds /%s and inserts two editable sections as one undo step', (label, query, title, body, nextTitle, nextBody) => {
        const { muya, menu } = bootMenu();
        menu._search(label);
        expect(menu.activeItem?.label).toBe(label);
        menu._search(query);
        expect(menu.activeItem?.label).toBe(label);
        const block = menu._block!.parent!;
        expect(canTurnInto(block, label)).toBe(true);
        replaceBlockByLabel({ block, muya, label: menu.activeItem!.label });
        const markdown = muya.getMarkdown();
        expect(markdown).toContain(`<!-- ${label} -->\n\n### ${title}\n\n${body}\n\n### ${nextTitle}\n\n${nextBody}\n\n<!-- /${label} -->`);
        expect(muya.getCursorOffset()).toMatchObject({ anchor: { line: 2, ch: 4 }, focus: { line: 2, ch: 4 + title.length } });
        expect(muya.getHistory().stack.undo).toHaveLength(1);
        muya.undo();
        expect(muya.getMarkdown().trim()).toBe('');
        muya.redo();
        expect(muya.getMarkdown()).toBe(markdown);
    });

    it('inserts two equal columns and selects the first title', () => {
        const { muya, menu } = bootMenu();
        menu._search('columns');
        expect(menu.activeItem?.label).toBe('columns');
        menu._search('多栏');
        expect(menu.activeItem?.label).toBe('columns');
        replaceBlockByLabel({ muya, block: menu._block!.parent!, label: menu.activeItem!.label });
        expect(muya.getMarkdown()).toBe('<!-- columns ratio="1:1" -->\n\n### 正文\n\n在这里写下主要观点。\n\n<!-- column -->\n\n### 旁注\n\n补充细节或示例。\n\n<!-- /columns -->\n');
        expect(muya.getCursorOffset()).toMatchObject({ anchor: { line: 2, ch: 4 }, focus: { line: 2, ch: 6 } });
        muya.undo();
        expect(muya.getMarkdown().trim()).toBe('');
    });

    it('inserts /progress as one task list and selects only the first task text', () => {
        const { muya, menu } = bootMenu();
        menu._search('progress');
        expect(menu.activeItem?.label).toBe('progress');
        menu._search('进度');
        expect(menu.activeItem?.label).toBe('progress');
        replaceBlockByLabel({ muya, block: menu._block!.parent!, label: menu.activeItem!.label });
        const markdown = muya.getMarkdown();
        expect(markdown).toBe('<!-- progress -->\n\n- [x] 整理提纲\n- [ ] 完成初稿\n- [ ] 校对并发布\n\n<!-- /progress -->\n');
        expect(muya.getCursorOffset()).toMatchObject({ anchor: { line: 2, ch: 6 }, focus: { line: 2, ch: 10 } });
        expect(muya.getHistory().stack.undo).toHaveLength(1);
        muya.undo();
        expect(muya.getMarkdown().trim()).toBe('');
        muya.redo();
        expect(muya.getMarkdown()).toBe(markdown);
    });

    it.each([
        ['gallery', '画廊', '<!-- gallery columns="3" -->', 3],
        ['compare', '对比', '<!-- compare -->', 2],
    ] as const)('inserts self-contained /%s images and puts the caret after the closing marker', (label, query, marker, count) => {
        const { muya, menu } = bootMenu();
        menu._search(label);
        expect(menu.activeItem?.label).toBe(label);
        menu._search(query);
        expect(menu.activeItem?.label).toBe(label);
        replaceBlockByLabel({ muya, block: menu._block!.parent!, label: menu.activeItem!.label });
        const rows = muya.getMarkdown().split('\n\n');
        expect(rows[0]).toBe(marker);
        const images = rows.slice(1, count + 1);
        expect(new Set(images.map(row => row.slice(row.indexOf('](')))).size).toBe(count);
        for (const row of images)
            expect(row).toMatch(/^!\[.+\]\(data:image\/svg\+xml;base64,[\w+/]+=*\)$/);
        expect(rows[count + 1]).toBe(`<!-- /${label} -->`);
        const line = (count + 2) * 2;
        expect(muya.getCursorOffset()).toMatchObject({ anchor: { line, ch: 0 }, focus: { line, ch: 0 } });
        muya.undo();
        expect(muya.getMarkdown().trim()).toBe('');
    });

    it('distinguishes /chart from Vega and leaves a caret after the editable table', () => {
        const { muya, menu } = bootMenu();
        menu._search('chart');
        expect(menu.activeItem?.label).toBe('chart');
        menu._search('图表');
        expect(menu.activeItem?.label).toBe('chart');
        replaceBlockByLabel({ muya, block: menu._block!.parent!, label: menu.activeItem!.label });
        const rows = muya.getMarkdown().split('\n\n');
        expect(rows[0]).toBe('<!-- chart type="bar" title="每月收支" -->');
        expect(rows[1].split('\n')).toHaveLength(8);
        expect(rows[1]).toMatch(/月份.+收入.+支出/);
        expect(rows[2]).toBe('<!-- /chart -->');
        expect(muya.getCursorOffset()).toMatchObject({ anchor: { line: 13, ch: 0 }, focus: { line: 13, ch: 0 } });
        muya.undo();
        expect(muya.getMarkdown().trim()).toBe('');
    });

    it('inserts a three-lane board and selects the first lane name', () => {
        const { muya, menu } = bootMenu();
        menu._search('kanban');
        expect(menu.activeItem?.label).toBe('kanban');
        menu._search('看板');
        expect(menu.activeItem?.label).toBe('kanban');
        replaceBlockByLabel({ muya, block: menu._block!.parent!, label: menu.activeItem!.label });
        const markdown = muya.getMarkdown();
        expect(markdown).toContain('<!-- kanban -->\n\n### 待处理\n\n- [ ] 校对并发布');
        expect(markdown).toContain('### 进行中\n\n- [ ] 完成初稿');
        expect(markdown).toContain('### 已完成\n\n- [x] 整理提纲\n\n<!-- /kanban -->');
        expect(muya.getCursorOffset()).toMatchObject({ anchor: { line: 2, ch: 4 }, focus: { line: 2, ch: 7 } });
        muya.undo();
        expect(muya.getMarkdown().trim()).toBe('');
    });

    it('keeps quiz explanations separate and the caret outside the answer key', () => {
        const { muya, menu } = bootMenu();
        menu._search('quiz');
        expect(menu.activeItem?.label).toBe('quiz');
        menu._search('测验');
        expect(menu.activeItem?.label).toBe('quiz');
        replaceBlockByLabel({ muya, block: menu._block!.parent!, label: menu.activeItem!.label });
        const markdown = muya.getMarkdown();
        const rows = markdown.split('\n\n');
        expect(rows[0]).toBe('<!-- quiz -->');
        expect(rows[1]).toBe('### 地球上面积最大的大洋是哪个？');
        expect(rows[2]).toBe('- [ ] 大西洋\n- [x] 太平洋\n- [ ] 印度洋');
        expect(rows[3]).toContain('太平洋西接');
        expect(rows[4]).toContain('### 哪些符号');
        expect(rows[5]).toBe('- [x] `-`\n- [x] `+`\n- [ ] `#`\n- [x] `*`');
        expect(rows[6]).toContain('`#` 用于标记标题');
        expect(rows[7]).toBe('<!-- /quiz -->');
        expect(muya.getCursorOffset()).toMatchObject({ anchor: { line: 21, ch: 0 }, focus: { line: 21, ch: 0 } });
        const reopened = bootMuya(markdown);
        expect(reopened.getState().filter(block => block.name === 'task-list').map(list => list.children.map(item => item.meta.checked)))
            .toEqual([[false, true, false], [true, true, false, true]]);
        muya.undo();
        expect(muya.getMarkdown().trim()).toBe('');
    });

    it('projects the selected milestone back into the detached source-mode fragment', () => {
        const muya = new Muya(document.createElement('div'), { markdown: '/timeline' });
        try {
            muya.editor.setViewportSuspended(true);
            muya.init({ focus: false, plugins: false });
            const block = muya.editor.scrollPage!.firstContentInDescendant()!.parent!;
            replaceBlockByLabel({ block, muya, label: 'timeline' });
            expect(muya.getMarkdown()).toContain('### Project kickoff');
            expect(muya.getCursorOffset()).toMatchObject({ anchor: { line: 2, ch: 4 }, focus: { line: 2, ch: 19 } });
            muya.undo();
            expect(muya.getMarkdown()).toBe('/timeline\n');
        }
        finally {
            muya.destroy();
        }
    });

    it('does not insert rich blocks inside nested paragraphs or over changed content', () => {
        const muya = bootMuya('> /timeline\n\nChanged');
        const menu = new ParagraphQuickInsertMenu(muya) as unknown as IMenuView;
        const root = muya.editor.scrollPage!;
        menu._block = root.firstContentInDescendant()! as ParagraphContent;
        menu._search('timeline');
        expect(menu.renderArray.some(item => item.label === 'timeline')).toBe(false);
        const before = muya.getMarkdown();
        for (const content of [menu._block, root.lastContentInDescendant()!])
            replaceBlockByLabel({ muya, block: content.parent!, label: 'timeline' });
        expect(muya.getMarkdown()).toBe(before);
        expect(muya.getHistory().stack.undo).toHaveLength(0);
    });

    it('search("") returns the full menu config (frontmatter included on an empty doc-start paragraph)', () => {
        const { menu } = bootMenu();

        menu._search('');

        const sectionNames = menu.renderData.map(d => d.name);
        expect(sectionNames).toEqual([
            'basic blocks',
            'headings',
            'advanced blocks',
            'list blocks',
            'diagrams',
        ]);

        // An empty paragraph at the document start with frontMatter:true can host
        // front matter, so the basic-blocks section keeps its frontmatter entry.
        const basic = menu.renderData.find(d => d.name === 'basic blocks')!;
        expect(basic.children.map(c => c.label)).toEqual([
            'paragraph',
            'thematic-break',
            'frontmatter',
        ]);

        // h1-h6 are "headings" in CommonMark, not "headers" (#3811).
        const headings = menu.renderData.find(d => d.name === 'headings')!;
        expect(headings.children.map(c => c.title)).toEqual([
            'Heading 1',
            'Heading 2',
            'Heading 3',
            'Heading 4',
            'Heading 5',
            'Heading 6',
        ]);
    });

    it('search(localized fragment) keeps only sections whose i18nTitle matched', () => {
        const { menu } = bootMenu();

        // '代码块' is the zh-CN translation of 'Code Block'.
        menu._search('代码');

        expect(menu.renderData.map(d => d.name)).toEqual(['advanced blocks']);
        const matched = menu.renderData[0].children;
        expect(matched.map(c => c.label)).toEqual(['code-block']);
        // search() stamps the localized title onto the matched child.
        expect(matched[0].i18nTitle).toBe('代码块');
        // fuse.js attaches a score to every match.
        expect(typeof matched[0].score).toBe('number');
    });

    it('an exact localized title match scores ~0 and surfaces as the section', () => {
        const { menu } = bootMenu();

        // '表格' is the zh-CN translation of 'Table Block'.
        menu._search('表格');

        // 'table' (advanced blocks) is the exact match and sorts first.
        expect(menu.renderData[0].name).toBe('advanced blocks');
        const best = menu.renderData[0].children[0];
        expect(best.label).toBe('table');
        expect(best.i18nTitle).toBe('表格');
        expect(best.score).toBeLessThan(0.001);
    });

    it('a multi-section match is sorted by best child score (best section first)', () => {
        const { menu } = bootMenu();

        // The character '表' appears in '表格' (Table Block, advanced blocks) and
        // in '任务列表'/etc. (list blocks), so two sections match.
        menu._search('表');

        expect(menu.renderData.length).toBeGreaterThan(1);
        // 'advanced blocks' (table, best score) sorts ahead of 'list blocks'.
        expect(menu.renderData[0].name).toBe('advanced blocks');
        expect(menu.renderData[0].children[0].label).toBe('table');

        // Sections are ordered by ascending best-child score.
        const bestScores = menu.renderData.map(d => d.children[0].score!);
        const sorted = [...bestScores].sort((a, b) => a - b);
        expect(bestScores).toEqual(sorted);
    });

    it('search("zzzzz") yields empty renderData', () => {
        const { menu } = bootMenu();

        menu._search('zzzzz');

        expect(menu.renderData).toEqual([]);
        expect(menu.renderArray).toEqual([]);
    });
});

describe('paragraphQuickInsertMenu render() — DOM output', () => {
    it('a no-match search paints a single localized .no-result node', () => {
        const { menu } = bootMenu();

        // search() calls render() internally; the no-result node lands in the DOM.
        menu._search('zzzzz');

        const noResult = menu.scrollElement!.querySelector('.no-result');
        expect(noResult).not.toBeNull();
        // '无结果' is the zh-CN translation of 'No result'.
        expect(noResult!.textContent).toBe('无结果');
        expect(menu.scrollElement!.querySelectorAll('section').length).toBe(0);
    });

    it('a match renders one <section> per matched group with exactly one .item.active', () => {
        const { menu } = bootMenu();

        menu._search('表');

        const sections = menu.scrollElement!.querySelectorAll('section');
        expect(sections.length).toBe(menu.renderData.length);

        // The first child of the first (best) section is the active item.
        expect(menu.activeItem!.label).toBe('table');
        const active = menu.scrollElement!.querySelectorAll('.item.active');
        expect(active.length).toBe(1);
        expect((active[0] as HTMLElement).dataset.label).toBe('table');
    });

    it('renderArray is the flattened children of every matched section', () => {
        const { menu } = bootMenu();

        menu._search('列表');

        const flattened = menu.renderData.flatMap(d => d.children);
        expect(menu.renderArray).toEqual(flattened);
        // activeItem defaults to the first flattened child.
        expect(menu.activeItem).toBe(menu.renderArray[0]);
    });
});
