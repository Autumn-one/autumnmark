import { expect, test } from '../fixtures/muya';
import { getMarkdown } from '../helpers/api';
import { focusEditor, loadMarkdown, slowType } from '../helpers/keyboard';

const markdown = [
    '<!-- quiz -->',
    '### Which color is **warm**?',
    '- [ ] Blue\n- [x] Red\n- [ ] Green',
    'Red is a warm color.',
    '### Which are primary colors of light?',
    '- [x] Red\n- [ ] Yellow\n- [x] Blue\n- [x] Green',
    'Remember RGB.',
    '<!-- /quiz -->',
].join('\n\n') + '\n';

test('grades single and multiple choices without exposing the key before submission', async ({ page }) => {
    await loadMarkdown(page, markdown);
    const score = page.locator('.mu-quiz-score');
    const radios = page.getByRole('radio');
    const choices = page.getByRole('checkbox');
    await expect(radios).toHaveCount(3);
    await expect(choices).toHaveCount(4);
    await expect(page.locator('.mu-quiz [aria-checked="true"], .mu-quiz-answer')).toHaveCount(0);
    await expect(page.locator('.mu-quiz-explanation').first()).toBeHidden();
    await expect(page.locator('.mu-task-list-checkbox').first()).toBeHidden();
    await radios.first().press('ArrowRight');
    await choices.first().press('Space');
    await choices.nth(1).click();
    await expect(score).toHaveText('Answered 2 / 2');
    await page.locator('.mu-quiz-submit').click();
    await expect(score).toHaveText('Score 1 / 2');
    await expect(page.locator('.mu-quiz-wrong .mu-quiz-text')).toHaveText('Yellow');
    await expect(page.locator('.mu-quiz-missed .mu-quiz-text')).toHaveText(['Blue', 'Green']);
    await page.locator('.mu-quiz-review').click();
    await expect(page.locator('.mu-quiz-question:visible')).toHaveCount(1);
    await page.locator('.mu-quiz-explain:visible').click();
    await expect(page.locator('.mu-quiz-explanation:visible')).toHaveText('Remember RGB.');
    await page.locator('.mu-quiz-reset').click();
    await expect(score).toHaveText('Answered 0 / 2');
    await expect(page.locator('.mu-quiz-question:visible')).toHaveCount(2);
    await expect(page.locator('.mu-quiz [aria-checked="true"], .mu-quiz-answer')).toHaveCount(0);
    expect(await getMarkdown(page)).toBe(markdown);
});

test('allows practice in a narrow read-only column and reports unanswered questions and a perfect retry', async ({ page }) => {
    await page.setViewportSize({ width: 440, height: 970 });
    await loadMarkdown(page, markdown);
    await page.evaluate(() => window.muya!.setReadOnly(true));
    await expect(page.locator('.mu-rich-source')).toBeHidden();
    await page.locator('.mu-quiz-submit').click();
    await expect(page.locator('.mu-quiz-status')).toHaveText(['Unanswered', 'Unanswered']);
    await page.locator('.mu-quiz-reset').click();
    await page.getByRole('radio').nth(1).click();
    for (const index of [0, 2, 3])
        await page.getByRole('checkbox').nth(index).click();
    await page.locator('.mu-quiz-submit').click();
    await expect(page.locator('.mu-quiz-score')).toHaveText('Score 2 / 2');
    await expect(page.locator('.mu-quiz-review')).toBeHidden();
    expect(await page.locator('.mu-quiz').evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    expect(await getMarkdown(page)).toBe(markdown);
});

test('combines scores across quizzes and restores all questions for printing', async ({ page }) => {
    await loadMarkdown(page, markdown + '\nMiddle\n\n' + markdown);
    const first = page.locator('.mu-quiz').first();
    await first.getByRole('radio').nth(1).click();
    await first.locator('.mu-quiz-submit').click();
    await expect(first.locator('.mu-quiz-total')).toContainText('1 / 4');
    await first.locator('.mu-quiz-review').click();
    await first.locator('.mu-quiz-explain:visible').click();
    await expect(first.locator('.mu-quiz-question:visible')).toHaveCount(1);
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.mu-quiz-question:visible')).toHaveCount(4);
    await expect(page.locator('.mu-quiz-explanation:visible,.mu-quiz-feedback:visible,.mu-quiz-footer:visible')).toHaveCount(0);
    const html = await page.evaluate(md => new window.MarkdownToHtml!(md).generate(), markdown);
    await page.setContent(html);
    await page.emulateMedia({ media: 'screen' });
    await expect(page.locator('.mu-quiz-option:visible')).toHaveCount(7);
    await expect(page.locator('.mu-quiz-explanation:visible,.mu-quiz-answer,input[type="checkbox"]')).toHaveCount(0);
});

test('inserts a template and exposes the correct choices only in source editing', async ({ page }) => {
    await loadMarkdown(page, '');
    await focusEditor(page);
    await slowType(page, '/quiz');
    await page.locator('[data-label="quiz"]').click();
    const quiz = page.locator('.mu-quiz');
    await expect(quiz).toBeVisible();
    const source = page.locator('.mu-rich-source');
    await source.click();
    await expect(quiz).toBeHidden();
    await expect(page.locator('.mu-block-source-open')).toHaveCount(2);
    await expect(page.locator('.mu-task-list-checkbox.mu-checkbox-checked').first()).toBeVisible();
    await source.click();
    await expect(quiz).toBeVisible();
    await expect(page.locator('.mu-task-list-checkbox').first()).toBeHidden();
});
